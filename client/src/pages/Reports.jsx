import { useId } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import DateNav from '../components/DateNav.jsx';
import LoadError from '../components/LoadError.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ReportDetails from '../components/ReportDetails.jsx';
import Skeleton, { SkeletonPanel, SkeletonTable } from '../components/Skeleton.jsx';
import { useAuth } from '../context/useAuth.js';
import { formatDay, formatFullDate } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';
import { getCoveredDays, REPORTS } from '../reports.js';
import NotFound from './NotFound.jsx';

function describeDays(days) {
  if (!days) return '';
  const { from, to } = days;
  return from === to ? formatDay(from) : `${formatDay(from)} – ${formatDay(to)}`;
}

// Links and not buttons: each report has its own address, so Back and a refresh work. Each says
// which days it would show.
function ReportChoices({ type, date }) {
  const { search } = useLocation();
  const id = useId();

  return (
    <nav className="grid gap-2 min-[30rem]:grid-cols-3 print:hidden" aria-label="Report">
      {REPORTS.map((one) => (
        <Link
          key={one.type}
          className={
            'flex min-h-11 items-center justify-between gap-x-3 rounded-xl border ' +
            'border-line-strong bg-surface px-3 py-1.5 hover:bg-quiet min-[30rem]:block ' +
            'aria-[current=page]:border-accent aria-[current=page]:bg-accent-soft ' +
            'aria-[current=page]:ring-1 aria-[current=page]:ring-accent'
          }
          to={`/reports/${one.type}${search}`}
          aria-current={one.type === type ? 'page' : undefined}
          aria-label={one.label}
          aria-describedby={`${id}-${one.type}`}
        >
          <span className="block font-bold">{one.label}</span>
          <span className="block min-h-5 text-sm text-ink-soft" id={`${id}-${one.type}`}>
            {describeDays(getCoveredDays(one.type, date))}
          </span>
        </Link>
      ))}
    </nav>
  );
}

// A report before its numbers are here. A day has no chart.
function ReportShape({ type }) {
  return (
    <div className="grid gap-4">
      <p className="sr-only" role="status">
        Loading…
      </p>
      <Skeleton className="h-23 w-64 sm:h-13" />
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-4">
        {['average', 'highest', 'lowest', 'count'].map((number) => (
          <div key={number} className="tile p-4 first:col-span-3 lg:first:col-span-1">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="mt-1 h-17 w-full max-w-28" />
          </div>
        ))}
      </div>
      {type !== 'daily' && (
        <SkeletonPanel>
          <Skeleton className="h-70" />
        </SkeletonPanel>
      )}
      <SkeletonPanel>
        <SkeletonTable lines={type === 'daily' ? 1 : 8} />
      </SkeletonPanel>
    </div>
  );
}

function Report({ type, covers }) {
  const { date } = useSelectedDate();
  const { settings } = useAuth();
  const { data, error, reload } = useApi(`/api/reports/${type}?date=${encodeURIComponent(date)}`);

  return (
    <>
      <PageHeader
        title="Reports"
        art="reports"
        // The server has accepted the date once there is data.
        subtitle={`Selected date: ${formatFullDate(date)}`}
        isPending={!data}
      >
        <ReportChoices type={type} date={date} />
      </PageHeader>
      <div className="tile mb-4 p-2 sm:inline-block print:hidden">
        <DateNav label="Selected date" step={type === 'monthly' ? 'month' : 'day'} />
      </div>
      {error && <LoadError error={error} onRetry={reload} />}
      {data && (
        <ReportDetails
          type={type}
          covers={covers}
          report={data.report}
          canSave={!settings?.isCsvOff}
        />
      )}
      {!data && !error && <ReportShape type={type} />}
    </>
  );
}

export default function Reports() {
  const { type = 'daily' } = useParams();
  const report = REPORTS.find((one) => one.type === type);
  return report ? <Report type={type} covers={report.covers} /> : <NotFound />;
}
