import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { type ReactNode, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api, type Version } from '../lib/api';
import { buttonClass } from '../lib/look';
import { useView } from '../lib/moment';
import { order, settle } from '../lib/motion';
import { decodePayload } from '../lib/payload';
import { spanOf } from '../lib/span';
import { formatCommit, formatValid, nowSeconds, OPEN } from '../lib/time';
import { Lifespan } from './Lifespan';
import { ErrorNote, IconButton, Loading, Relation, TagList } from './ui';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 py-2">
      <dt className="w-24 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
    </div>
  );
}

const wasKnown = (v: Version, asOf: bigint) =>
  BigInt(v.commit_t) <= asOf && (v.superseded_t === '0' || asOf < BigInt(v.superseded_t));

function Details({ versions }: { versions: Version[] }) {
  const { clocks, setClocks, linkTo } = useView();
  const now = nowSeconds();
  const at = clocks.validAt ?? now;
  const latest = versions[versions.length - 1];
  const known =
    clocks.asOf === null
      ? latest.superseded_t === '0' ? latest : undefined
      : versions.find((v) => wasKnown(v, BigInt(clocks.asOf!)));
  const shown = known ?? latest;
  const payload = decodePayload(shown.payload);
  const inGraph = shown.from_node !== shown.id || shown.to_node !== shown.id;
  const span = spanOf(versions, at, now);

  return (
    <>
      {!known && (
        <p className="mb-4 animate-row rounded-2xl bg-past-soft px-4 py-3 text-past-ink">
          {clocks.asOf === null
            ? 'This edge was withdrawn. Below is its last version.'
            : 'The database did not hold this edge at the time that is set. Below is its last version.'}
        </p>
      )}
      {payload.kind !== 'empty' && <p className="display animate-rise text-xl leading-7 break-words">{payload.summary}</p>}
      <div className="in-order mt-4 flex animate-rise flex-wrap gap-2" style={order(2)}>
        {known && (
          <Link
            to={linkTo('/search', { like: shown.id })}
            className={buttonClass('solid')}
          >
            Find similar
          </Link>
        )}
        {inGraph && (
          <Link
            to={linkTo('/graph', { node: shown.from_node })}
            className={buttonClass('outline')}
          >
            Show in graph
          </Link>
        )}
      </div>

      <dl className="in-order mt-6 animate-rise divide-y divide-line border-y border-line" style={order(4)}>
        <Row label="Relation">
          <Relation name={shown.relation} />
        </Row>
        {inGraph && (
          <Row label="Nodes">
            <span className="tabular-nums">
              {shown.from_node} → {shown.to_node}
            </span>
          </Row>
        )}
        {shown.tags.length > 0 && (
          <Row label="Tags">
            <TagList tags={shown.tags} />
          </Row>
        )}
        <Row label="True from">{formatValid(shown.valid_from)}</Row>
        <Row label="True until">{formatValid(shown.valid_to)}</Row>
        <Row label="Recorded">{formatCommit(shown.commit_t)}</Row>
        <Row label="Vector">{shown.dims.toLocaleString()} numbers</Row>
      </dl>

      <h3 className="display mt-7 text-base">History</h3>
      <p className="mt-0.5 text-sm text-muted">
        {versions.length === 1 ? 'One version' : `${versions.length} versions, newest first`}. Times are in UTC.
      </p>
      <ol className="mt-3 space-y-2">
        {[...versions].reverse().map((v, i) => (
          <li
            key={v.commit_t}
            style={order(7 + i * 2)}
            className={`in-order animate-rise rounded-2xl p-3.5 transition duration-300 ${v === known ? 'bg-panel shadow-card' : 'bg-sunken'}`}
          >
            <Lifespan from={v.valid_from} to={v.valid_to} at={at} past={clocks.validAt !== null} span={span} />
            <p className="mt-2 text-sm">
              True from {formatValid(v.valid_from)}
              {v.valid_to === OPEN ? ', with no end' : ` until ${formatValid(v.valid_to)}`}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              Recorded {formatCommit(v.commit_t)}
              {v.superseded_t !== '0' && (
                <>
                  , {v === latest ? 'withdrawn' : 'replaced'} {formatCommit(v.superseded_t)}
                </>
              )}
            </p>
            {v !== known && (
              <button
                type="button"
                onClick={() => setClocks({ ...clocks, asOf: v === latest && v.superseded_t === '0' ? null : v.commit_t })}
                className="mt-1.5 text-sm font-medium underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
              >
                See the database as of this version
              </button>
            )}
          </li>
        ))}
      </ol>

      {payload.kind === 'json' && (
        <>
          <h3 className="display mt-7 text-base">Payload</h3>
          <pre className="mt-3 overflow-x-auto rounded-2xl bg-sunken p-3.5 font-mono text-xs">{payload.text}</pre>
        </>
      )}
    </>
  );
}

function History({ id }: { id: string }) {
  const history = useQuery({ queryKey: ['history', id], queryFn: ({ signal }) => api.history(id, signal) });
  if (history.isPending) return <Loading />;
  if (history.isError) return <ErrorNote error={history.error} onRetry={() => void history.refetch()} />;
  if (history.data.versions.length === 0) return <p className="text-muted">There is no edge with this ID.</p>;
  return <Details versions={history.data.versions} />;
}

/** The side panel. It makes room for itself on wide screens and covers part of the page on others. */
export function Inspector({ id }: { id: string }) {
  const { openEdge } = useView();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // An open date picker takes the key first.
      if (e.key === 'Escape' && !e.defaultPrevented) openEdge(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openEdge]);

  const width = { closed: { width: 0 }, open: { width: 'auto' } };
  return (
    <motion.div
      initial="closed"
      animate="open"
      exit="closed"
      variants={width}
      transition={settle}
      className="shrink-0 max-xl:contents"
    >
      <motion.div
        aria-hidden
        onClick={() => openEdge(null)}
        variants={{ closed: { opacity: 0 }, open: { opacity: 1 } }}
        transition={settle}
        className="fixed inset-0 z-30 bg-ink/15 xl:hidden"
      />
      <motion.aside
        aria-label={`Edge ${id}`}
        variants={{ closed: { opacity: 0, x: 48 }, open: { opacity: 1, x: 0 } }}
        transition={settle}
        className="h-full w-[380px] overflow-y-auto border-l border-line bg-panel max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:z-40 max-xl:w-[min(400px,100vw)] max-xl:shadow-float"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-panel/85 py-4 pr-4 pl-6 backdrop-blur-md">
          <h2 className="font-medium text-muted">Edge {id}</h2>
          <IconButton label="Close" onClick={() => openEdge(null)}>
            <X className="size-4" />
          </IconButton>
        </div>
        <div className="px-6 pb-8">
          <History key={id} id={id} />
        </div>
      </motion.aside>
    </motion.div>
  );
}
