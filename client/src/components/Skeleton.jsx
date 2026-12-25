// The shapes of a page whose data is still on its way. A screen reader skips them all: the page
// says "Loading…" once instead.

// One grey box. It shows only after 200 ms, because most answers come sooner and a flash looks
// nervous.
export default function Skeleton({ className = '' }) {
  return (
    <span className={`block animate-late ${className}`} aria-hidden="true">
      <span className="block size-full animate-pulse rounded-xl bg-quiet" />
    </span>
  );
}

// A Panel with a grey box in place of its heading.
export function SkeletonPanel({ children }) {
  return (
    <div className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
      <Skeleton className="mb-4 h-7 w-44" />
      {children}
    </div>
  );
}

// The head and the lines of a table, as high as those of the Logbook.
export function SkeletonTable({ lines }) {
  return (
    <div>
      <Skeleton className="h-11 pb-2 sm:h-16" />
      {Array.from({ length: lines }, (unused, line) => (
        <Skeleton key={line} className="h-12 py-1" />
      ))}
    </div>
  );
}

// The 4 charts of a month, each with its name over it.
export function SkeletonCharts() {
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      {[1, 2, 3, 4].map((chart) => (
        <div key={chart}>
          <Skeleton className="mb-3 h-6 w-36" />
          <Skeleton className="h-47.5" />
        </div>
      ))}
    </div>
  );
}
