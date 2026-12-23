// The helpers of the UI are TypeScript, so Vite loads them.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite, time, query, payload, span, timeline;
before(async () => {
  vite = await createServer({
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
    logLevel: 'error',
  });
  [time, query, payload, span, timeline] = await Promise.all(
    ['time', 'query', 'payload', 'span', 'timeline'].map((name) => vite.ssrLoadModule(`/src/lib/${name}.ts`)),
  );
});
after(() => vite.close());

const base64 = (value) => Buffer.from(value).toString('base64');

test('commit times convert without losing nanoseconds on the way in', () => {
  const ms = Date.UTC(2026, 11, 22, 10, 0, 0, 5);
  assert.equal(time.msToNanos(ms), `${ms}000000`);
  assert.equal(time.nanosToMs('1766400000123456789'), 1766400000123);
});

test('the date field reads and writes UTC', () => {
  const ms = Date.UTC(2024, 1, 29, 7, 8, 9);
  assert.equal(time.toInputValue(ms), '2024-02-29T07:08:09');
  assert.equal(time.fromInputValue('2024-02-29T07:08:09'), ms);
  assert.equal(time.fromInputValue(''), null);
  assert.equal(time.fromInputValue('nonsense'), null);
});

test('open and out-of-range times are shown, not thrown', () => {
  assert.equal(time.formatValid(time.OPEN), 'No end');
  assert.equal(time.formatValid('9000000000000000000'), '9000000000000000000');
});

test('a date stored as midnight UTC shows as that date in every time zone', () => {
  const date = time.formatValid(String(Date.UTC(2024, 2, 4) / 1000));
  assert.match(date, /4/);
  assert.doesNotMatch(date, /:/);
  assert.match(time.formatValid(String(Date.UTC(2024, 2, 4, 9, 30) / 1000)), /:30/);
});

test('durations use the two largest units', () => {
  assert.equal(time.formatDuration(42), '42 s');
  assert.equal(time.formatDuration(3_600), '1 h');
  assert.equal(time.formatDuration(93_600), '1 d 2 h');
});

test('vectors are read with or without brackets', () => {
  assert.deepEqual(query.parseVector('[0.1, -2,3e-1]'), [0.1, -2, 0.3]);
  assert.deepEqual(query.parseVector(' 1 2\n3 '), [1, 2, 3]);
  assert.throws(() => query.parseVector('[]'), /Paste/);
  assert.throws(() => query.parseVector('1, two'), /two/);
  assert.throws(() => query.parseVector('1, Infinity'), /Infinity/);
});

test('tags split at the first colon', () => {
  assert.deepEqual(query.parseTags('tenant:acme, url:http://x '), [
    { key: 'tenant', value: 'acme' },
    { key: 'url', value: 'http://x' },
  ]);
  assert.deepEqual(query.parseTags(' '), []);
  assert.throws(() => query.parseTags('tenant'), /key:value/);
});

test('a form becomes a query, or says what is wrong', () => {
  const form = { ...query.emptyQuery, edge: ' 12 ', tags: 'a:b', hops: 2 };
  assert.deepEqual(query.toQuery(form), { edge_id: '12', k: 10, tags: [{ key: 'a', value: 'b' }], expand_depth: 2 });
  assert.throws(() => query.toQuery({ ...form, edge: '' }), /edge ID/);
  assert.throws(() => query.toQuery({ ...form, k: '0' }), /1 and 200/);
});

test('ranks are compared both ways', () => {
  const hits = (...ids) => ids.map((id) => ({ id }));
  assert.deepEqual(query.compareRanks(hits('1', '2', '3'), hits('1', '3', '4')), ['same', 'only here', 'down']);
  assert.deepEqual(query.compareRanks(hits('1', '3', '4'), hits('1', '2', '3')), ['same', 'up', 'only here']);
});

test('payloads show as what they are', () => {
  assert.deepEqual(payload.decodePayload(''), { kind: 'empty' });
  assert.equal(payload.decodePayload(base64('{"text":"Ana works\\nat Acme","n":1}')).summary, 'Ana works at Acme');
  assert.equal(payload.decodePayload(base64('{"n":1}')).summary, '{"n":1}');
  assert.equal(payload.decodePayload(base64('Zoë')).summary, 'Zoë');
  assert.equal(payload.decodePayload(Buffer.from([0xff, 0xfe]).toString('base64')).summary, '2 bytes');
});

test('the shared time axis covers every end that exists', () => {
  const s = span.spanOf([{ valid_from: '100', valid_to: time.OPEN }, { valid_from: '50', valid_to: '900' }], 500, 500);
  assert.ok(s.from < 50 && s.to > 900 && s.to < 1000);
});

test('the timeline counts the facts that are true at a time, up to but not at their end', () => {
  const spans = [];
  for (let i = 0; i < 300; i++) {
    const from = Math.floor(Math.random() * 1000);
    spans.push([String(from), i % 3 ? String(from + 1 + Math.floor(Math.random() * 400)) : time.OPEN]);
  }
  const { countsAt, points } = timeline.buildTimeline(spans, 700);
  const check = (t) => {
    const valid = spans.filter(([from, to]) => Number(from) <= t && (to === time.OPEN || t < Number(to))).length;
    const upcoming = spans.filter(([from]) => Number(from) > t).length;
    assert.deepEqual(countsAt(t), { ended: 300 - valid - upcoming, valid, upcoming }, `at ${t}`);
  };
  for (let t = -5; t < 1500; t++) check(t);
  assert.ok(points.every(([t, count]) => count === countsAt(t).valid));
});

test('the timeline copes with no facts and with extreme dates', () => {
  const none = timeline.buildTimeline([], 1_000_000);
  assert.ok(none.from < 1_000_000 && none.to > 1_000_000);
  const year = 365 * 86_400;
  const spans = Array.from({ length: 200 }, (_, i) => [String(50 * year + i * 86_400), time.OPEN]);
  spans.push(['0', time.OPEN]);
  const { from, countsAt } = timeline.buildTimeline(spans, 52 * year);
  assert.ok(from > 49 * year, 'one old fact does not stretch the axis');
  assert.equal(countsAt(52 * year).valid, 201, 'but it counts');
});

test('axis dates are round, inside the range and few', () => {
  const at = (...date) => Date.UTC(...date) / 1000;
  const labels = (from, to) => timeline.axisDates(from, to).map((d) => d.label);
  assert.deepEqual(labels(at(2018, 4), at(2023, 2)), ['2019', '2020', '2021', '2022', '2023']);
  for (const days of [20, 100, 700, 4000, 40_000, 400_000]) {
    const from = at(1990, 2, 3);
    const dates = timeline.axisDates(from, from + days * 86_400);
    assert.ok(dates.length <= 8, `${days} days gave ${dates.length}`);
    assert.ok(dates.every(({ t }) => t >= from && t <= from + days * 86_400));
  }
});

test('ages read like a sentence', () => {
  assert.equal(time.formatAgo(20), 'Just now');
  assert.match(time.formatAgo(3 * 3600 + 50), /3 hours ago/);
});
