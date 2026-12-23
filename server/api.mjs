// The JSON API behind the UI. It exposes only the calls the UI needs, and none of them write.
import { status } from "@grpc/grpc-js";

export class ApiError extends Error {
  constructor(httpStatus, message) {
    super(message);
    this.status = httpStatus;
  }
}

const MAX_INT64 = 2n ** 63n - 1n;
const bad = (message) => new ApiError(400, message);

/** Integers travel as strings, because nanoseconds do not fit in a JavaScript number. */
function integer(body, name, { min = 0n, max = MAX_INT64, fallback = 0n } = {}) {
  const value = body[name];
  if (value === undefined || value === null || value === "") return String(fallback);
  if (!/^-?\d{1,19}$/.test(String(value))) throw bad(`${name} must be a whole number`);
  const n = BigInt(value);
  if (n < min || n > max) throw bad(`${name} must be between ${min} and ${max}`);
  return String(n);
}

const small = (body, name, min, max, fallback) =>
  Number(integer(body, name, { min: BigInt(min), max: BigInt(max), fallback: BigInt(fallback) }));

function list(body, name, max) {
  const value = body[name] ?? [];
  if (!Array.isArray(value) || value.length > max) {
    throw bad(`${name} must be a list of at most ${max} items`);
  }
  return value;
}

function edge({ vector, payload, ...rest }) {
  return { ...rest, payload: payload.toString("base64"), dims: vector?.length ?? 0 };
}

const TIMELINE_PAGE = 250; // each edge comes with its vector, and chronod sends at most 8 MiB at once
const TIMELINE_MAX = 5000;

const walked = (edges) => edges.map((t) => ({ hop: t.hop, edge: edge(t.edge) }));

async function queryVector(db, body, asOf) {
  if (body.edge_id !== undefined && body.edge_id !== "") {
    const found = await db.call("GetEdge", { id: integer(body, "edge_id", { min: 1n }), as_of: asOf });
    return found.edge.vector;
  }
  const vector = list(body, "vector", 65_536);
  if (vector.length === 0) throw bad("give a query vector or an edge ID");
  if (!vector.every((x) => typeof x === "number" && Number.isFinite(x))) {
    throw bad("vector must hold only numbers");
  }
  return vector;
}

export const routes = {
  async health(db) {
    const r = await db.call("Health");
    return { version: r.version, uptime_seconds: r.uptime_seconds };
  },

  async stats(db) {
    const r = await db.call("GetStats");
    // disk_usage_bytes is left out: it counts space that Badger reserves but does not use, 2 GB and more.
    return {
      relations: Object.entries(r.relation_distribution).map(([name, count]) => ({ name, count: Number(count) })),
    };
  },

  /** When each fact was true, and nothing else about it. Stops at TIMELINE_MAX facts and says so. */
  async timeline(db) {
    const spans = [];
    let lastCommit = 0n;
    let more = true;
    while (more && spans.length < TIMELINE_MAX) {
      const { edges } = await db.call("ListEdges", { limit: TIMELINE_PAGE, offset: String(spans.length) });
      for (const e of edges) {
        spans.push([e.valid_from, e.valid_to]);
        if (BigInt(e.commit_t) > lastCommit) lastCommit = BigInt(e.commit_t);
      }
      more = edges.length === TIMELINE_PAGE;
    }
    return { spans, last_commit: String(lastCommit), more };
  },

  async edges(db, body) {
    const limit = small(body, "limit", 1, 500, 50);
    const offset = integer(body, "offset");
    // One more than asked for tells whether there is a next page.
    const r = await db.call("ListEdges", {
      limit: limit + 1,
      offset,
      valid_at: integer(body, "valid_at"),
      as_of: integer(body, "as_of"),
    });
    return { edges: r.edges.slice(0, limit).map(edge), more: r.edges.length > limit };
  },

  async history(db, body) {
    const r = await db.call("GetHistory", { id: integer(body, "id", { min: 1n }) });
    return { versions: r.versions.map(edge) };
  },

  async search(db, body) {
    const asOf = integer(body, "as_of");
    const request = {
      query_vector: await queryVector(db, body, asOf),
      k: small(body, "k", 1, 200, 10),
      valid_at: integer(body, "valid_at"),
      as_of: asOf,
      tags: list(body, "tags", 32).map((t) => ({ key: String(t?.key ?? ""), value: String(t?.value ?? "") })),
      expand_depth: small(body, "expand_depth", 0, 3, 0),
    };
    const start = performance.now();
    const r = await db.call("Search", request);
    const took = performance.now() - start;
    return {
      took_ms: took,
      results: r.results.map((hit) => ({ ...edge(hit), distance: hit.distance })),
      expanded: walked(r.expanded),
      expanded_truncated: r.expanded_truncated,
    };
  },

  async traverse(db, body) {
    const starts = list(body, "start_nodes", 100);
    if (starts.length === 0) throw bad("give at least one node ID");
    const r = await db.call("Traverse", {
      start_nodes: starts.map((node) => integer({ "node ID": node }, "node ID", { min: 1n })),
      depth: small(body, "depth", 1, 10, 1),
      valid_at: integer(body, "valid_at"),
      as_of: integer(body, "as_of"),
      relations: list(body, "relations", 100).map(String),
      direction: { out: "DIRECTION_OUT", in: "DIRECTION_IN" }[body.direction] ?? "DIRECTION_BOTH",
      limit: small(body, "limit", 1, 2000, 300),
    });
    return { edges: walked(r.edges), truncated: r.truncated };
  },
};

const httpStatus = {
  [status.INVALID_ARGUMENT]: 400,
  [status.NOT_FOUND]: 404,
  [status.RESOURCE_EXHAUSTED]: 429,
  [status.UNAVAILABLE]: 503,
  [status.DEADLINE_EXCEEDED]: 504,
};

/** Turns any failure into a status and a sentence that is safe to show. */
export function describeError(err) {
  if (err instanceof ApiError) return [err.status, err.message];
  switch (err?.code) {
    case status.UNAVAILABLE:
      return [503, "ChronoDB is not reachable. Check that chronod is running and that CHRONODB_GRPC_ADDR points to it."];
    case status.UNAUTHENTICATED:
      return [502, "ChronoDB refused the sign-in. Set CHRONODB_PASSWORD for Meridian to the same value as for chronod."];
    case status.DEADLINE_EXCEEDED:
      return [504, "ChronoDB did not answer in time."];
    default:
      if (err?.details) return [httpStatus[err.code] ?? 502, err.details];
      return [500, "Meridian hit an unexpected error. Its log has the details."];
  }
}
