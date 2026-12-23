import type { Hit, Query, Tag } from './api';

export interface QueryForm {
  by: 'edge' | 'vector';
  edge: string;
  vector: string;
  k: string;
  tags: string;
  hops: number;
}

export const emptyQuery: QueryForm = { by: 'edge', edge: '', vector: '', k: '10', tags: '', hops: 0 };

export function parseVector(text: string): number[] {
  const parts = text.replace(/^\s*\[|\]\s*$/g, '').split(/[\s,]+/).filter(Boolean);
  const vector = parts.map(Number);
  if (vector.length === 0) throw new Error('Paste a query vector.');
  const wrong = vector.findIndex((x) => !Number.isFinite(x));
  if (wrong >= 0) throw new Error(`“${parts[wrong].slice(0, 20)}” in the vector is not a number.`);
  return vector;
}

/** Reads "tenant:acme, plan:pro". A value may contain colons, a key may not. */
export function parseTags(text: string): Tag[] {
  return text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const colon = part.indexOf(':');
      if (colon <= 0) throw new Error(`Write the tag “${part}” as key:value.`);
      return { key: part.slice(0, colon).trim(), value: part.slice(colon + 1).trim() };
    });
}

export function parseId(text: string, what: string): string {
  const id = text.trim();
  if (!/^[1-9]\d{0,18}$/.test(id)) throw new Error(`${what} must be a whole number above 0.`);
  return id;
}

/** Throws an Error with a sentence to show next to the form. */
export function toQuery(form: QueryForm): Query {
  const k = Number(form.k);
  if (!Number.isInteger(k) || k < 1 || k > 200) throw new Error('Results must be between 1 and 200.');
  const rest = { k, tags: parseTags(form.tags), expand_depth: form.hops };
  return form.by === 'edge'
    ? { edge_id: parseId(form.edge, 'The edge ID'), ...rest }
    : { vector: parseVector(form.vector), ...rest };
}

export type Change = 'only here' | 'up' | 'down' | 'same';

/** How each result on one side ranks compared with the other side. */
export function compareRanks(here: Hit[], there: Hit[]): Change[] {
  const ranks = new Map(there.map((hit, i) => [hit.id, i]));
  return here.map((hit, i) => {
    const other = ranks.get(hit.id);
    if (other === undefined) return 'only here';
    return other === i ? 'same' : i < other ? 'up' : 'down';
  });
}
