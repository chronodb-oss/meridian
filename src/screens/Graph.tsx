import { useQuery } from '@tanstack/react-query';
import { type FormEvent, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraphArt } from '../components/Art';
import { EdgeItem } from '../components/EdgeItem';
import { GraphCanvas } from '../components/GraphCanvas';
import { Page } from '../components/Page';
import { Button, Empty, ErrorNote, Field, Input, Loading, Relation, Segmented } from '../components/ui';
import { api, type Direction, type Walk } from '../lib/api';
import { toMoment, useView } from '../lib/moment';
import { order } from '../lib/motion';
import { parseId } from '../lib/query';
import { useRelationColor, useStats } from '../lib/relations';

function Drawing({ walk }: { walk: Walk }) {
  const { clocks, edge, openEdge, linkTo } = useView();
  const navigate = useNavigate();
  const colorOf = useRelationColor();
  const onNode = useCallback((node: string) => navigate(linkTo('/graph', { node })), [navigate, linkTo]);
  const graph = useQuery({
    queryKey: ['traverse', walk, clocks],
    queryFn: ({ signal }) => api.traverse({ ...walk, ...toMoment(clocks) }, signal),
  });
  if (graph.isPending) return <Loading />;
  if (graph.isError) return <ErrorNote error={graph.error} onRetry={() => void graph.refetch()} />;
  const { edges, truncated } = graph.data;
  if (edges.length === 0) {
    return <Empty title="No edges from here">Nothing connects to this node at the times that are set.</Empty>;
  }
  return (
    <>
      <div className="relative h-[min(56vh,560px)] min-h-80 overflow-hidden rounded-3xl dots bg-sunken shadow-[inset_0_0_0_1px_rgb(10_10_10/0.05)]">
        <GraphCanvas
          edges={edges}
          starts={walk.start_nodes}
          selected={edge}
          colorOf={colorOf}
          onEdge={openEdge}
          onNode={onNode}
        />
      </div>
      <p className="mt-3 px-3 text-sm text-muted">
        {edges.length.toLocaleString()} {edges.length === 1 ? 'edge' : 'edges'}
        {truncated && ', and more that were left out'}. Select an edge to read it, or a node to start from it.
      </p>
      <ol className="mt-3">
        {edges.map((e, i) => (
          <li key={e.edge.id} className="in-order animate-row" style={order(i)}>
            <EdgeItem edge={e.edge} lead={e.hop} />
          </li>
        ))}
      </ol>
    </>
  );
}

function GraphForm({ node }: { node: string | null }) {
  const stats = useStats();
  const [text, setText] = useState(node ?? '');
  const [depth, setDepth] = useState(2);
  const [direction, setDirection] = useState<Direction>('both');
  const [relations, setRelations] = useState<string[]>([]);
  const [starts, setStarts] = useState<string[]>(() => (node && /^[1-9]\d{0,18}$/.test(node) ? [node] : []));
  const [error, setError] = useState<unknown>(null);
  const names = (stats.data?.relations ?? []).map((r) => r.name).filter(Boolean).sort();

  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const parts = text.split(/[\s,]+/).filter(Boolean);
      if (parts.length === 0) throw new Error('Enter a node ID.');
      setStarts(parts.map((part) => parseId(part, 'A node ID')));
      setError(null);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="grid gap-8 px-6 pb-10 lg:grid-cols-[300px_minmax(0,1fr)] lg:px-8">
      <form onSubmit={submit} className="space-y-5 self-start rounded-3xl bg-sunken p-5">
        <Field label="Start at nodes" hint="One ID, or several with commas.">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="For example 1" />
        </Field>
        <div>
          <span className="mb-1.5 block text-sm font-medium">Hops</span>
          <Segmented
            label="Hops"
            value={depth}
            options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
            onChange={setDepth}
          />
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium">Direction</span>
          <Segmented
            label="Direction"
            value={direction}
            options={[
              { value: 'both', label: 'Both' },
              { value: 'out', label: 'Outgoing' },
              { value: 'in', label: 'Incoming' },
            ]}
            onChange={setDirection}
          />
        </div>
        {names.length > 0 && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Relations</legend>
            <div className="-m-1 flex max-h-56 flex-wrap gap-1.5 overflow-y-auto p-1">
              {names.map((name) => (
                <label
                  key={name}
                  className="flex max-w-full cursor-pointer items-center rounded-full bg-panel px-2.5 py-1 text-sm ring-1 ring-ink/12 transition duration-200 ease-soft ring-inset hover:bg-ink/[0.045] active:scale-[0.97] has-checked:bg-ink has-checked:text-white has-checked:ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={relations.includes(name)}
                    onChange={(e) =>
                      setRelations(e.target.checked ? [...relations, name] : relations.filter((r) => r !== name))
                    }
                  />
                  <Relation name={name} />
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-faint">None chosen means all of them.</p>
          </fieldset>
        )}
        {error !== null && <ErrorNote error={error} />}
        <Button type="submit" variant="solid" className="w-full">
          Draw
        </Button>
      </form>
      <div className="min-w-0">
        {starts.length > 0 ? (
          <Drawing walk={{ start_nodes: starts, depth, direction, relations }} />
        ) : (
          <Empty title="Walk from any node" art={<GraphArt />}>
            Enter a node ID to see what it connects to, or open an edge and choose “Show in graph”.
          </Empty>
        )}
      </div>
    </div>
  );
}

export default function Graph() {
  const { params } = useView();
  const node = params.get('node');
  return (
    <Page title="Graph" about="Follow relations from node to node, as they were at the times that are set." clocks>
      <GraphForm key={node} node={node} />
    </Page>
  );
}
