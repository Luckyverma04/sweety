// The one thing that differs between the pages before the login. Each stands by the right bank.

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
  return (
    <g transform="translate(1040 756)">
      <circle className="sky-glow" cx="10" cy="-58" r="34" fill="var(--window)" />
      {/* The jetty, from the right bank into the lake. */}
      <path fill="var(--front)" d="M-8-6H150V2H-8ZM0 2h7v24H0zM52 2h7v22H52zM106 2h7v18h-7z" />
      <path fill="var(--front)" d="M7-6h6v-38H7zM-2-72 10-84 22-72ZM-2-48h24v5H-2Z" />
      <path fill="var(--window)" d="M1-72h18v24H1Z" />
      <path fill="none" stroke="var(--front)" strokeWidth="2.5" d="M1-72h18v24H1ZM10-72v24" />
    </g>
  );
}

// A day begins: one young tree on the bank.
function YoungTree() {
  return (
    <g transform="translate(1094 738)">
      <path
        fill="none"
        stroke="var(--front)"
        strokeWidth="5"
        strokeLinecap="round"
        d="M0 0C2-30-2-54 2-84M1-40C-6-48-14-52-20-54M0-56C8-62 14-70 18-76"
      />
      <path
        fill="var(--front)"
        d="M2-80c-14-8-18-26-6-42 16 8 18 30 6 42ZM-18-52c-16 2-28-6-30-20 16-6 30 4 30 20ZM17-74c0-16 12-27 27-26 1 16-11 27-27 26Z"
      />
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
