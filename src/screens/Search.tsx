import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { SearchArt } from '../components/Art';
import { EdgeItem } from '../components/EdgeItem';
import { MovingList } from '../components/MovingList';
import { Page } from '../components/Page';
import { QueryFields } from '../components/QueryFields';
import { Button, Empty, ErrorNote, Loading } from '../components/ui';
import { api, type Query } from '../lib/api';
import { toMoment, useView } from '../lib/moment';
import { order } from '../lib/motion';
import { emptyQuery, toQuery } from '../lib/query';

function Results({ query }: { query: Query }) {
  const { clocks } = useView();
  const search = useQuery({
    queryKey: ['search', query, clocks],
    queryFn: ({ signal }) => api.search({ ...query, ...toMoment(clocks) }, signal),
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
  if (search.isPending) return <Loading />;
  if (search.isError) return <ErrorNote error={search.error} onRetry={() => void search.refetch()} />;
  const { results, expanded, expanded_truncated: cut, took_ms: took } = search.data;
  if (results.length === 0) {
    return <Empty title="Nothing matches">No edge with these tags was true and known at the times that are set.</Empty>;
  }
  return (
    <>
      <div className="flex justify-between px-3 pb-2 text-sm text-muted">
        <span title="Measured by Meridian, including the call to ChronoDB">
          {results.length} {results.length === 1 ? 'result' : 'results'} in {took.toFixed(1)} ms
        </span>
        <span>Distance</span>
      </div>
      <div className={`transition-opacity duration-300 ${search.isPlaceholderData ? 'opacity-50' : ''}`}>
        <MovingList items={results}>
          {(hit, i) => <EdgeItem edge={hit} lead={i + 1} trail={hit.distance.toFixed(4)} />}
        </MovingList>
      </div>
      {query.expand_depth > 0 && (
        <section className="mt-8 border-t border-line pt-6">
          <h2 className="display px-3 text-lg">Reached through the graph</h2>
          <p className="mt-0.5 px-3 pb-3 text-muted">
            {expanded.length === 0
              ? 'The results have no nodes to walk from.'
              : `${expanded.length.toLocaleString()} edges${cut ? ', and more that were left out' : ''}. The number is the hop.`}
          </p>
          <ol>
            {expanded.map(({ edge, hop }, i) => (
              <li key={edge.id} className="in-order animate-row" style={order(i)}>
                <EdgeItem edge={edge} lead={hop} />
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function SearchForm({ like }: { like: string | null }) {
  const [form, setForm] = useState({ ...emptyQuery, edge: like ?? '' });
  const [query, setQuery] = useState<Query | null>(() => {
    try {
      return like === null ? null : toQuery({ ...emptyQuery, edge: like });
    } catch {
      return null;
    }
  });
  const [error, setError] = useState<unknown>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      setQuery(toQuery(form));
      setError(null);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="grid gap-8 px-6 pb-10 lg:grid-cols-[300px_minmax(0,1fr)] lg:px-8">
      <form onSubmit={submit} className="space-y-5 self-start rounded-3xl bg-sunken p-5">
        <QueryFields form={form} onChange={setForm} hops />
        {error !== null && <ErrorNote error={error} />}
        <Button type="submit" variant="solid" className="w-full">
          Search
        </Button>
      </form>
      <div className="min-w-0">
        {query ? (
          <Results query={query} />
        ) : (
          <Empty title="Search by meaning, at any point in time" art={<SearchArt />}>
            Start from an edge you know or paste a query vector. Only facts that were true and known at the two times
            above are considered.
          </Empty>
        )}
      </div>
    </div>
  );
}

export function SearchScreen() {
  const { params } = useView();
  const like = params.get('like');
  return (
    <Page title="Search" about="Nearest facts by vector, filtered by time and tags while searching." clocks>
      <SearchForm key={like} like={like} />
    </Page>
  );
}
