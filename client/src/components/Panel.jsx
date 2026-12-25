// A card with its heading. action is shown on the right of the heading.
export default function Panel({ title, action, className = '', children }) {
  return (
    <section
      className={`tile p-4 sm:p-5 print:p-0 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg leading-7 font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
