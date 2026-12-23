import { OPEN } from './time';

export interface Span {
  from: number;
  to: number;
}

/** The range of time that fits all the given edges and the moment that is being looked at. */
export function spanOf(edges: { valid_from: string; valid_to: string }[], at: number, now: number): Span {
  let from = Math.min(at, now);
  let to = Math.max(at, now);
  for (const e of edges) {
    from = Math.min(from, Number(e.valid_from));
    if (e.valid_to !== OPEN) to = Math.max(to, Number(e.valid_to));
  }
  const margin = Math.max((to - from) * 0.04, 1);
  return { from: from - margin, to: to + margin };
}
