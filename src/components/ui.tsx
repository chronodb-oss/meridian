import { CircleAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, useId } from 'react';
import { RequestError } from '../lib/api';
import { type ButtonVariant, buttonClass } from '../lib/look';
import { order, slide } from '../lib/motion';
import { useRelationColor } from '../lib/relations';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant };

export function Button({ variant = 'outline', className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}

export function IconButton({ label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition duration-200 ease-soft hover:bg-ink/[0.055] hover:text-ink active:scale-90 ${className}`}
      {...props}
    />
  );
}

const inputLook =
  'w-full rounded-xl border border-line-strong bg-panel px-3 transition duration-200 placeholder:text-faint hover:border-ink/30 focus:border-ink focus:ring-4 focus:ring-ink/6 focus:outline-none';

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`h-9 ${inputLook} ${className}`} {...props} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`resize-y py-2 font-mono text-xs ${inputLook}`} {...props} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-faint">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string | number>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={props.label} className="inline-flex rounded-full bg-ink/[0.055] p-0.5">
      {props.options.map((option) => {
        const active = option.value === props.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => props.onChange(option.value)}
            className={`relative h-7 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors duration-200 ${
              active ? '' : 'text-muted hover:text-ink'
            }`}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={slide}
                className="absolute inset-0 rounded-full bg-panel shadow-[0_0_0_1px_rgb(10_10_10/0.04),0_1px_3px_rgb(10_10_10/0.14)]"
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Relation({ name }: { name: string }) {
  const color = useRelationColor()(name);
  if (name === '') return <span className="text-faint">No relation</span>;
  return (
    <span className="inline-flex max-w-full items-center gap-1.5">
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="truncate">{name}</span>
    </span>
  );
}

export function TagList({ tags }: { tags: { key: string; value: string }[] }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span key={`${tag.key}:${tag.value}`} className="rounded-md bg-ink/[0.055] px-1.5 py-px text-xs">
          <span className="text-muted">{tag.key}:</span>
          {tag.value}
        </span>
      ))}
    </span>
  );
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof RequestError || error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className="flex animate-row items-start gap-2.5 rounded-2xl bg-bad-soft px-4 py-3 text-bad">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <p className="min-w-0 flex-1 break-words">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="shrink-0 font-medium underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, art, children }: { title: string; art?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      {art && <div className="mb-6 w-56 animate-pop">{art}</div>}
      <p className="display animate-rise text-xl leading-7">{title}</p>
      {children && (
        <p className="in-order mt-2 max-w-md animate-rise text-muted" style={order(2)}>
          {children}
        </p>
      )}
    </div>
  );
}

/** The digits roll in. When a number changes, only the digits that differ do. */
export function Digits({ value }: { value: string }) {
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex">
        {[...value].map((digit, i) => (
          <span key={`${value.length - i}${digit}`} className="in-order inline-block animate-digit" style={order(i * 2)}>
            {digit}
          </span>
        ))}
      </span>
    </>
  );
}

const WIDTHS = ['62%', '48%', '71%', '55%', '66%', '43%'];

/** Kept invisible for a moment, so that fast answers do not flash. */
export function Loading() {
  return (
    <div role="status" className="space-y-6 px-6 py-6 opacity-0 [animation:fade-in_300ms_150ms_forwards] lg:px-8">
      <span className="sr-only">Loading…</span>
      {WIDTHS.map((width) => (
        <div key={width} aria-hidden className="space-y-2.5">
          <div className="skeleton h-3" style={{ width }} />
          <div className="skeleton h-2.5 w-1/4" />
        </div>
      ))}
    </div>
  );
}
