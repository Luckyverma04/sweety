import { useId } from 'react';

// The one thing that differs between the pages before the login. Each stands by the right bank.

// The leaves of the young tree, as [x, y, turn in degrees].
const LEAVES = [
  [1, -104, 0],
  [-10, -88, -55],
  [12, -92, 40],
  [-15, -100, -15],
  [24, -87, 20],
  [27, -74, 75],
  [13, -66, 110],
  [-27, -69, -25],
  [-29, -57, -85],
  [-13, -49, -115],
  [10, -80, 30],
];

// Its windows light up at dusk.
function Cabin() {
  return (
    <g transform="translate(1086 740) scale(0.86)">
      <path fill="var(--front)" d="M0 0V-34L34-58 68-34V0ZM50-58h9v16l-9-7z" />
      <path fill="var(--window)" d="M14-26h14v14H14zM40-26h14v26H40z" />
    </g>
  );
}

// The code is on its way: the flag is up.
function Mailbox() {
  return (
    <g transform="translate(1032 742)">
      <path fill="var(--front)" d="M30-10h7V80h-7zM4-52Q4-68 20-68H56Q72-68 72-52V-12H4Z" />
      <path
        fill="none"
        stroke="var(--rim)"
        strokeWidth="2.5"
        d="M4-14V-52Q4-68 20-68T36-52V-14M50-46v-34h16v10H50"
      />
    </g>
  );
}

// A light to find the way back: a lantern on a short jetty, lit at dusk and at night.
function Lantern() {
  // The page holds this drawing 3 times, so its gradient needs its own name each time.
  const glowId = useId();

  return (
    <g transform="translate(1040 756)">
      <radialGradient id={glowId}>
        <stop offset="0.15" stopColor="var(--window)" />
        <stop offset="1" stopColor="var(--window)" stopOpacity="0" />
      </radialGradient>
      <circle className="sky-glow" cx="10" cy="-60" r="56" fill={`url(#${glowId})`} />
      {/* The jetty, from the right bank into the lake. */}
      <path fill="var(--front)" d="M-8-6H150V2H-8ZM0 2h7v24H0zM52 2h7v22H52zM106 2h7v18h-7z" />
      <path fill="var(--front)" d="M7-6h6v-38H7zM-2-72 10-84 22-72ZM-2-48h24v5H-2Z" />
      <path fill="var(--window)" d="M1-72h18v24H1Z" />
      <path fill="none" stroke="var(--front)" strokeWidth="2.5" d="M1-72h18v24H1ZM10-72v24" />
    </g>
  );
}

// A day begins: one young tree on the bank, slim, with a few small leaves.
function YoungTree() {
  return (
    <g transform="translate(1110 740)">
      <path
        fill="none"
        stroke="var(--front)"
        strokeLinecap="round"
        strokeWidth="4"
        d="M0 0C3-30-3-62 1-96M0-36C-8-46-16-50-24-60M1-52C10-60 18-66 22-78M0-68C-6-76-11-82-13-92"
      />
      <g fill="var(--front)">
        {LEAVES.map(([x, y, turn]) => (
          <ellipse
            key={`${x} ${y}`}
            cx={x}
            cy={y}
            rx="5"
            ry="10"
            transform={`rotate(${turn} ${x} ${y})`}
          />
        ))}
      </g>
    </g>
  );
}

const PROPS = { cabin: Cabin, mailbox: Mailbox, lantern: Lantern, tree: YoungTree };

export default function Prop({ name }) {
  const Shape = PROPS[name];
  if (!Shape) return null;
  return (
    <g className="sky-prop" data-prop={name}>
      <Shape />
    </g>
  );
}
