import { OPEN } from './time';

const DAY = 86_400;

/** How many of a sorted list are at or before t. */
function countUpTo(sorted: number[], t: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] <= t) low = middle + 1;
    else high = middle;
  }
  return low;
}

export interface Counts {
  ended: number;
  valid: number;
  upcoming: number;
}

export interface FactTimeline {
  from: number;
  to: number;
  most: number;
  points: [t: number, valid: number][];
  countsAt: (t: number) => Counts;
}

const STEPS = 400;

/** How many facts were true at any time. A fact is true from its start up to, but not at, its end. */
export function buildTimeline(spans: [string, string][], now: number): FactTimeline {
  const starts = spans.map(([from]) => Number(from)).sort((a, b) => a - b);
  const ends = spans
    .filter(([, to]) => to !== OPEN)
    .map(([, to]) => Number(to))
    .sort((a, b) => a - b);

  const countsAt = (t: number): Counts => {
    const started = countUpTo(starts, t);
    const ended = countUpTo(ends, t);
    return { ended, valid: started - ended, upcoming: spans.length - started };
  };

  // A few facts with extreme dates must not squeeze the rest into a corner. They are still counted.
  const at = (sorted: number[], part: number) => sorted[Math.floor((sorted.length - 1) * part)];
  const first = Math.min(starts.length ? at(starts, 0.01) : now, now);
  const last = Math.max(now, starts.length ? at(starts, 0.99) : now, ends.length ? at(ends, 0.99) : now);
  const range = Math.max(last - first, 30 * DAY);
  const from = first - range * 0.02;
  const to = last + range * 0.04;

  const points: [number, number][] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = from + ((to - from) * i) / STEPS;
    points.push([t, countsAt(t).valid]);
  }
  return { from, to, most: Math.max(1, ...points.map(([, n]) => n)), points, countsAt };
}

/** Round dates for an axis: the first of a month or a year, at most seven of them. */
export function axisDates(from: number, to: number): { t: number; label: string }[] {
  const start = new Date(from * 1000);
  const months = (to - from) / (30.44 * DAY);
  const step = [1, 3, 6, 12, 24, 60, 120, 240, 600, 1200].find((n) => months / n <= 7) ?? 12_000;
  const dates = [];
  const base = start.getUTCFullYear() * 12 + start.getUTCMonth();
  for (let m = Math.ceil(base / step) * step; ; m += step) {
    const t = Date.UTC(Math.floor(m / 12), m % 12) / 1000;
    if (!(t <= to)) break;
    if (t < from) continue;
    const date = new Date(t * 1000);
    const year = String(date.getUTCFullYear());
    const month = date.toLocaleString(undefined, { month: 'short', timeZone: 'UTC' });
    dates.push({ t, label: step >= 12 ? year : date.getUTCMonth() === 0 ? year : month });
  }
  return dates;
}
