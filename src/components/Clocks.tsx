import * as Popover from '@radix-ui/react-popover';
import { ChevronDown, X } from 'lucide-react';
import { type FormEvent, type ReactNode, useRef, useState } from 'react';
import type { Clocks as Setting } from '../lib/moment';
import { formatCommit, formatValid, fromInputValue, msToNanos, nanosToMs, toInputValue } from '../lib/time';
import { Button } from './ui';

function Clock(props: {
  label: string;
  unset: string;
  help: ReactNode;
  value: string | null; // formatted
  inputMs: number | null;
  pastOnly?: boolean;
  onChange: (ms: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [initial, setInitial] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  function toggle(next: boolean) {
    if (next) {
      setError('');
      setInitial(toInputValue(props.inputMs ?? Date.now()));
    }
    setOpen(next);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const ms = fromInputValue(input.current?.value ?? '');
    if (ms === null) return setError('Enter a full date and time.');
    if (props.pastOnly && ms > Date.now()) return setError('This clock cannot be set to the future.');
    setError('');
    props.onChange(ms);
    setOpen(false);
  }

  const set = props.value !== null;
  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <Popover.Anchor
        className={`flex h-8 items-center rounded-full ring-inset transition duration-300 ease-soft ${
          set
            ? 'bg-past-soft text-past-ink shadow-[0_6px_16px_-6px_rgb(245_162_84/0.55)] ring-1 ring-past'
            : 'bg-panel ring-1 ring-ink/12 hover:bg-ink/[0.045]'
        }`}
      >
        <Popover.Trigger
          className={`group flex h-full items-center gap-1.5 rounded-full pl-3.5 whitespace-nowrap ${set ? 'pr-1' : 'pr-3'}`}
        >
          <span className={set ? 'opacity-80' : 'text-muted'}>{props.label}</span>
          <span key={props.value} className="animate-row font-medium">
            {props.value ?? props.unset}
          </span>
          {!set && (
            <ChevronDown className="size-3.5 text-faint transition-transform duration-300 ease-soft group-data-[state=open]:rotate-180" />
          )}
        </Popover.Trigger>
        {set && (
          <button
            type="button"
            aria-label={`${props.label}: back to ${props.unset.toLowerCase()}`}
            onClick={() => props.onChange(null)}
            className="mr-1 flex size-6 items-center justify-center rounded-full transition duration-200 hover:bg-past/25 active:scale-90"
          >
            <X className="size-3.5" />
          </button>
        )}
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label={props.label}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            input.current?.focus();
          }}
          className="z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-2xl bg-panel p-4 shadow-float data-[state=closed]:animate-close data-[state=open]:animate-open"
        >
          <form onSubmit={submit}>
            <p className="text-sm text-muted">{props.help}</p>
            <input
              ref={input}
              type="datetime-local"
              step={1}
              aria-label={`${props.label}, in UTC`}
              defaultValue={initial}
              className="mt-3 h-9 w-full rounded-xl border border-line-strong px-3 transition duration-200 focus:border-ink focus:ring-4 focus:ring-ink/6 focus:outline-none"
            />
            {error && (
              <p role="alert" className="mt-2 animate-row text-sm text-bad">
                {error}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <Button type="submit" variant="solid">
                Set
              </Button>
              <Button
                onClick={() => {
                  props.onChange(null);
                  setOpen(false);
                }}
              >
                {props.unset}
              </Button>
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** ChronoDB's two clocks: when a fact was true, and what the database knew. */
export function Clocks({ value, onChange }: { value: Setting; onChange: (next: Setting) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Clock
        label="True on"
        unset="Now"
        help="Shows the facts that were true in the world at this time (valid_at). In UTC."
        value={value.validAt === null ? null : formatValid(String(value.validAt))}
        inputMs={value.validAt === null ? null : value.validAt * 1000}
        onChange={(ms) => onChange({ ...value, validAt: ms === null ? null : Math.floor(ms / 1000) })}
      />
      <Clock
        label="As known on"
        unset="Latest"
        help="Shows the database as it was at this time, before later corrections (as_of). In UTC."
        value={value.asOf === null ? null : formatCommit(value.asOf)}
        inputMs={value.asOf === null ? null : nanosToMs(value.asOf)}
        pastOnly
        onChange={(ms) => onChange({ ...value, asOf: ms === null ? null : msToNanos(ms) })}
      />
    </div>
  );
}
