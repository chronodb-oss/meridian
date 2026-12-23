import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from './api';

// Six hues that stay apart for color-blind readers in this order. The name of a relation is always
// shown next to its color, and every relation after the sixth is gray.
const COLORS = ['#257de0', '#00b894', '#ec4647', '#6a4ce2', '#f2a600', '#008a17'];
export const OTHER_COLOR = '#9a9c9f';

/** Reads every edge on the server, so it runs once and again only when asked. */
export function useStats() {
  return useQuery({ queryKey: ['stats'], queryFn: ({ signal }) => api.stats(signal), staleTime: Infinity });
}

export function useRelationColor(): (relation: string) => string {
  const { data } = useStats();
  return useCallback(
    (relation) => {
      const names = (data?.relations ?? []).map((r) => r.name).filter(Boolean).sort();
      return COLORS[names.indexOf(relation)] ?? OTHER_COLOR;
    },
    [data],
  );
}
