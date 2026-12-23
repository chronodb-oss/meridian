import { ArrowRight, RotateCcw } from 'lucide-react';
import { type KeyboardEvent, type PointerEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Timeline } from '../lib/api';
import { useView } from '../lib/moment';
import { formatDay } from '../lib/time';
import { axisDates, buildTimeline } from '../lib/timeline';
import { Digits } from './ui';

const DAY = 86_400;
const HEIGHT = 100; // of the drawing, in its own units

/**
 * How many facts were true, over time. Pointing at a date shows the count for it, and choosing one
 * keeps it. The arrow keys move it too.
 */
export function FactTimeline({ data, now }: { data: Timeline; now: number }) {
  const { linkTo } = useView();
  const timeline = useMemo(() => buildTimeline(data.spans, now), [data, now]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const { from, to, most, points } = timeline;

  const picked = pointed ?? chosen;
  const t = picked ?? now;
  const { valid } = timeline.countsAt(t);
  const x = (time: number) => ((time - from) / (to - from)) * 100;
  const y = (count: number) => HEIGHT - (count / most) * (HEIGHT - 6);
  const past = picked !== null && t < now;
  const mark = past ? 'var(--color-past)' : '#fff';

  // Steps and not slopes: a fact is true from one moment to another, with nothing in between.
  const line = points.map(([time, count], i) => `${i ? `H${x(time) * 10}V` : `M${x(time) * 10} `}${y(count)}`).join('');

  const timeAt = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    return Math.floor((from + part * (to - from)) / DAY) * DAY;
  };

  function onKey(e: KeyboardEvent) {
    const step = Math.max(1, Math.round((to - from) / DAY / 100)) * DAY * (e.shiftKey ? 10 : 1);
    const base = Math.floor(t / DAY) * DAY;
    const next = { ArrowLeft: base - step, ArrowRight: base + step, Home: Math.ceil(from / DAY) * DAY, End: to }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setChosen(Math.min(to, Math.max(from, next)));
  }

  const when = picked === null ? 'right now' : `on ${formatDay(t)}`;
  return (
    <section className="relative flex h-full flex-col overflow-hidden rounded-3xl bg-ink text-white shadow-lift">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(rgb(255_255_255/0.35)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(to_bottom,#000,transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 size-96 -translate-x-1/2 rounded-full blur-3xl transition-[background-color,opacity] duration-500"
        style={{ left: `${x(t)}%`, backgroundColor: mark, opacity: past ? 0.28 : 0.1 }}
      />
      <div className="relative flex flex-wrap items-start justify-between gap-4 p-6 pb-0 lg:p-8 lg:pb-0">
        <div>
          <h2 className="text-white/60">
            Facts true <span className={`transition-colors duration-300 ${past ? 'text-past' : 'text-white'}`}>{when}</span>
          </h2>
          <p className="display mt-3 text-[72px] leading-none tabular-nums sm:text-[104px]">
            {pointed === null ? <Digits value={valid.toLocaleString()} /> : valid.toLocaleString()}
          </p>
          <p className="mt-3 text-white/60">
            of {data.spans.length.toLocaleString()} {data.more ? 'facts read so far. This database holds more.' : 'recorded'}
          </p>
        </div>
        <div className="flex gap-2">
          {chosen !== null && (
            <button
              type="button"
              onClick={() => setChosen(null)}
              className="inline-flex h-8 animate-pop items-center gap-1.5 rounded-full px-3.5 font-medium ring-1 ring-white/20 transition duration-200 ring-inset hover:bg-white/10 active:scale-[0.97]"
            >
              <RotateCcw className="size-3.5" />
              Now
            </button>
          )}
          <Link
            to={linkTo('/edges', chosen === null ? {} : { valid: String(Math.floor(chosen)) })}
            className="group inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3.5 font-medium text-ink transition duration-200 hover:bg-white/85 active:scale-[0.97]"
          >
            See these facts
            <ArrowRight className="size-3.5 transition-transform duration-300 ease-soft group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Date"
        aria-valuemin={Math.floor(from)}
        aria-valuemax={Math.floor(to)}
        aria-valuenow={Math.floor(t)}
        aria-valuetext={`${valid.toLocaleString()} facts true ${when}`}
        onKeyDown={onKey}
        onPointerMove={(e) => setPointed(timeAt(e))}
        onPointerLeave={() => setPointed(null)}
        onPointerCancel={() => setPointed(null)}
        onPointerUp={(e) => setChosen(timeAt(e))}
        className="relative mt-4 min-h-44 flex-1 cursor-crosshair touch-pan-y outline-offset-[-4px] focus-visible:outline-white/60"
      >
        <svg
          aria-hidden
          viewBox={`0 0 1000 ${HEIGHT}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full animate-reveal"
        >
          <defs>
            <linearGradient id="facts" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
            </linearGradient>
            <clipPath id="until">
              <rect width={x(now) * 10} height={HEIGHT} />
            </clipPath>
            <clipPath id="after">
              <rect x={x(now) * 10} width={1000} height={HEIGHT} />
            </clipPath>
          </defs>
          <g clipPath="url(#until)">
            <path d={`${line}V${HEIGHT}H0Z`} fill="url(#facts)" />
            <path d={line} fill="none" stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </g>
          <path
            d={line}
            clipPath="url(#after)"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeDasharray="3 5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 ${pointed === null ? 'transition-[left] duration-600 ease-soft' : ''}`}
          style={{ left: `${x(t)}%` }}
        >
          <span className="absolute inset-y-0 -left-px w-0.5 opacity-70" style={{ backgroundColor: mark }} />
          <span
            className={`absolute -left-1.5 size-3 -translate-y-1/2 rounded-full ring-4 ring-ink ${pointed === null ? 'transition-[top] duration-600 ease-soft' : ''}`}
            style={{ top: `${y(valid)}%`, backgroundColor: mark }}
          >
            {picked === null && <span className="absolute inset-0 animate-breathe rounded-full bg-white" />}
          </span>
        </div>
      </div>
      <div aria-hidden className="relative h-9 border-t border-white/10 text-xs text-white/50">
        {axisDates(from, to).map((date) => (
          <span
            key={date.t}
            className={`absolute top-2.5 -translate-x-1/2 ${x(date.t) < 4 || x(date.t) > 96 ? 'hidden' : ''}`}
            style={{ left: `${x(date.t)}%` }}
          >
            {date.label}
          </span>
        ))}
      </div>
    </section>
  );
}
