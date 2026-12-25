import { ChevronRight } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ChartMissing from '../components/ChartMissing.jsx';
import DateNav from '../components/DateNav.jsx';
import DayArc from '../components/DayArc.jsx';
import DayReadings from '../components/DayReadings.jsx';
import LoadError from '../components/LoadError.jsx';
import Logbook from '../components/Logbook.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Skeleton, { SkeletonPanel, SkeletonTable } from '../components/Skeleton.jsx';
import { useAuth } from '../context/useAuth.js';
import { addDays, formatDay, formatFullDate } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';
import { REPORTS } from '../reports.js';

// Recharts is bigger than the rest of the app, so it loads with the first chart and not before.
const TrendChart = lazy(() =>
  import('../components/TrendChart.jsx').catch(() => ({ default: ChartMissing }))
);

const DAYS_SHOWN = 14;
const LOGBOOK_DAYS = 5;

// The path of the day over the 4 cards. A moment fills when its reading is recorded.
function DayProgress({ readings }) {
  return (
    <div className="relative px-0 pt-9">
      <DayArc className="h-24 sm:h-32" recorded={readings?.map((reading) => reading.slot)} />
      <p className="absolute inset-x-0 bottom-0 text-center sm:bottom-2">
        <strong className="block text-3xl leading-tight font-bold sm:text-4xl">
          {readings ? `${readings.length} of 4` : '– of 4'}
        </strong>
        <span className="text-ink-soft">recorded</span>
      </p>
    </div>
  );
}

function LastReadings({ from, to, readings }) {
  const firstDay = addDays(to, 1 - LOGBOOK_DAYS);

  if (readings.length === 0) {
    return (
      <Panel title={`${DAYS_SHOWN} days to ${formatDay(to)}`}>
        <p className="max-w-prose text-ink-soft">
          No readings in these {DAYS_SHOWN} days yet. Add one above, and it appears here in a chart
          and a table.
        </p>
      </Panel>
    );
  }
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel
        title={`${DAYS_SHOWN} days to ${formatDay(to)}`}
        action={<span className="text-ink-soft">mg/dl</span>}
      >
        <Suspense fallback={<Skeleton className="h-67.5" />}>
          <TrendChart from={from} to={to} readings={readings} />
        </Suspense>
      </Panel>
      <Panel title="Recent readings" action={<span className="text-ink-soft">mg/dl</span>}>
        <Logbook
          caption="Recent readings in mg/dl"
          readings={readings.filter((reading) => reading.date >= firstDay)}
        />
      </Panel>
    </div>
  );
}

// search is the ?date= of this page, so the reports open for the same date.
function ReportLinks({ search }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-bold">Reports</h2>
      <ul className="grid divide-line overflow-hidden rounded-2xl border border-line bg-surface max-sm:divide-y sm:grid-cols-3 sm:divide-x">
        {REPORTS.map(({ type, label, covers }) => (
          <li key={type}>
            <Link
              className="flex h-full items-center justify-between gap-4 p-5 transition-colors -outline-offset-3 hover:bg-quiet sm:p-6"
              to={`/reports/${type}${search}`}
            >
              <span className="self-start">
                <span className="font-semibold">{label}</span>
                <span className="block text-ink-soft">{covers}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-accent" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The chart, the recent readings and the report links, before the readings are here.
function LowerShape() {
  return (
    <>
      <p className="sr-only" role="status">
        Loading…
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <SkeletonPanel>
          <Skeleton className="h-67.5" />
        </SkeletonPanel>
        <SkeletonPanel>
          <SkeletonTable lines={LOGBOOK_DAYS} />
        </SkeletonPanel>
      </div>
      <div>
        <Skeleton className="mb-4 h-7 w-24" />
        <div className="grid gap-px sm:grid-cols-3">
          {REPORTS.map(({ type }) => (
            <Skeleton key={type} className="h-22" />
          ))}
        </div>
      </div>
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { date, showDate } = useSelectedDate();
  const { search } = useLocation();
  const from = addDays(date, 1 - DAYS_SHOWN);
  // One request for the whole page, so the cards, the chart and the table always agree.
  const { data, error, isLoading, reload } = useApi(
    `/api/readings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(date)}`
  );
  const dayReadings = data?.readings.filter((reading) => reading.date === date);

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name}`}
        tabTitle="Dashboard"
        // The server has accepted the date once there is data.
        subtitle={data && formatFullDate(date)}
      >
        <DateNav label="Show readings for" />
      </PageHeader>
      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : (
        <div className="grid gap-6">
          <section
            className="rounded-2xl border border-line bg-surface"
            aria-label="Readings of the day"
          >
            <DayProgress readings={dayReadings} />
            <DayReadings
              isUnderArc
              className="divide-line border-t border-line max-sm:divide-y sm:grid sm:grid-cols-4 sm:divide-x"
              date={date}
              readings={dayReadings}
              isLoading={isLoading}
              reload={reload}
              showDate={showDate}
            />
          </section>
          {/* Together, so that the links are not drawn first and then pushed down the page. */}
          {data ? (
            <>
              <LastReadings from={from} to={date} readings={data.readings} />
              <ReportLinks search={search} />
            </>
          ) : (
            <LowerShape />
          )}
        </div>
      )}
    </>
  );
}
