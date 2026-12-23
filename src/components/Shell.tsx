import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, Gauge, Rows3, Search, Waypoints } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { api } from '../lib/api';
import { useView } from '../lib/moment';
import { slide } from '../lib/motion';
import { formatDuration } from '../lib/time';
import { Inspector } from './Inspector';
import { Loading } from './ui';

const screens = [
  { path: '/', label: 'Overview', icon: Gauge },
  { path: '/edges', label: 'Edges', icon: Rows3 },
  { path: '/search', label: 'Search', icon: Search },
  { path: '/graph', label: 'Graph', icon: Waypoints },
  { path: '/compare', label: 'Compare', icon: ArrowLeftRight },
];

function Connection() {
  const { data, isError, isPending } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => api.health(signal),
    refetchInterval: 15_000,
    retry: false,
  });
  const state = isPending ? 'Connecting…' : isError ? 'ChronoDB not reachable' : 'Connected to ChronoDB';
  return (
    <div className="flex items-start gap-2.5 px-3 text-sm max-lg:hidden" role="status">
      <span
        className={`relative mt-[5px] size-2 shrink-0 rounded-full transition-colors duration-300 ${isError ? 'bg-bad' : isPending ? 'bg-gone' : 'bg-[#0aac23]'}`}
      >
        {data && !isError && <span className="absolute inset-0 animate-breathe rounded-full bg-[#0aac23]" />}
      </span>
      <div>
        <p className="font-medium">{state}</p>
        {data && !isError && (
          <p className="text-faint">
            Version {data.version}, up {formatDuration(data.uptime_seconds)}
          </p>
        )}
      </div>
    </div>
  );
}

export function Shell() {
  const { edge, linkTo } = useView();
  return (
    <div className="flex h-dvh gap-1 p-2 max-lg:flex-col lg:p-3">
      <nav aria-label="Screens" className="flex shrink-0 lg:w-52 lg:flex-col lg:py-3">
        <div className="flex items-center gap-2.5 px-3 max-lg:hidden">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-7" />
          <span className="display text-lg">Meridian</span>
        </div>
        <ul className="flex gap-0.5 max-lg:w-full max-lg:overflow-x-auto max-lg:p-1 lg:mt-7 lg:flex-1 lg:flex-col lg:pr-2">
          {screens.map(({ path, label, icon: Icon }) => (
            <li key={path}>
              <NavLink
                to={linkTo(path)}
                end={path === '/'}
                className={({ isActive }) =>
                  `group relative flex h-9 items-center gap-2.5 rounded-xl px-2.5 font-medium transition-colors duration-200 sm:px-3 ${
                    isActive ? '' : 'text-muted hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span layoutId="screen" transition={slide} className="absolute inset-0 rounded-xl bg-ink/[0.055]" />
                    )}
                    <Icon
                      className="relative size-4 shrink-0 transition-transform duration-300 ease-spring group-hover:scale-115 max-sm:hidden"
                      strokeWidth={1.75}
                    />
                    <span className="relative">{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        <Connection />
      </nav>
      <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-3xl bg-panel shadow-card">
        <main className="min-w-0 flex-1 overflow-y-auto">
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </main>
        <AnimatePresence initial={false}>{edge !== null && <Inspector key="panel" id={edge} />}</AnimatePresence>
      </div>
    </div>
  );
}
