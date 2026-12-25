// A card with its heading. action is shown on the right of the heading.
export default function Panel({ title, action, className = '', children }) {
  return (
    <section
      className={`rounded-card border border-line bg-surface p-5 shadow-card sm:p-6 print:border-0 print:p-0 print:shadow-none ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[1.375rem] leading-7 font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
