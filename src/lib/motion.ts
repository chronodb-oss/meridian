import type { Transition } from 'motion/react';
import type { CSSProperties } from 'react';

// CSS brings things in (see the --animate values in index.css). Motion does what CSS cannot: things
// that move from one place to another, and things that leave.

/** For what slides to a new place, such as the marker behind the active choice. */
export const slide: Transition = { type: 'spring', duration: 0.45, bounce: 0.14 };

/** For what opens and closes. */
export const settle: Transition = { duration: 0.4, ease: [0.22, 1, 0.36, 1] };

/** Where an item stands in a group that arrives one after the other. Use with `in-order`. */
export const order = (i: number) => ({ '--order': i }) as CSSProperties;

/** For the graph drawing. Everything else follows the setting through CSS and MotionConfig. */
export const prefersLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
