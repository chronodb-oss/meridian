import type { CSSProperties, ReactNode } from 'react';

// Drawings of what each screen does. They hold no data, and are hidden from screen readers.

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 224 112" aria-hidden className="block w-full" fill="none" strokeLinecap="round">
      {children}
    </svg>
  );
}

const run = (animation: string): CSSProperties => ({ animation, transformBox: 'fill-box', transformOrigin: 'center' });

/** Facts as bars, and a clock that moves over them. */
export function TimeArt() {
  const bars = [
    [40, 104, 22],
    [76, 184, 42],
    [52, 134, 62],
    [120, 184, 82],
  ];
  return (
    <Frame>
      {bars.map(([from, to, y], i) => (
        <g key={y}>
          <path d={`M40 ${y}H184`} stroke="var(--color-line)" />
          <path
            d={`M${from} ${y}H${to}`}
            stroke={i % 2 ? 'var(--color-gone)' : 'var(--color-ink)'}
            strokeWidth="7"
          />
        </g>
      ))}
      <g style={{ animation: 'art-sweep 9s var(--ease-soft) infinite' }}>
        <path d="M53 12V96" stroke="var(--color-past)" strokeWidth="2" />
        <circle cx="53" cy="10" r="4" fill="var(--color-past)" />
      </g>
    </Frame>
  );
}

/** A query, and the points next to it that light up. */
export function SearchArt() {
  const near = [
    [96, 40],
    [134, 46],
    [122, 76],
    [92, 70],
  ];
  const far = [
    [42, 28],
    [58, 84],
    [172, 26],
    [184, 78],
    [150, 96],
    [66, 52],
    [160, 60],
    [28, 62],
  ];
  return (
    <Frame>
      {[0, 1.6].map((delay) => (
        <circle
          key={delay}
          cx="112"
          cy="56"
          r="52"
          stroke="var(--color-ink)"
          vectorEffect="non-scaling-stroke"
          style={run(`art-ring 3.2s ease-out ${delay}s infinite backwards`)}
        />
      ))}
      {far.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4" fill="var(--color-gone)" />
      ))}
      {near.map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r="4.5" style={{ animation: `art-lit 3.2s ease ${i * 0.12}s infinite backwards` }} />
      ))}
      <circle cx="112" cy="56" r="7" fill="var(--color-panel)" stroke="var(--color-ink)" strokeWidth="2.5" />
    </Frame>
  );
}

/** Nodes, and relations that run between them. */
export function GraphArt() {
  const lines = [
    ['M112 56L58 28', '#257de0'],
    ['M112 56L170 34', '#00b894'],
    ['M112 56L78 92', '#6a4ce2'],
    ['M170 34L188 84', '#257de0'],
    ['M78 92L34 74', '#00b894'],
  ];
  const nodes = [
    [58, 28],
    [170, 34],
    [78, 92],
    [188, 84],
    [34, 74],
  ];
  return (
    <Frame>
      {lines.map(([d, color], i) => (
        <g key={d} stroke={color}>
          <path d={d} strokeOpacity="0.25" strokeWidth="2" />
          <path
            d={d}
            strokeWidth="2"
            strokeDasharray="6 18"
            style={{ animation: `art-flow 1.8s linear ${i * -0.4}s infinite` }}
          />
        </g>
      ))}
      {nodes.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="6" fill="var(--color-panel)" stroke="var(--color-ink)" strokeWidth="2" />
      ))}
      <circle cx="112" cy="56" r="9" fill="var(--color-ink)" />
    </Frame>
  );
}

/** One ranking next to another, in which two facts trade places. */
export function CompareArt() {
  const side = (x: number, moves: boolean) =>
    [54, 66, 44, 60].map((width, i) => (
      <rect
        key={`${x}${i}`}
        x={x}
        y={14 + i * 22}
        width={width}
        height="12"
        rx="6"
        fill={i === 1 ? 'var(--color-ink)' : 'var(--color-gone)'}
        style={
          moves && (i === 1 || i === 2)
            ? { animation: `${i === 1 ? 'art-down' : 'art-up'} 6s var(--ease-soft) infinite` }
            : undefined
        }
      />
    ));
  return (
    <Frame>
      {side(34, false)}
      <path d="M112 12V100" stroke="var(--color-line-strong)" strokeDasharray="2 6" />
      {side(126, true)}
    </Frame>
  );
}
