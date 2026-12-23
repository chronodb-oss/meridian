import { fileURLToPath } from "node:url";
import { createApp, LOOPBACK_HOSTS } from "./app.mjs";
import { connect } from "./chronodb.mjs";

const env = (name, fallback) => (process.env[name] ?? "").trim() || fallback;

const port = Number(env("PORT", "3000"));
const host = env("HOST", "127.0.0.1");
const address = env("CHRONODB_GRPC_ADDR", "127.0.0.1:50051");
const password = env("CHRONODB_PASSWORD", "");
const allowedHosts = env("ALLOWED_HOSTS", ["127.0.0.1", "localhost", "::1"].includes(host) ? LOOPBACK_HOSTS.join() : "")
  .split(",")
  .map((name) => name.trim())
  .filter(Boolean);

const db = connect({ address, password, username: env("CHRONODB_USERNAME", "meridian") });
const server = createApp({
  db,
  distDir: fileURLToPath(new URL("../dist", import.meta.url)),
  allowedHosts: allowedHosts.length > 0 ? allowedHosts : undefined,
});

server.listen(port, host, () => {
  console.log(`meridian: http://${host}:${port}/ui/ (ChronoDB at ${address}, ${password ? "with" : "no"} password)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
