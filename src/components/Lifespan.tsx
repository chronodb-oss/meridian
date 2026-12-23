import type { Span } from '../lib/span';
import { formatValid, OPEN } from '../lib/time';

const glide = 'transition-[left,width,color] duration-600 ease-soft';

/**
 * When a fact was true, as a bar. A bar that fades out has no end. The line is the clock: it glides
 * when the clock is set. With `joined` it is as tall as a table row, so the rows share one line.
 */
export function Lifespan(props: { from: string; to: string; at: number; past: boolean; span: Span; joined?: boolean }) {
  const { span, at } = props;
  const place = (t: number) => Math.min(100, Math.max(0, ((t - span.from) / (span.to - span.from)) * 100));
  const open = props.to === OPEN;
  const left = place(Number(props.from));
  const right = open ? 100 : place(Number(props.to));
  const holds = Number(props.from) <= at && (open || at < Number(props.to));
  const color = holds ? 'var(--color-ink)' : 'var(--color-gone)';
  const label = `${formatValid(props.from)} to ${open ? 'no end' : formatValid(props.to)}`;
  return (
    <div role="img" aria-label={label} title={label} className="relative h-4 w-full">
      <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
      <div
        className={`in-order absolute top-1/2 h-1.5 min-w-1 -translate-y-1/2 animate-grow rounded-full ${glide}`}
        style={{
          left: `${left}%`,
          width: `${right - left}%`,
          color,
          // currentColor, because a gradient cannot glide from one color to another but `color` can.
          background: open ? 'linear-gradient(to right, currentColor calc(100% - 24px), transparent)' : 'currentColor',
        }}
      />
      <div
        className={`absolute ${props.joined ? '-inset-y-[13px]' : 'inset-y-0'} ${props.past ? 'w-0.5 bg-past' : 'w-px bg-line-strong'} ${glide}`}
        style={{ left: `${place(at)}%` }}
      />
    </div>
  );
}
