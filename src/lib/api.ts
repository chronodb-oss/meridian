export interface Tag {
  key: string;
  value: string;
}

/** int64 fields are decimal strings. See time.ts for their units. */
export interface Edge {
  id: string;
  relation: string;
  from_node: string;
  to_node: string;
  valid_from: string;
  valid_to: string;
  commit_t: string;
  payload: string; // base64
  tags: Tag[];
  dims: number;
}

export interface Version extends Edge {
  superseded_t: string; // "0" while it is the latest
}

export interface Hit extends Edge {
  distance: number;
}

export interface Walked {
  hop: number;
  edge: Edge;
}

/** The two clocks: valid_at in seconds, 0 for the default of the call; as_of in nanoseconds, 0 for latest. */
export interface Moment {
  valid_at: number;
  as_of: string;
}

export interface Query {
  edge_id?: string;
  vector?: number[];
  k: number;
  tags: Tag[];
  expand_depth: number;
}

export interface SearchResult {
  took_ms: number;
  results: Hit[];
  expanded: Walked[];
  expanded_truncated: boolean;
}

export type Direction = 'out' | 'in' | 'both';

export interface Walk {
  start_nodes: string[];
  depth: number;
  direction: Direction;
  relations: string[];
}

export interface Stats {
  relations: { name: string; count: number }[];
}

export interface Timeline {
  spans: [from: string, to: string][];
  last_commit: string; // the newest of these facts, "0" if there are none
  more: boolean; // there are facts beyond these
}

export class RequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function post<T>(name: string, body: object, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${import.meta.env.BASE_URL}api/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new RequestError(0, 'The Meridian server is not reachable.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    throw new RequestError(res.status, data?.error ?? 'The Meridian server gave no usable answer.');
  }
  return data as T;
}

export const api = {
  health: (signal?: AbortSignal) => post<{ version: string; uptime_seconds: number }>('health', {}, signal),
  stats: (signal?: AbortSignal) => post<Stats>('stats', {}, signal),
  timeline: (signal?: AbortSignal) => post<Timeline>('timeline', {}, signal),
  edges: (page: { limit: number; offset: number } & Moment, signal?: AbortSignal) =>
    post<{ edges: Edge[]; more: boolean }>('edges', page, signal),
  history: (id: string, signal?: AbortSignal) => post<{ versions: Version[] }>('history', { id }, signal),
  search: (query: Query & Moment, signal?: AbortSignal) => post<SearchResult>('search', query, signal),
  traverse: (walk: Walk & Moment, signal?: AbortSignal) =>
    post<{ edges: Walked[]; truncated: boolean }>('traverse', walk, signal),
};
