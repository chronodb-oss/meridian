// The gRPC side: one client for ChronoDB, which signs in by itself when a password is set.
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

const protoDir = fileURLToPath(new URL("../proto", import.meta.url));

const definition = protoLoader.loadSync(path.join(protoDir, "chronodb/v1/chronodb.proto"), {
  keepCase: true,
  longs: String, // commit times are nanoseconds and do not fit in a JavaScript number
  enums: String,
  defaults: true,
  includeDirs: [protoDir],
});

export const { ChronoDBService } = grpc.loadPackageDefinition(definition).chronodb.v1;

const TIMEOUT_MS = 20_000;
const MAX_MESSAGE_BYTES = 16 << 20; // chronod sends at most 8 MiB

export function connect({ address, username = "meridian", password = "" }) {
  const client = new ChronoDBService(address, grpc.credentials.createInsecure(), {
    "grpc.max_receive_message_length": MAX_MESSAGE_BYTES,
  });

  const unary = (method, request, metadata = new grpc.Metadata()) =>
    new Promise((resolve, reject) => {
      client[method](request, metadata, { deadline: Date.now() + TIMEOUT_MS }, (err, response) =>
        err ? reject(err) : resolve(response),
      );
    });

  let session = null; // a promise, so that concurrent calls share one login
  function signIn() {
    if (!session) {
      const attempt = unary("Login", { username, password }).then((r) => {
        const metadata = new grpc.Metadata();
        metadata.set("session-token", r.session_token);
        return metadata;
      });
      attempt.catch(() => {
        if (session === attempt) session = null;
      });
      session = attempt;
    }
    return session;
  }

  return {
    async call(method, request = {}) {
      if (!password) return unary(method, request);
      const used = signIn();
      const metadata = await used;
      try {
        return await unary(method, request, metadata);
      } catch (err) {
        if (err.code !== grpc.status.UNAUTHENTICATED) throw err;
        if (session === used) session = null; // expired, or chronod restarted
        return unary(method, request, await signIn());
      }
    },
    close: () => client.close(),
  };
}
