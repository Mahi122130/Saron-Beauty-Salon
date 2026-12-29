import type { ReactNode } from "react";

const PETAL = "M0 0C-30 -16 -40 -58 -18 -78Q-8 -86 0 -74Q8 -86 18 -78C40 -58 30 -16 0 0Z";
const turns = (count: number, offset = 0) => Array.from({ length: count }, (_, i) => offset + (i * 360) / count);

function Blossom({ x, y, size, turn = 0 }: { x: number; y: number; size: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <g className="bloom">
        {turns(5).map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <path d={PETAL} fill="#f0bcc6" stroke="#fff7f6" strokeWidth="1.5" />
            <path d="M0 -22V-58M-5 -24Q-13 -42 -13 -56M5 -24Q13 -42 13 -56" fill="none" stroke="#cf7f95" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
          </g>
        ))}
        {turns(5, 36).map((a) => (
          <path key={a} d={PETAL} transform={`rotate(${a}) scale(0.560)`} fill="#f8dfdf" stroke="#e9a5b4" strokeWidth="1.5" />
        ))}
        {turns(9).map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <path d="M0 0V-19" stroke="#cf7f95" strokeWidth="1.2" />
            <circle cy="-20" r="2.4" fill="#a34d66" />
          </g>
        ))}
        <circle r="6" fill="#cf7f95" />
      </g>
    </g>
  );
}

const Leaf = ({ x, y, turn, size = 1 }: { x: number; y: number; turn: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
    <path d="M0 0C-20 -18 -18 -50 0 -72C18 -50 20 -18 0 0Z" fill="#e9b3bf" />
    <path d="M0 0V-60" stroke="#fff7f6" strokeWidth="1.5" />
  </g>
);

/** A branch in bloom for the edge of a section. Decoration only; the section must clip what sticks out. */
export function FlowerBranch({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 260 420" aria-hidden="true" className={`pointer-events-none absolute ${className}`}>
      <path d="M20 415C70 330 60 250 105 185S170 80 215 30M88 215C130 235 160 260 185 300" fill="none" stroke="#cf7f95" strokeWidth="3" strokeLinecap="round" />
      <Leaf x={45} y={355} turn={62} />
      <Leaf x={66} y={290} turn={-58} size={0.9} />
      <Leaf x={165} y={100} turn={74} size={0.9} />
      <Leaf x={150} y={122} turn={-50} size={0.8} />
      <Leaf x={213} y={34} turn={38} size={0.45} />
      <Blossom x={100} y={190} size={1} turn={-12} />
      <Blossom x={188} y={300} size={0.68} turn={20} />
      <Blossom x={196} y={62} size={0.5} turn={8} />
    </svg>
  );
}

/** An icon in the middle of a flower. */
export function FlowerBadge({ children }: { children: ReactNode }) {
  return (
    <span className="relative grid size-20 place-items-center text-plum">
      <svg viewBox="-84 -84 168 168" aria-hidden="true" className="flower-badge absolute inset-0 size-full">
        {turns(5).map((a) => (
          <path key={a} d={PETAL} transform={`rotate(${a})`} fill="#f0bcc6" />
        ))}
        <circle r="37" fill="#fff7f6" />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}
