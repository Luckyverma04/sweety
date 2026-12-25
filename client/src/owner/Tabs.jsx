import { Link } from 'react-router-dom';
import { useFilters } from './useFilters.js';

// Links, so that each tab has its own address. tabs is a list of [value of ?tab=, words]. The
// first one has the empty value and is shown when the address says nothing.
export default function Tabs({ label, path, tabs }) {
  const current = useFilters().params.get('tab') ?? '';
  return (
    <nav className="mb-5 inline-flex rounded-xl bg-quiet p-1" aria-label={label}>
      {tabs.map(([tab, words]) => (
        <Link
          key={words}
          className={
            'flex h-11 items-center rounded-lg px-5 font-semibold text-ink-soft ' +
            'aria-[current=page]:bg-surface aria-[current=page]:text-accent'
          }
          to={tab ? `${path}?tab=${tab}` : path}
          aria-current={tab === current ? 'page' : undefined}
        >
          {words}
        </Link>
      ))}
    </nav>
  );
}
