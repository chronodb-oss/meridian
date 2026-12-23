import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import { order, slide } from '../lib/motion';

/** A ranking. When it changes, items slide to their new places, and others come and go. */
export function MovingList<T extends { id: string }>(props: { items: T[]; children: (item: T, i: number) => ReactNode }) {
  return (
    <ol className="relative">
      <AnimatePresence initial={false} mode="popLayout">
        {props.items.map((item, i) => (
          <motion.li
            key={item.id}
            layout="position"
            transition={slide}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
          >
            <div className="in-order animate-row" style={order(i)}>
              {props.children(item, i)}
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}
