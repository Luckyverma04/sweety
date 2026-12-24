// A white area with its heading. action is shown on the right of the heading.
export default function Panel({ title, action, className = '', children }) {
  return (
    <section
      className={`rounded-2xl border border-line bg-surface p-5 sm:p-6 print:border-0 print:p-0 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
