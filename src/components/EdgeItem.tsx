import type { ReactNode } from 'react';
import type { Edge } from '../lib/api';
import { useView } from '../lib/moment';
import { decodePayload } from '../lib/payload';
import { formatValid, OPEN } from '../lib/time';
import { Relation } from './ui';

/** One edge in a list of results. Opens it in the side panel. */
export function EdgeItem({ edge, lead, trail }: { edge: Edge; lead: ReactNode; trail?: ReactNode }) {
  const { edge: selected, openEdge } = useView();
  const payload = decodePayload(edge.payload);
  const linked = edge.from_node !== edge.id || edge.to_node !== edge.id;
  return (
    <button
      type="button"
      onClick={() => openEdge(edge.id)}
      className={`flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition duration-200 ease-soft active:scale-[0.99] ${
        selected === edge.id ? 'bg-ink/[0.055]' : 'hover:bg-ink/[0.035]'
      }`}
    >
      <span className="w-6 shrink-0 text-right text-faint tabular-nums">{lead}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {payload.kind === 'empty' ? `Edge ${edge.id}` : payload.summary}
        </span>
        <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
          <Relation name={edge.relation} />
          {linked && (
            <span className="tabular-nums">
              {edge.from_node} → {edge.to_node}
            </span>
          )}
          <span>
            {edge.valid_to === OPEN
              ? `Since ${formatValid(edge.valid_from)}`
              : `${formatValid(edge.valid_from)} to ${formatValid(edge.valid_to)}`}
          </span>
        </span>
      </span>
      {trail !== undefined && <span className="shrink-0 text-sm text-muted tabular-nums">{trail}</span>}
    </button>
  );
}
