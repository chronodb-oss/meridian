import type { ReactNode } from 'react';
import { useView } from '../lib/moment';
import { order } from '../lib/motion';
import { Clocks } from './Clocks';

export function Page(props: { title: string; about: string; clocks?: boolean; actions?: ReactNode; children: ReactNode }) {
  const { clocks, setClocks } = useView();
  return (
    <div className="flex min-h-full flex-col">
      <header className="scroll-line z-20 flex flex-wrap items-start justify-between gap-x-8 gap-y-4 bg-panel/85 px-6 pt-7 pb-5 backdrop-blur-md lg:sticky lg:top-0 lg:px-8">
        <div className="min-w-0">
          <h1 className="display animate-rise text-[34px] leading-10">{props.title}</h1>
          <p className="in-order mt-1 max-w-xl animate-rise text-muted" style={order(2)}>
            {props.about}
          </p>
        </div>
        <div className="in-order flex animate-rise flex-wrap items-center gap-2 lg:pt-1" style={order(3)}>
          {props.actions}
          {props.clocks && <Clocks value={clocks} onChange={setClocks} />}
        </div>
      </header>
      <div className="in-order animate-rise pt-1" style={order(4)}>
        {props.children}
      </div>
    </div>
  );
}
