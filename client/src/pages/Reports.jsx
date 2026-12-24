import { Link, useLocation, useParams } from 'react-router-dom';
import DateNav from '../components/DateNav.jsx';
import LoadError from '../components/LoadError.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ReportDetails from '../components/ReportDetails.jsx';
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

function Report({ type, covers }) {
  const { date } = useSelectedDate();
  const { data, error, reload } = useApi(`/api/reports/${type}?date=${encodeURIComponent(date)}`);

  return (
    <>
      <PageHeader
        title="Reports"
        // The server has accepted the date once there is data.
        subtitle={data && `Selected date: ${formatFullDate(date)}`}
      >
        <DateNav label="Selected date" />
      </PageHeader>
      <ReportTabs type={type} />
      {error && <LoadError error={error} onRetry={reload} />}
      {data && <ReportDetails type={type} covers={covers} report={data.report} />}
      {!data && !error && (
        <p className="h-96 animate-pulse rounded-2xl bg-quiet p-6 text-ink-soft">Loading…</p>
      )}
    </>
  );
}

export default function Reports() {
  const { type = 'daily' } = useParams();
  const report = REPORTS.find((one) => one.type === type);
  return report ? <Report type={type} covers={report.covers} /> : <NotFound />;
}
