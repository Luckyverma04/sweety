// The looks of a button, after the Button of shadcn/ui (MIT). A function and not a component,
// because links and menu buttons use the same looks.
const BASE =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl font-semibold ' +
  'whitespace-nowrap transition duration-150 active:scale-[0.98] ' +
  'disabled:cursor-default disabled:opacity-60';

const LOOKS = {
  primary: 'bg-accent text-on-accent hover:bg-accent-strong',
  soft: 'bg-accent-soft text-accent hover:bg-accent hover:text-on-accent',
  outline: 'border border-line-strong text-ink hover:bg-quiet',
  ghost: 'text-ink-soft hover:bg-quiet hover:text-ink',
  danger: 'bg-danger text-on-danger hover:opacity-90',
};

// size is the width or the space on both sides, and can hold more classes.
export function buttonClass(look, size = 'px-4') {
  return `${BASE} ${LOOKS[look]} ${size}`;
}
