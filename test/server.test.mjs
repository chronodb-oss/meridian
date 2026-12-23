import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import * as grpc from '@grpc/grpc-js';
import { createApp } from '../server/app.mjs';
import { ChronoDBService, connect } from '../server/chronodb.mjs';

const PASSWORD = 'test-password';
const COMMIT_T = '1766400000123456789'; // too large for a JavaScript number
const edge = (id) => ({
  id: String(id),
  vector: [0.5, 0.25],
  relation: 'works_at',
  from_node: '1',
  to_node: '2',
  valid_from: '100',
  valid_to: '9223372036854775807',
  commit_t: COMMIT_T,
  payload: Buffer.from('{"text":"hi"}'),
  tags: [{ key: 'tenant', value: 'acme' }],
});

// A stand-in for chronod that requires a password and records what it was asked.
let calls = [];
let sessions = new Set();
let logins = 0;
let stored = 5;
const guarded = (name, answer) => (call, done) => {
  if (!sessions.has(String(call.metadata.get('session-token')[0]))) {
    return done({ code: grpc.status.UNAUTHENTICATED, details: 'invalid or expired session token' });
  }
  calls.push([name, call.request]);
  const reply = answer(call.request);
  return reply instanceof Error ? done(reply) : done(null, reply);
};
const failure = (code, details) => Object.assign(new Error(details), { code, details });

const chronod = new grpc.Server();
chronod.addService(ChronoDBService.service, {
  Health: (_, done) => done(null, { status: 'ok', version: 'dev', uptime_seconds: 5 }),
  Login: ({ request }, done) => {
    logins++;
    if (request.password !== PASSWORD) return done({ code: grpc.status.UNAUTHENTICATED, details: 'invalid username or password' });
    const token = `token-${logins}`;
    sessions.add(token);
    return done(null, { session_token: token });
  },
  GetStats: guarded('GetStats', () => ({ disk_usage_bytes: '10', hnsw_layers: 2, relation_distribution: { works_at: '3' } })),
  ListEdges: guarded('ListEdges', ({ limit, offset }) => {
    const left = stored > 5 ? Math.max(0, stored - Number(offset)) : stored;
    return { edges: Array.from({ length: Math.min(limit, left) }, (_, i) => edge(i + 1)) };
  }),
  GetEdge: guarded('GetEdge', ({ id }) => (id === '404' ? failure(grpc.status.NOT_FOUND, 'edge not found') : { edge: edge(id) })),
  GetHistory: guarded('GetHistory', ({ id }) => ({ versions: [{ ...edge(id), superseded_t: '0' }] })),
  Search: guarded('Search', () => ({ results: [{ ...edge(7), distance: 0.5 }], expanded: [{ hop: 1, edge: edge(8) }] })),
  Traverse: guarded('Traverse', () => ({ edges: [{ hop: 1, edge: edge(9) }], truncated: true })),
});

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));

let address, dist, db, app, port;

/** fetch() does not let a caller choose Host or Sec-Fetch-Site, so this goes one level lower. */
function request(target, { method = 'GET', headers = {}, body, on = port } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: on, path: target, method, headers }, (res) => {
      let text = '';
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end(body);
  });
}
async function api(name, body = {}, headers = {}, on = port) {
  const res = await request(`/ui/api/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    on,
  });
  return { ...res, json: JSON.parse(res.text) };
}

before(async () => {
  const grpcPort = await new Promise((resolve, reject) =>
    chronod.bindAsync('127.0.0.1:0', grpc.ServerCredentials.createInsecure(), (err, p) => (err ? reject(err) : resolve(p))),
  );
  address = `127.0.0.1:${grpcPort}`;
  const tmp = await mkdtemp(path.join(tmpdir(), 'meridian-'));
  dist = path.join(tmp, 'dist');
  await mkdir(path.join(dist, 'assets'), { recursive: true });
  await writeFile(path.join(tmp, 'secret.txt'), 'secret');
  await writeFile(path.join(dist, 'index.html'), 'the page');
  await writeFile(path.join(dist, 'assets/app.js'), 'the script');
  db = connect({ address, password: PASSWORD });
  app = createApp({ db, distDir: dist, allowedHosts: ['localhost', '127.0.0.1'] });
  port = await listen(app);
});

after(async () => {
  app.close();
  db.close();
  chronod.forceShutdown();
  await rm(path.dirname(dist), { recursive: true });
});

beforeEach(() => {
  calls = [];
});

test('signs in once for concurrent calls, and again when the session is gone', async () => {
  logins = 0;
  sessions.clear();
  await Promise.all([api('stats'), api('stats'), api('edges')]);
  assert.equal(logins, 1);
  sessions.clear(); // chronod restarted
  assert.equal((await api('stats')).status, 200);
  assert.equal(logins, 2);
});

test('a wrong password is tried once per call and explained', async () => {
  const wrong = connect({ address, password: 'nope' });
  const server = createApp({ db: wrong, distDir: dist });
  const on = await listen(server);
  logins = 0;
  const res = await api('stats', {}, {}, on);
  assert.equal(res.status, 502);
  assert.match(res.json.error, /CHRONODB_PASSWORD/);
  assert.equal(logins, 1);
  server.close();
  wrong.close();
});

test('the session token and the password never reach the browser', async () => {
  for (const name of ['health', 'stats', 'edges']) {
    const { text } = await api(name);
    assert.doesNotMatch(text, /token-|test-password/);
  }
  assert.equal((await api('login', { username: 'a', password: '' })).status, 404);
});

test('edges keep exact commit times, lose their vectors and say if more follow', async () => {
  const { json } = await api('edges', { limit: 3, offset: 4, valid_at: 0, as_of: COMMIT_T });
  assert.equal(json.edges.length, 3);
  assert.equal(json.more, true);
  assert.equal(json.edges[0].commit_t, COMMIT_T);
  assert.equal(json.edges[0].dims, 2);
  assert.equal(json.edges[0].vector, undefined);
  assert.equal(Buffer.from(json.edges[0].payload, 'base64').toString(), '{"text":"hi"}');
  const [, sent] = calls.at(-1);
  assert.equal(sent.as_of, COMMIT_T);
  assert.equal(sent.offset, '4');
  assert.equal((await api('edges', { limit: 5 })).json.more, false);
});

test('the timeline reads every page, sends only dates and says when it stopped early', async () => {
  try {
    stored = 600;
    const { json } = await api('timeline');
    assert.deepEqual(calls.map(([, sent]) => sent.offset), ['0', '250', '500']);
    assert.equal(json.spans.length, 600);
    assert.deepEqual(json.spans[0], ['100', '9223372036854775807']);
    assert.equal(json.last_commit, COMMIT_T);
    assert.equal(json.more, false);
    stored = 9000;
    const cut = (await api('timeline')).json;
    assert.equal(cut.spans.length, 5000);
    assert.equal(cut.more, true);
  } finally {
    stored = 5;
  }
});

test('search takes the vector of an edge at the same as_of, or the one that is given', async () => {
  const byEdge = await api('search', { edge_id: '3', k: 5, as_of: COMMIT_T, valid_at: 99, tags: [{ key: 'a', value: 'b' }], expand_depth: 1 });
  assert.equal(byEdge.status, 200);
  assert.deepEqual(calls.map(([name]) => name), ['GetEdge', 'Search']);
  assert.equal(calls[0][1].as_of, COMMIT_T);
  const sent = calls[1][1];
  assert.deepEqual(sent.query_vector, [0.5, 0.25]);
  assert.deepEqual([sent.k, sent.valid_at, sent.as_of, sent.expand_depth], [5, '99', COMMIT_T, 1]);
  assert.deepEqual(sent.tags, [{ key: 'a', value: 'b' }]);
  assert.equal(byEdge.json.results[0].distance, 0.5);
  assert.equal(byEdge.json.expanded[0].hop, 1);

  await api('search', { vector: [1, 2, 3] });
  assert.deepEqual(calls.at(-1)[1].query_vector, [1, 2, 3]);
  assert.equal((await api('search', { edge_id: '404' })).status, 404);
});

test('traverse passes on where, how far and which way', async () => {
  const { json } = await api('traverse', { start_nodes: ['5'], depth: 3, direction: 'in', relations: ['works_at'] });
  const [, sent] = calls.at(-1);
  assert.deepEqual([sent.start_nodes, sent.depth, sent.direction, sent.relations], [['5'], 3, 'DIRECTION_IN', ['works_at']]);
  assert.equal(json.truncated, true);
});

test('bad input is refused before it reaches ChronoDB', async () => {
  const wrong = [
    ['edges', { limit: 100_000 }],
    ['edges', { as_of: '-1' }],
    ['edges', { as_of: '99999999999999999999' }],
    ['edges', { valid_at: 'yesterday' }],
    ['history', { id: 0 }],
    ['history', { id: '1; drop' }],
    ['search', {}],
    ['search', { vector: ['a'] }],
    ['search', { vector: [1], k: 0 }],
    ['search', { vector: [1], expand_depth: 9 }],
    ['traverse', { start_nodes: [] }],
    ['traverse', { start_nodes: ['x'] }],
  ];
  for (const [name, body] of wrong) {
    const res = await api(name, body);
    assert.equal(res.status, 400, `${name} ${JSON.stringify(body)}`);
    assert.ok(res.json.error);
  }
  assert.equal(calls.length, 0);
});

test('nothing that writes can be called', async () => {
  for (const name of ['ingest', 'Ingest', 'delete', 'closeEdge', 'supersedeEdge', 'restoreSnapshot', 'constructor', '__proto__']) {
    assert.equal((await api(name)).status, 404, name);
  }
});

test('other websites cannot use the API', async () => {
  assert.equal((await api('stats', {}, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await api('stats', {}, { 'Sec-Fetch-Site': 'same-site' })).status, 403);
  assert.equal((await api('stats', {}, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await api('stats', {}, { Host: 'evil.example' })).status, 403);
  const ok = await api('stats', {}, { 'Sec-Fetch-Site': 'same-origin', Host: `localhost:${port}` });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers['access-control-allow-origin'], undefined);
  assert.equal((await request('/ui/api/stats')).status, 405);
});

test('bodies are limited and must be JSON objects', async () => {
  const post = (body) => request('/ui/api/edges', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  assert.equal((await post('{')).status, 400);
  assert.equal((await post('[]')).status, 400);
  assert.equal((await post('null')).status, 400);
  // The connection must stay usable after a refusal, because browsers use it again.
  const large = `{"a":"${'x'.repeat(3 << 20)}"}`;
  for (let i = 0; i < 10; i++) {
    assert.equal((await post(large)).status, 413);
    const refused = await request('/ui/api/edges', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: large });
    assert.equal(refused.status, 415);
    assert.equal((await post('{}')).status, 200);
  }
});

test('serves the UI and only the UI', async () => {
  assert.equal((await request('/')).headers.location, '/ui/');
  assert.equal((await request('/ui')).headers.location, '/ui/');
  assert.equal((await request('/ui/')).text, 'the page');
  assert.equal((await request('/ui/edges?known=1')).text, 'the page');
  const script = await request('/ui/assets/app.js');
  assert.equal(script.text, 'the script');
  assert.match(script.headers['cache-control'], /immutable/);
  assert.equal((await request('/ui/assets/old.js')).status, 404);
  for (const sneaky of ['/ui/../secret.txt', '/ui/assets/../../secret.txt', '/ui//etc/passwd', '/ui/%2e%2e/secret.txt']) {
    assert.doesNotMatch((await request(sneaky)).text, /secret|root:/, sneaky);
  }
});

test('says so when ChronoDB is down', async () => {
  const down = connect({ address: '127.0.0.1:1' });
  const server = createApp({ db: down, distDir: dist });
  const res = await api('health', {}, {}, await listen(server));
  assert.equal(res.status, 503);
  assert.match(res.json.error, /not reachable/);
  server.close();
  down.close();
});
