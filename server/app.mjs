// The HTTP side: the JSON API under /ui/api/ and the built UI under /ui/.
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { ApiError, describeError, routes } from "./api.mjs";

const MAX_BODY_BYTES = 2 << 20;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

const securityHeaders = {
  "Content-Security-Policy":
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

export const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

function sendJson(res, status, value) {
  res.writeHead(status, { ...securityHeaders, "Content-Type": contentTypes[".json"], "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
    else chunks.length = 0; // read the rest without keeping it: stopping here breaks the connection
  }
  if (size > MAX_BODY_BYTES) throw new ApiError(413, "The request is too large.");
  if (size === 0) return {};
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "The request is not valid JSON.");
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "The request must be a JSON object.");
  }
  return body;
}

async function handleApi(req, res, name, db) {
  try {
    if (req.method !== "POST") throw new ApiError(405, "Use POST.");
    // Other websites open in the same browser must not be able to read the database.
    const site = req.headers["sec-fetch-site"];
    if (site && site !== "same-origin") throw new ApiError(403, "Requests from other sites are not allowed.");
    if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) {
      throw new ApiError(415, "Send JSON.");
    }
    if (!Object.hasOwn(routes, name)) throw new ApiError(404, "There is no such call.");
    sendJson(res, 200, await routes[name](db, await readJson(req)));
  } catch (err) {
    const [status, message] = describeError(err);
    // The stack of a gRPC error only shows this file, so its message is enough.
    if (status >= 500) console.error(`${name}: ${err?.details ? err.message : (err?.stack ?? err)}`);
    req.resume(); // a refused request can have an unread body
    if (!res.headersSent) sendJson(res, status, { error: message });
  }
}

async function serveFile(res, distDir, requested) {
  const file = path.resolve(distDir, requested || "index.html");
  const inside = file.startsWith(distDir + path.sep);
  const isAsset = requested.startsWith("assets/");
  for (const candidate of [inside && file, !isAsset && path.join(distDir, "index.html")]) {
    if (!candidate) continue;
    try {
      const data = await readFile(candidate);
      res.writeHead(200, {
        ...securityHeaders,
        "Content-Type": contentTypes[path.extname(candidate)] ?? "application/octet-stream",
        // Asset names contain a hash of their content.
        "Cache-Control": isAsset ? "public, max-age=31536000, immutable" : "no-cache",
      });
      res.end(data);
      return;
    } catch {
      // Not a file. Paths such as /ui/edges belong to the UI, so try index.html.
    }
  }
  res.writeHead(404, { ...securityHeaders, "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found. Run `npm run build` if the UI has not been built yet.\n");
}

/**
 * @param {{ db: { call: Function }, distDir: string, allowedHosts?: string[] }} options
 *   allowedHosts are the names that Meridian may be opened under, without ports. The check keeps a
 *   website from reading a local Meridian by pointing its own domain at 127.0.0.1. Without a list,
 *   any name works.
 */
export function createApp({ db, distDir, allowedHosts }) {
  const hosts = allowedHosts && new Set(allowedHosts.map((name) => name.toLowerCase()));
  const root = path.resolve(distDir);
  return http.createServer((req, res) => {
    if (hosts && !hosts.has((req.headers.host ?? "").replace(/:\d+$/, "").toLowerCase())) {
      sendJson(res, 403, { error: `Meridian does not answer to this address. Use ${allowedHosts[0]}, or add it to ALLOWED_HOSTS.` });
      return;
    }
    const pathname = (req.url ?? "/").split("?")[0].replace(/^\/ui(?=\/|$)/, "");
    if (pathname.startsWith("/api/")) {
      void handleApi(req, res, pathname.slice("/api/".length), db);
    } else if (pathname === (req.url ?? "/").split("?")[0] || pathname === "") {
      res.writeHead(302, { Location: "/ui/" });
      res.end();
    } else {
      void serveFile(res, root, pathname.slice(1));
    }
  });
}
