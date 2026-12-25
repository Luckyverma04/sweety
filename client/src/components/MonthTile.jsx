import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDay, formatMonth } from '../dates.js';
import { summarize } from '../stats.js';

function Figure({ label, value, unit, isLarge }) {
  return (
    <div className={`grid content-center rounded-xl bg-quiet px-3 py-2 ${isLarge ? 'col-span-3' : ''}`}>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="flex items-baseline gap-1">
        <strong className={`font-bold ${isLarge ? 'text-5xl leading-tight' : 'text-2xl'}`}>
          {value}
        </strong>
        {unit && <span className="text-sm text-ink-soft">{unit}</span>}
      </dd>
    </div>
  );
}

// The numbers of the month up to the date of the page. readings are those of these days.
export default function MonthTile({ date, isToday, readings, search }) {
  const { count, lowest, highest, average } = summarize(readings);
  const title = isToday ? 'This month so far' : `${formatMonth(date)} to ${formatDay(date)}`;

  return (
    <section className="tile flex flex-col p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {count === 0 ? (
        <p className="text-ink-soft">No readings in this month yet.</p>
      ) : (
        <dl className="grid flex-1 grid-cols-3 grid-rows-[1.4fr_1fr] gap-2">
          <Figure label="Average" value={average.toFixed(1)} unit="mg/dl" isLarge />
          <Figure label="Highest" value={highest} />
          <Figure label="Lowest" value={lowest} />
          <Figure label="Readings" value={count} />
        </dl>
      )}
      <Link
        className="mt-auto inline-flex min-h-11 items-center gap-1 self-start pt-2 font-semibold text-accent underline-offset-4 hover:underline"
        to={`/reports/month-to-date${search}`}
      >
        Open the report
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
