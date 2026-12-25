import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { REPORTS } from '../reports.js';
import Skeleton from './Skeleton.jsx';

// How many days each report shows, drawn as dots: one day, part of a month, a month.
const DAYS_DRAWN = { daily: 1, 'month-to-date': 14, monthly: 30 };

// 3 rows of 10 days.
function DayDots({ count }) {
  return (
    <svg className="h-5 w-17 text-line-strong" viewBox="0 0 68 20" aria-hidden="true">
      {Array.from({ length: count }, (_, day) => (
        <circle
          key={day}
          cx={2.5 + (day % 10) * 7}
          cy={2.5 + Math.floor(day / 10) * 7}
          r="2.5"
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

// The same heading and cards before the readings are here, so that nothing moves when they arrive.
export function ReportLinksShape() {
  return (
    <div>
      <Skeleton className="mb-4 h-8 w-28" />
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {REPORTS.map(({ type }) => (
          <div key={type} className="grid gap-3 rounded-card border border-line bg-surface p-5">
            <Skeleton className="h-5 w-17" />
            <Skeleton className="h-16.75 md:h-25 xl:h-18.75" />
          </div>
        ))}
      </div>
    </div>
  );
}

// search is the ?date= of the Dashboard, so the reports open for the same date.
export default function ReportLinks({ search }) {
  return (
    <section>
      <h2 className="mb-4 text-[1.375rem] font-semibold">Reports</h2>
      <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {REPORTS.map(({ type, label, covers }) => (
          <li key={type}>
            <Link
              className={
                'grid h-full content-start gap-3 rounded-card border border-line bg-surface p-5 ' +
                'shadow-card transition-colors hover:bg-quiet'
              }
              to={`/reports/${type}${search}`}
            >
              <DayDots count={DAYS_DRAWN[type]} />
              <span className="flex items-end justify-between gap-4">
                <span>
                  <span className="font-semibold">{label}</span>
                  <span className="block text-ink-soft">{covers}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-accent" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
