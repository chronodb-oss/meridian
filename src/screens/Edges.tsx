import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Lifespan } from '../components/Lifespan';
import { Page } from '../components/Page';
import { Button, Empty, ErrorNote, Input, Loading, Relation, Segmented, TagList } from '../components/ui';
import { api, type Edge } from '../lib/api';
import { toListMoment, useView } from '../lib/moment';
import { order } from '../lib/motion';
import { decodePayload } from '../lib/payload';
import { spanOf } from '../lib/span';
import { formatMonth, nowSeconds } from '../lib/time';

const PAGE = 50;

function Table({ edges }: { edges: Edge[] }) {
  const { clocks, edge: selected, openEdge } = useView();
  const now = nowSeconds();
  const at = clocks.validAt ?? now;
  const span = spanOf(edges, at, now);
  // The last columns to go are the fact and when it was true.
  const nodes = 'hidden @4xl:table-cell';
  const tags = 'hidden @5xl:table-cell';
  const cell = 'px-3 py-2.5 first:pl-6 last:pr-6 lg:first:pl-8 lg:last:pr-8';
  return (
    <div className="@container overflow-x-auto">
      <table className="w-full min-w-[640px] table-fixed text-left">
        <thead className="text-sm text-muted">
          <tr className="border-b border-line">
            <th className={`${cell} w-20 font-normal`}>ID</th>
            <th className={`${cell} font-normal`}>Fact</th>
            <th className={`${cell} w-36 font-normal`}>Relation</th>
            <th className={`${cell} ${nodes} w-32 font-normal`}>Nodes</th>
            <th className={`${cell} ${tags} w-40 font-normal`}>Tags</th>
            <th className={`${cell} w-60 font-normal`}>
              <span className="flex justify-between">
                <span>{formatMonth(span.from)}</span>
                <span>True</span>
                <span>{formatMonth(span.to)}</span>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {edges.map((e, i) => {
            const payload = decodePayload(e.payload);
            return (
              <tr
                key={e.id}
                style={order(i)}
                onClick={() => openEdge(e.id)}
                className={`in-order animate-row cursor-pointer border-b border-line transition-colors duration-200 ${
                  selected === e.id ? 'bg-ink/[0.055]' : 'hover:bg-ink/[0.025]'
                }`}
              >
                <td className={cell}>
                  <button
                    type="button"
                    aria-label={`Open edge ${e.id}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      openEdge(e.id);
                    }}
                    className="rounded tabular-nums text-muted"
                  >
                    {e.id}
                  </button>
                </td>
                <td className={`${cell} truncate`}>
                  {payload.kind === 'empty' ? <span className="text-faint">No payload</span> : payload.summary}
                </td>
                <td className={cell}>
                  <Relation name={e.relation} />
                </td>
                <td className={`${cell} ${nodes} truncate tabular-nums`}>
                  {e.from_node === e.id && e.to_node === e.id ? (
                    <span className="text-faint">None</span>
                  ) : (
                    `${e.from_node} → ${e.to_node}`
                  )}
                </td>
                <td className={`${cell} ${tags}`}>
                  <TagList tags={e.tags} />
                </td>
                <td className={cell}>
                  <Lifespan from={e.valid_from} to={e.valid_to} at={at} past={clocks.validAt !== null} span={span} joined />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function OpenById() {
  const { openEdge } = useView();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = String(new FormData(e.currentTarget).get('id')).trim();
    if (id) openEdge(id);
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        name="id"
        inputMode="numeric"
        pattern="[1-9][0-9]*"
        title="A whole number above 0"
        aria-label="Edge ID"
        placeholder="Edge ID"
        className="h-8! w-28 rounded-full!"
      />
      <Button type="submit">Open</Button>
    </form>
  );
}

export function Edges() {
  const { clocks } = useView();
  const [anyDate, setAnyDate] = useState(false);
  const [page, setPage] = useState(0);

  // Another date or state is another list, so start it from the top.
  const list = `${clocks.validAt}/${clocks.asOf}/${anyDate}`;
  const [shownList, setShownList] = useState(list);
  if (shownList !== list) {
    setShownList(list);
    setPage(0);
  }

  const edges = useQuery({
    queryKey: ['edges', clocks, anyDate, page],
    queryFn: ({ signal }) => api.edges({ limit: PAGE, offset: page * PAGE, ...toListMoment(clocks, anyDate) }, signal),
    placeholderData: keepPreviousData,
  });

  return (
    <Page title="Edges" about="Every fact is an edge. The bar shows when it was true." clocks>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-4 lg:px-8">
        <Segmented
          label="Which edges to list"
          value={anyDate ? 'all' : 'valid'}
          options={[
            { value: 'valid', label: clocks.validAt === null ? 'True now' : 'True on that date' },
            { value: 'all', label: 'Any date' },
          ]}
          onChange={(value) => setAnyDate(value === 'all')}
        />
        <OpenById />
      </div>
      {edges.isPending ? (
        <Loading />
      ) : edges.isError ? (
        <div className="px-6 lg:px-8">
          <ErrorNote error={edges.error} onRetry={() => void edges.refetch()} />
        </div>
      ) : edges.data.edges.length === 0 ? (
        <Empty title={page > 0 ? 'No more edges' : 'No edges here'}>
          {page > 0
            ? 'Go back a page.'
            : anyDate
              ? 'The database held nothing at the time that is set.'
              : 'No fact was true at this time. Choose “Any date” to list the others.'}
        </Empty>
      ) : (
        <div className={`transition-opacity duration-300 ${edges.isPlaceholderData ? 'opacity-50' : ''}`}>
          <Table edges={edges.data.edges} />
        </div>
      )}
      {(page > 0 || edges.data?.more) && (
        <div className="flex items-center justify-between px-6 py-4 lg:px-8">
          <span className="text-muted">
            {edges.data && edges.data.edges.length > 0 &&
              `${(page * PAGE + 1).toLocaleString()} to ${(page * PAGE + edges.data.edges.length).toLocaleString()}`}
          </span>
          <div className="flex gap-2">
            <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button disabled={!edges.data?.more || edges.isPlaceholderData} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </Page>
  );
}
