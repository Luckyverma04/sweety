import { RefreshCw } from 'lucide-react';
import { buttonClass } from '../components/buttonClass.js';
import LoadError from '../components/LoadError.jsx';
import Skeleton from '../components/Skeleton.jsx';

// The head of every page: its name, one line that says what it shows, and its buttons. There is no
// automatic refresh, which would keep a free server and database awake.
export default function OwnerPage({ title, about, onRefresh, actions, children }) {
  return (
    <>
      <title>{`${title} – Control Center – Sweety`}</title>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="owner-title wrap-anywhere">{title}</h1>
          <p className="text-ink-soft">{about}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {actions}
          {onRefresh && (
            <button className={buttonClass('outline', 'px-3.5')} type="button" onClick={onRefresh}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Refresh
            </button>
          )}
        </div>
      </div>
      {children}
    </>
  );
}

// What stands in a panel while there is nothing to show in it: an error, or grey lines.
export function Waiting({ error, onRetry, lines = 5 }) {
  if (error) return <LoadError error={error} onRetry={onRetry} />;
  return (
    <div>
      <p className="sr-only" role="status">
        Loading…
      </p>
      {Array.from({ length: lines }, (unused, line) => (
        <Skeleton key={line} className="h-11 py-1" />
      ))}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="rounded-2xl border border-line bg-surface p-5 text-ink-soft">{children}</p>;
}

export function ShowMore({ list }) {
  if (!list.hasMore) return null;
  return (
    <button className={buttonClass('outline', 'mt-4 px-4 max-md:w-full')} type="button" onClick={list.showMore}>
      Show more
    </button>
  );
}
