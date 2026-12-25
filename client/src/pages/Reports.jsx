import { Link, useLocation, useParams } from 'react-router-dom';
import DateNav from '../components/DateNav.jsx';
import LoadError from '../components/LoadError.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ReportDetails from '../components/ReportDetails.jsx';
import Skeleton, { SkeletonCharts, SkeletonPanel, SkeletonTable } from '../components/Skeleton.jsx';
import { formatFullDate } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';
import { REPORTS } from '../reports.js';
import NotFound from './NotFound.jsx';

// Links and not buttons: each report has its own address, so Back and a refresh work.
function ReportTabs({ type }) {
  const { search } = useLocation();
  return (
    <nav
      className="mb-8 flex rounded-xl bg-quiet p-1 sm:inline-flex print:hidden"
      aria-label="Report"
    >
      {REPORTS.map((one) => (
        <Link
          key={one.type}
          className="flex h-11 flex-1 items-center justify-center rounded-lg px-2 font-semibold whitespace-nowrap text-ink-soft hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-accent sm:px-6"
          to={`/reports/${one.type}${search}`}
          aria-current={one.type === type ? 'page' : undefined}
        >
          {one.label}
        </Link>
      ))}
    </nav>
  );
}

// A report before its numbers are here. A day has no chart.
function ReportShape({ type }) {
  return (
    <div className="grid gap-6">
      <p className="sr-only" role="status">
        Loading…
      </p>
      <Skeleton className="h-15 w-64" />
      <div className="grid grid-cols-2 gap-px lg:grid-cols-4">
        {['highest', 'lowest', 'average', 'count'].map((number) => (
          <Skeleton key={number} className="h-26 sm:h-33" />
        ))}
      </div>
      {type !== 'daily' && (
        <SkeletonPanel>
          <SkeletonCharts />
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
  const { data, error, reload } = useApi(`/api/reports/${type}?date=${encodeURIComponent(date)}`);

  return (
    <>
      <PageHeader
        title="Reports"
        // The server has accepted the date once there is data.
        subtitle={`Selected date: ${formatFullDate(date)}`}
        isPending={!data}
      >
        <DateNav label="Selected date" />
      </PageHeader>
      <ReportTabs type={type} />
      {error && <LoadError error={error} onRetry={reload} />}
      {data && <ReportDetails type={type} covers={covers} report={data.report} />}
      {!data && !error && <ReportShape type={type} />}
    </>
  );
}

export default function Reports() {
  const { type = 'daily' } = useParams();
  const report = REPORTS.find((one) => one.type === type);
  return report ? <Report type={type} covers={report.covers} /> : <NotFound />;
}
