// The few numbers a page starts with, in one divided strip. items is a list of [number, words].
export default function Strip({ items }) {
  return (
    <ul
      className={
        'mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line ' +
        'bg-line *:last:odd:col-span-2 md:auto-cols-fr md:grid-flow-col ' +
        'md:grid-cols-none md:*:last:odd:col-span-1'
      }
    >
      {items.map(([number, words]) => (
        <li key={words} className="bg-surface px-5 py-4">
          <span className="block text-[2rem] leading-10 font-semibold tabular-nums">{number}</span>
          <span className="text-ink-soft">{words}</span>
        </li>
      ))}
    </ul>
  );
}
