import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CompareArt, GraphArt, SearchArt, TimeArt } from '../components/Art';
import { FactTimeline } from '../components/FactTimeline';
import { Page } from '../components/Page';
import { Button, Digits, Empty, ErrorNote, Loading, Relation } from '../components/ui';
import { api, type Stats, type Timeline } from '../lib/api';
import { useView } from '../lib/moment';
import { order } from '../lib/motion';
import { useRelationColor, useStats } from '../lib/relations';
import { formatAgo, formatCommit, nanosToMs } from '../lib/time';
import { buildTimeline } from '../lib/timeline';

function Tile({ label, at, children }: { label: string; at: number; children: ReactNode }) {
  return (
    <section
      className="in-order flex animate-rise flex-col rounded-3xl bg-panel p-5 shadow-card transition-shadow duration-400 ease-soft hover:shadow-lift"
      style={order(at)}
    >
      <h2 className="text-muted">{label}</h2>
      {children}
    </section>
  );
}

const big = 'display mt-1.5 text-[44px] leading-none';

/** All facts, split by whether their time is over, is now or is still to come. */
function EdgesTile({ total, timeline, now }: { total: number; timeline: Timeline | undefined; now: number }) {
  const counts = timeline && buildTimeline(timeline.spans, now).countsAt(now);
  const parts = counts
    ? [
        { label: 'ended', count: counts.ended, look: 'bg-gone' },
        { label: 'true now', count: counts.valid, look: 'bg-ink' },
        { label: 'upcoming', count: counts.upcoming, look: 'bg-panel ring-1 ring-ink/40 ring-inset' },
      ].filter((part) => part.count > 0)
    : [];
  return (
    <Tile label="Edges" at={3}>
      <p className={big}>
        <Digits value={total.toLocaleString()} />
      </p>
      <div className="mt-auto pt-4">
        {timeline && !timeline.more && (
          <>
            <div aria-hidden className="flex h-2 animate-grow gap-0.5">
              {parts.map((part) => (
                <span key={part.label} className={`min-w-1.5 rounded-full ${part.look}`} style={{ flexGrow: part.count }} />
              ))}
            </div>
            <p className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
              {parts.map((part) => (
                <span key={part.label} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className={`size-2 rounded-full ${part.look}`} />
                  {part.count.toLocaleString()} {part.label}
                </span>
              ))}
            </p>
          </>
        )}
      </div>
    </Tile>
  );
}

function RelationsTile({ names }: { names: string[] }) {
  const colorOf = useRelationColor();
  return (
    <Tile label="Relations" at={5}>
      <p className={big}>
        <Digits value={names.length.toLocaleString()} />
      </p>
      <div aria-hidden className="mt-auto flex pt-4">
        {names.slice(0, 10).map((name, i) => (
          <span
            key={name}
            className="in-order -mr-1.5 size-6 animate-pop rounded-full ring-2 ring-panel"
            style={{ ...order(8 + i), backgroundColor: colorOf(name) }}
          />
        ))}
      </div>
    </Tile>
  );
}

function RecordedTile({ timeline, now }: { timeline: Timeline; now: number }) {
  const seconds = Math.max(0, now - nanosToMs(timeline.last_commit) / 1000);
  return (
    <Tile label="Last recorded" at={7}>
      <p className="display mt-1.5 text-[28px] leading-[44px]">{formatAgo(seconds)}</p>
      <p className="mt-auto pt-4 text-sm text-muted">{formatCommit(timeline.last_commit)} UTC</p>
    </Tile>
  );
}

const share = (part: number, total: number) => {
  const percent = (part / total) * 100;
  return percent < 1 ? '<1%' : `${Math.round(percent)}%`;
};

function ByRelation({ stats, total }: { stats: Stats; total: number }) {
  const colorOf = useRelationColor();
  const rows = [...stats.relations].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return (
    <section className="in-order animate-rise rounded-3xl bg-panel p-6 shadow-card" style={order(9)}>
      <h2 className="display text-xl leading-7">Edges by relation</h2>
      <p className="mt-0.5 text-muted">Includes facts whose time has ended.</p>
      <ul className="-mx-3 mt-4">
        {rows.map((r, i) => (
          <li
            key={r.name}
            style={order(10 + i)}
            className="grid grid-cols-[minmax(0,8rem)_1fr_2.5rem_3rem] items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-200 hover:bg-ink/[0.035] sm:gap-4"
          >
            <Relation name={r.name} />
            <span className="h-2.5">
              <span
                className="in-order block h-full min-w-1.5 animate-grow rounded-full transition-[width] duration-600 ease-soft"
                style={{ width: `${(r.count / rows[0].count) * 100}%`, backgroundColor: colorOf(r.name) }}
              />
            </span>
            <span className="text-right text-faint tabular-nums">{share(r.count, total)}</span>
            <span className="text-right font-medium tabular-nums">{r.count.toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const places = [
  { path: '/edges', art: <TimeArt />, title: 'Edges' },
  { path: '/search', art: <SearchArt />, title: 'Search' },
  { path: '/graph', art: <GraphArt />, title: 'Graph' },
  { path: '/compare', art: <CompareArt />, title: 'Compare' },
];

function Places() {
  const { linkTo } = useView();
  return (
    <ul className="grid grid-cols-2 gap-4">
      {places.map(({ path, art, title }, i) => (
        <li key={path} className="in-order animate-rise" style={order(10 + i * 2)}>
          <Link
            to={linkTo(path)}
            className="group flex h-full flex-col overflow-hidden rounded-3xl bg-panel shadow-card transition duration-400 ease-soft hover:-translate-y-1 hover:shadow-lift active:translate-y-0 active:scale-[0.99]"
          >
            <span className="dots flex flex-1 items-center bg-sunken px-2 py-3">{art}</span>
            <span className="display flex items-center justify-between px-4 py-3 text-base">
              {title}
              <ArrowUpRight className="size-4 text-faint transition duration-300 ease-soft group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Reads the facts on the server, so like the stats it runs once and again only when asked. */
const useTimeline = () =>
  useQuery({ queryKey: ['timeline'], queryFn: ({ signal }) => api.timeline(signal), staleTime: Infinity });

export function Overview() {
  const stats = useStats();
  const timeline = useTimeline();
  const refresh = () => void Promise.all([stats.refetch(), timeline.refetch()]);
  const busy = stats.isFetching || timeline.isFetching;
  const total = stats.data?.relations.reduce((sum, r) => sum + r.count, 0) ?? 0;
  // "Now" is when the facts were read, so that the numbers on the page agree with each other.
  const now = Math.floor(timeline.dataUpdatedAt / 1000);

  return (
    <Page
      title="Overview"
      about="What this ChronoDB holds, and when it was true."
      actions={
        <Button onClick={refresh} disabled={busy}>
          <RefreshCw className={`size-3.5 ${busy ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      }
    >
      <div className="px-6 pb-10 lg:px-8">
        {stats.isPending ? (
          <Loading />
        ) : stats.isError ? (
          <ErrorNote error={stats.error} onRetry={refresh} />
        ) : total === 0 ? (
          <Empty title="This database is empty" art={<TimeArt />}>
            Edges show up here once something has been written to ChronoDB.
          </Empty>
        ) : (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-h-[420px]">
              {timeline.isPending ? (
                <div role="status" className="h-full min-h-[420px] rounded-3xl bg-ink">
                  <span className="sr-only">Loading…</span>
                </div>
              ) : timeline.isError ? (
                <ErrorNote error={timeline.error} onRetry={refresh} />
              ) : (
                <FactTimeline data={timeline.data} now={now} />
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1">
              <EdgesTile total={total} timeline={timeline.data} now={now} />
              <RelationsTile names={stats.data.relations.map((r) => r.name).filter(Boolean).sort()} />
              {timeline.data && !timeline.data.more && <RecordedTile timeline={timeline.data} now={now} />}
            </div>
            <div className="grid gap-4 lg:grid-cols-2 xl:col-span-2">
              <ByRelation stats={stats.data} total={total} />
              <Places />
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
