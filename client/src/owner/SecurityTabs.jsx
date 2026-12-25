import { Link } from 'react-router-dom';
import { useFilters } from './useFilters.js';

const TABS = [
  ['', 'Attempts'],
  ['audit', 'Audit log'],
];

// Links, so that each tab has its own address.
export default function SecurityTabs() {
  const current = useFilters().params.get('tab') ?? '';
  return (
    <nav className="mb-5 inline-flex rounded-xl bg-quiet p-1" aria-label="Security">
      {TABS.map(([tab, label]) => (
        <Link
          key={label}
          className={
            'flex h-11 items-center rounded-lg px-5 font-semibold text-ink-soft ' +
            'aria-[current=page]:bg-surface aria-[current=page]:text-accent'
          }
          to={tab ? `/owner/security?tab=${tab}` : '/owner/security'}
          aria-current={tab === current ? 'page' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
