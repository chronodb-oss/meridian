import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Moment } from './api';
import { nowSeconds } from './time';

/** A setting of the two clocks. null means now for `validAt` and the latest state for `asOf`. */
export interface Clocks {
  validAt: number | null; // Unix seconds
  asOf: string | null; // Unix nanoseconds
}

/** For calls where a missing date means now. */
export const toMoment = ({ validAt, asOf }: Clocks): Moment => ({ valid_at: validAt ?? 0, as_of: asOf ?? '0' });

/** For ListEdges, where 0 means any date. */
export const toListMoment = (clocks: Clocks, anyDate: boolean): Moment => ({
  valid_at: anyDate ? 0 : (clocks.validAt ?? nowSeconds()),
  as_of: clocks.asOf ?? '0',
});

const digits = (value: string | null) => (value !== null && /^-?\d{1,19}$/.test(value) ? value : null);

/**
 * What is on screen lives in the URL, so it survives a reload and can be shared: the clocks as
 * `valid` and `known`, and the edge in the side panel as `edge`.
 */
export function useView() {
  const [params, setParams] = useSearchParams();
  const valid = digits(params.get('valid'));
  const asOf = digits(params.get('known'));
  const edge = digits(params.get('edge'));

  const clocks = useMemo<Clocks>(() => ({ validAt: valid === null ? null : Number(valid), asOf }), [valid, asOf]);

  const update = useCallback(
    (changes: Record<string, string | null>) =>
      setParams((before) => {
        const next = new URLSearchParams(before);
        for (const [name, value] of Object.entries(changes)) {
          if (value === null) next.delete(name);
          else next.set(name, value);
        }
        return next;
      }),
    [setParams],
  );

  const setClocks = useCallback(
    (next: Clocks) => update({ valid: next.validAt === null ? null : String(next.validAt), known: next.asOf }),
    [update],
  );
  const openEdge = useCallback((id: string | null) => update({ edge: id }), [update]);

  /** A link to another screen that keeps the clocks, unless `extra` sets them. */
  const linkTo = useCallback(
    (pathname: string, extra: Record<string, string> = {}) => {
      const next = new URLSearchParams();
      if (valid !== null) next.set('valid', valid);
      if (asOf !== null) next.set('known', asOf);
      for (const [name, value] of Object.entries(extra)) next.set(name, value);
      return { pathname, search: next.toString() };
    },
    [valid, asOf],
  );

  return { params, clocks, setClocks, edge, openEdge, linkTo };
}
