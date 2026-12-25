// A panel of the console: a heading and what belongs to it.
export default function Box({ title, className = '', children }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// Rows of a name and what goes with it, with hairlines between.
export function Facts({ items }) {
  return (
    <dl className="divide-y divide-line">
      {items.map(([name, value, key = name]) => (
        <div key={key} className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 py-1.5">
          <dt>{name}</dt>
          <dd className="text-ink-soft tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
