import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { CompareArt } from '../components/Art';
import { Clocks } from '../components/Clocks';
import { EdgeItem } from '../components/EdgeItem';
import { MovingList } from '../components/MovingList';
import { Page } from '../components/Page';
import { QueryFields } from '../components/QueryFields';
import { Button, Empty, ErrorNote, Loading } from '../components/ui';
import { api, type Hit, type Query } from '../lib/api';
import { type Clocks as Setting, toMoment } from '../lib/moment';
import { type Change, compareRanks, emptyQuery, toQuery } from '../lib/query';
import { nowSeconds } from '../lib/time';

function useResults(query: Query | null, clocks: Setting) {
  return useQuery({
    queryKey: ['search', query, clocks],
    queryFn: ({ signal }) => api.search({ ...query!, ...toMoment(clocks) }, signal),
    enabled: query !== null,
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
}

const changeLabel: Record<Change, string> = {
  'only here': 'Only here',
  up: 'Ranks higher',
  down: 'Ranks lower',
  same: '',
};

function Side(props: {
  title: string;
  clocks: Setting;
  onClocks: (next: Setting) => void;
  search: ReturnType<typeof useResults>;
  other: Hit[] | undefined;
  started: boolean;
}) {
  const { search, other } = props;
  const changes = search.data && other ? compareRanks(search.data.results, other) : [];
  return (
    <section aria-label={props.title} className="row-span-2 grid min-w-0 grid-rows-subgrid gap-0 rounded-3xl bg-panel shadow-card">
      <div className="h-full space-y-3 border-b border-line p-5">
        <h2 className="display text-lg">{props.title}</h2>
        <Clocks value={props.clocks} onChange={props.onClocks} />
      </div>
      <div className="p-2">
        {!props.started ? (
          <div className="px-3 py-10 text-center text-faint">
            <div className="mx-auto mb-4 w-48">
              <CompareArt />
            </div>
            Results show up here.
          </div>
        ) : search.isPending ? (
          <Loading />
        ) : search.isError ? (
          <ErrorNote error={search.error} onRetry={() => void search.refetch()} />
        ) : search.data.results.length === 0 ? (
          <Empty title="Nothing matches" />
        ) : (
          <MovingList items={search.data.results}>
            {(hit, i) => (
              <EdgeItem
                edge={hit}
                lead={i + 1}
                trail={
                  changes[i] === 'only here' ? (
                    <span className="inline-block animate-pop rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-white">
                      Only here
                    </span>
                  ) : (
                    changeLabel[changes[i] ?? 'same']
                  )
                }
              />
            )}
          </MovingList>
        )}
      </div>
    </section>
  );
}

const DAY = 86_400;
const aYearAgo = () => (Math.floor(nowSeconds() / DAY) - 365) * DAY;

export function Compare() {
  const [form, setForm] = useState(emptyQuery);
  const [query, setQuery] = useState<Query | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [before, setBefore] = useState<Setting>(() => ({ validAt: aYearAgo(), asOf: null }));
  const [after, setAfter] = useState<Setting>({ validAt: null, asOf: null });
  const left = useResults(query, before);
  const right = useResults(query, after);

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
    <Page title="Compare" about="One search at two points in time, side by side.">
      <div className="grid gap-6 px-6 pb-10 lg:px-8 xl:grid-cols-[300px_minmax(0,1fr)]">
        <form onSubmit={submit} className="space-y-5 self-start rounded-3xl bg-sunken p-5">
          <QueryFields form={form} onChange={setForm} />
          {error !== null && <ErrorNote error={error} />}
          <Button type="submit" variant="solid" className="w-full">
            Compare
          </Button>
        </form>
        <div className="grid grid-rows-[auto_1fr] items-start gap-x-4 gap-y-4 self-start max-md:grid-rows-none md:grid-cols-2">
          <Side
            title="Before"
            clocks={before}
            onClocks={setBefore}
            search={left}
            other={right.data?.results}
            started={query !== null}
          />
          <Side
            title="After"
            clocks={after}
            onClocks={setAfter}
            search={right}
            other={left.data?.results}
            started={query !== null}
          />
        </div>
      </div>
    </Page>
  );
}
