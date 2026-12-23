# Meridian

A web UI for [ChronoDB](https://github.com/chronodb-oss/chronodb). It lets you look around in a database at any point in time. It only reads: nothing in Meridian changes your data.

| Screen | What it is for |
| --- | --- |
| Overview | How many facts were true at any date, and what the database holds. It reads the first 5,000 facts and says so if there are more. |
| Edges | Every fact, with a bar that shows when it was true. Select one for its details and its history. |
| Search | The nearest facts to an edge or to a query vector, filtered by tags. It can also follow the graph from the results. |
| Graph | What a node connects to, up to five hops away |
| Compare | One search at two points in time, side by side |

Two clocks at the top of each screen set the time to look at:

- **True on** is when a fact was true in the world (`valid_at`).
- **As known on** is what the database held at that time, before later corrections (`as_of`).

The clocks are part of the address, so a link shows someone else the same view. All times are in UTC.

## Run it with Docker

This starts ChronoDB and Meridian together. You need nothing but Docker.

```bash
docker compose up --build --wait
```

Then open http://localhost:3000/ui/. ChronoDB listens on `localhost:50051` for your own code. Both are open to your computer only. The data stays in a Docker volume when you stop them with `docker compose down`; adding `--volumes` deletes it.

Set `CHRONODB_PASSWORD` to protect ChronoDB with a password, and `MERIDIAN_PORT` or `CHRONODB_PORT` if a port is taken.

## Run it with Node.js

You need Node.js 20.19 or later and a running `chronod`.

```bash
npm ci
npm run build
npm start
```

Then open http://127.0.0.1:3000/ui/.

| Variable | Default | Meaning |
| --- | --- | --- |
| `CHRONODB_GRPC_ADDR` | `127.0.0.1:50051` | Address of `chronod` |
| `CHRONODB_PASSWORD` | none | The password `chronod` was started with, if any |
| `CHRONODB_USERNAME` | `meridian` | Name to sign in with |
| `HOST` | `127.0.0.1` | Address to listen on. The Docker image uses `0.0.0.0`. |
| `PORT` | `3000` | Port to listen on |
| `ALLOWED_HOSTS` | localhost | Names that Meridian may be opened under, with commas. Any name works when `HOST` is not local and this is not set. |

## Who can see the data

**Meridian has no sign-in of its own.** It signs in to ChronoDB with `CHRONODB_PASSWORD`, so everyone who can open Meridian can read the whole database. By default it only accepts connections from the same machine. Before you set `HOST` to anything else, or publish the port of the Docker image, put a proxy with a sign-in in front of it.

Browsers do not let other websites use the API, and the password and the session token stay on the server. The connection to `chronod` is not encrypted, so keep the two on one machine or on a private network.

## Work on it

`npm start` serves the API. In a second terminal, `npm run dev` serves the UI from source and passes API calls on to it.

```bash
npm test
npm run lint
npm run build
```

| Path | Role |
| --- | --- |
| `server/chronodb.mjs` | gRPC client, and the sign-in to ChronoDB |
| `server/api.mjs` | The JSON calls the UI can make, and the checks on their input |
| `server/app.mjs` | HTTP: the API and the built files |
| `src/lib` | Time, queries, payloads and what is kept in the address |
| `src/components`, `src/screens` | The UI |
| `proto` | A copy of ChronoDB's contract. `npm run proto` updates it from `../chronodb`. |

- Commit times are nanoseconds and do not fit in a JavaScript number. They stay strings everywhere; convert them only with `src/lib/time.ts`.
- Show only what ChronoDB returned or what was measured. No sample data and no placeholders.
- Movement: CSS brings things in, and [Motion](https://motion.dev) handles what changes place or leaves. The timings are in `src/index.css` and `src/lib/motion.ts`. All of it stops when the system asks for less motion.
- Colors are in `src/index.css`. Orange means that a clock is set to the past, and nothing else.

## License

Apache 2.0. See [LICENSE](LICENSE).
