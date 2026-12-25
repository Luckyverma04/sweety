import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import ChartMissing from '../components/ChartMissing.jsx';
import DateNav from '../components/DateNav.jsx';
import DayHero from '../components/DayHero.jsx';
import DayReadings from '../components/DayReadings.jsx';
import LoadError from '../components/LoadError.jsx';
import Logbook from '../components/Logbook.jsx';
import Panel from '../components/Panel.jsx';
import ReportLinks, { ReportLinksShape } from '../components/ReportLinks.jsx';
import SlotOutlines from '../components/sky/SlotOutlines.jsx';
import Skeleton, { SkeletonPanel, SkeletonTable } from '../components/Skeleton.jsx';
import { useAuth } from '../context/useAuth.js';
import { addDays, formatDay, formatFullDate } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';

// Waits until the browser has drawn the next frame.
const afterPaint = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));

// Recharts is bigger than the rest of the app, so it loads with the first chart and not before,
// and only after the page is drawn, so that a phone does not load it ahead of the greeting.
const TrendChart = lazy(() =>
  afterPaint()
    .then(() => import('../components/TrendChart.jsx'))
    .catch(() => ({ default: ChartMissing }))
);

const DAYS_SHOWN = 14;
const LOGBOOK_DAYS = 5;

function LastReadings({ from, to, readings }) {
  const firstDay = addDays(to, 1 - LOGBOOK_DAYS);

  if (readings.length === 0) {
    return (
      <Panel title={`${DAYS_SHOWN} days to ${formatDay(to)}`}>
        <SlotOutlines className="mb-4" />
        <p className="max-w-prose text-ink-soft">
          No readings in these {DAYS_SHOWN} days yet. Add one above, and it appears here in a chart
          and a table.
        </p>
      </Panel>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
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

// The chart, the recent readings and the report links, before the readings are here.
function LowerShape() {
  return (
    <>
      <p className="sr-only" role="status">
        Loading…
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <SkeletonPanel>
          <Skeleton className="h-67.5" />
        </SkeletonPanel>
        <SkeletonPanel>
          <SkeletonTable lines={LOGBOOK_DAYS} />
        </SkeletonPanel>
      </div>
      <ReportLinksShape />
    </>
  );
}

export default function Dashboard() {
  const { user, hour } = useAuth();
  const { date, showDate } = useSelectedDate();
  const { search } = useLocation();
  const from = addDays(date, 1 - DAYS_SHOWN);
  // One request for the whole page, so the cards, the chart and the table always agree.
  const { data, error, isLoading, reload } = useApi(
    `/api/readings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(date)}`
  );
  const dayReadings = data?.readings.filter((reading) => reading.date === date);

  return (
    <div className="grid gap-8">
      <title>Dashboard – Sweety</title>
      <section className="grid gap-4" aria-label="Readings of the day">
        <DayHero name={user.name} hour={hour} readings={dayReadings} />
        {/* The date is below the sky, beside the cards that it changes. */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-h-8">
            {/* The server has accepted the date once there is data. */}
            {data && (
              <h2 className="text-[1.375rem] leading-8 font-semibold">{formatFullDate(date)}</h2>
            )}
          </div>
          <DateNav label="Show readings for" />
        </div>
        {error ? (
          <LoadError error={error} onRetry={reload} />
        ) : (
          <DayReadings
            className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4"
            date={date}
            readings={dayReadings}
            isLoading={isLoading}
            reload={reload}
            showDate={showDate}
          />
        )}
      </section>
      {/* Together, so that the links are not drawn first and then pushed down the page. */}
      {!error &&
        (data ? (
          <>
            <LastReadings from={from} to={date} readings={data.readings} />
            <ReportLinks search={search} />
          </>
        ) : (
          <LowerShape />
        ))}
    </div>
  );
}
