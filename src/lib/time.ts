// ChronoDB keeps two kinds of time. Valid time is in Unix seconds and fits in a number. Commit time
// is in nanoseconds and does not, so it stays a decimal string everywhere outside this file.
//
// Everything is shown and entered in UTC. Dates are usually stored as midnight UTC, and local time
// would show many of them as the day before.

/** The `valid_to` of an edge that has no end. */
export const OPEN = '9223372036854775807';

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** In the form that <input type="datetime-local"> uses, which has no time zone of its own. */
export const toInputValue = (ms: number): string => new Date(ms).toISOString().slice(0, 19);

/** Milliseconds, or null when the field is empty or incomplete. */
export function fromInputValue(value: string): number | null {
  const ms = Date.parse(`${value}Z`);
  return Number.isNaN(ms) ? null : ms;
}

export const msToNanos = (ms: number): string => (BigInt(Math.floor(ms)) * 1_000_000n).toString();
export const nanosToMs = (nanos: string): number => Number(BigInt(nanos) / 1_000_000n);

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', timeZone: 'UTC' });
const minuteFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
const secondFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' });

const MAX_DATE_MS = 8.64e15;

/** Dates outside the range JavaScript can show are given as the raw number. */
function format(f: Intl.DateTimeFormat, ms: number, raw: string): string {
  return Math.abs(ms) <= MAX_DATE_MS ? f.format(ms) : raw;
}

export function formatValid(seconds: string): string {
  if (seconds === OPEN) return 'No end';
  const s = Number(seconds);
  return format(s % 86_400 === 0 ? dateFormat : minuteFormat, s * 1000, seconds);
}

/** For the ends of an axis, where the day does not matter. */
export const formatMonth = (seconds: number) => format(monthFormat, seconds * 1000, String(seconds));

/** A day, for places where the time of day does not matter. */
export const formatDay = (seconds: number) => format(dateFormat, seconds * 1000, String(seconds));

const ago = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** For example "3 hours ago". */
export function formatAgo(seconds: number): string {
  const units: [number, Intl.RelativeTimeFormatUnit][] = [
    [365 * 86_400, 'year'],
    [30 * 86_400, 'month'],
    [86_400, 'day'],
    [3_600, 'hour'],
    [60, 'minute'],
  ];
  const unit = units.find(([size]) => seconds >= size);
  return unit ? ago.format(-Math.floor(seconds / unit[0]), unit[1]) : 'Just now';
}

export const formatCommit = (nanos: string) => format(secondFormat, nanosToMs(nanos), nanos);

export function formatDuration(seconds: number): string {
  const units: [number, string][] = [
    [86_400, 'd'],
    [3_600, 'h'],
    [60, 'min'],
  ];
  const at = units.findIndex(([size]) => seconds >= size);
  if (at < 0) return `${Math.floor(seconds)} s`;
  const [size, unit] = units[at];
  const next = units[at + 1];
  const rest = next ? Math.floor((seconds % size) / next[0]) : 0;
  return `${Math.floor(seconds / size)} ${unit}${rest ? ` ${rest} ${next[1]}` : ''}`;
}
