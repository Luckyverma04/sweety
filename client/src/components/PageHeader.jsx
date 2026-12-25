// The top of every page, with the name of the page in the browser's tab too. isPending hides a
// subtitle that is not true yet, but keeps its room: on a narrow phone it can take two lines.
export default function PageHeader({ title, tabTitle = title, subtitle, isPending, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-8">
      <title>{`${tabTitle} – Sweety`}</title>
      <div className="min-w-0">
        <h1 className="title wrap-anywhere">{title}</h1>
        <p className={`mt-1.5 min-h-7 text-lg text-ink-soft ${isPending ? 'invisible' : ''}`}>
          {subtitle}
        </p>
      </div>
      {children}
    </div>
  );
}
