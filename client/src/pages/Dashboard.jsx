import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import ChartMissing from '../components/ChartMissing.jsx';
import DayHero from '../components/DayHero.jsx';
import DayReadings from '../components/DayReadings.jsx';
import LoadError from '../components/LoadError.jsx';
import Logbook from '../components/Logbook.jsx';
import MonthTile from '../components/MonthTile.jsx';
import NextReading from '../components/NextReading.jsx';
import Panel from '../components/Panel.jsx';
import Scene from '../components/Scene.jsx';
import Skeleton, { SkeletonPanel, SkeletonTable } from '../components/Skeleton.jsx';
import WeekTile from '../components/WeekTile.jsx';
import { useAuth } from '../context/useAuth.js';
import { addDays, formatDay, getMonday, isRealDate } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';

// Waits until the browser has drawn the next frame.
const afterPaint = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));

// Recharts is bigger than the rest of the app, so it loads with the first chart and not before,
// and only after the page is drawn, so that a phone does not load it ahead of the greeting.
const RangeChart = lazy(() =>
  afterPaint()
    .then(() => import('../components/RangeChart.jsx'))
    .catch(() => ({ default: ChartMissing }))
);

const DAYS_SHOWN = 14;
const LOGBOOK_DAYS = 5;
const BOTTOM = 'grid gap-4 lg:grid-cols-[1fr_25rem]';

// The days the page needs: the week, the last 14 days and the month so far, in one request, so that
// all parts always agree. A date that is wrong goes to the server as it is, which says why.
function getRange(date, lastDay) {
  if (!isRealDate(date) || date > lastDay) return { from: date, to: date };
  const monday = getMonday(date);
  const from = [monday, addDays(date, 1 - DAYS_SHOWN), `${date.slice(0, 7)}-01`].sort()[0];
  const sunday = addDays(monday, 6);
  return { from, to: sunday < lastDay ? sunday : lastDay };
}

const between = (readings, from, to) =>
  readings.filter((reading) => reading.date >= from && reading.date <= to);

function NoReadings() {
  return (
    <section className="tile grid items-center gap-4 overflow-hidden sm:grid-cols-[20rem_1fr]">
      <Scene name="empty-dashboard" className="h-44 w-full sm:h-full sm:min-h-52" />
      <div className="p-5 pt-0 sm:pt-5 sm:pl-2">
        <h2 className="text-xl font-bold">Your chart starts with one reading</h2>
        <p className="mt-1 max-w-prose text-ink-soft">
          No readings in these {DAYS_SHOWN} days yet. Add one above, and your days appear here.
        </p>
      </div>
    </section>
  );
}

// The newest readings as numbers: the text beside the chart.
function RecentReadings({ date, readings }) {
  const recent = between(readings, addDays(date, 1 - LOGBOOK_DAYS), date);
  if (recent.length === 0) return null;

  return (
    <Panel title="Recent readings" action={<span className="text-ink-soft">mg/dl</span>}>
      <Logbook caption="Recent readings in mg/dl" readings={recent} />
    </Panel>
  );
}

// The chart, the month so far and the recent readings.
function Trends({ date, isToday, readings, search }) {
  const from = addDays(date, 1 - DAYS_SHOWN);
  const shown = between(readings, from, date);
  const month = between(readings, `${date.slice(0, 7)}-01`, date);
  if (shown.length === 0 && month.length === 0) return <NoReadings />;

  return (
    <>
    <div className={BOTTOM}>
      <section className="tile min-w-0 p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-bold">
          {DAYS_SHOWN} days to {formatDay(date)}
        </h2>
        {shown.length === 0 ? (
          <p className="text-ink-soft">No readings in these {DAYS_SHOWN} days.</p>
        ) : (
          <Suspense fallback={<Skeleton className="h-72" />}>
            <div className="min-h-72">
              <RangeChart
                from={from}
                to={date}
                readings={shown}
                label="Chart of each day from its lowest to its highest reading, in mg/dl. The reports have every reading as a table."
              />
            </div>
          </Suspense>
        )}
      </section>
      <MonthTile date={date} isToday={isToday} readings={month} search={search} />
    </div>
    <RecentReadings date={date} readings={readings} />
    </>
  );
}

// The chart and the numbers, before the readings are here.
function TrendsShape() {
  return (
    <>
    <div className={BOTTOM}>
      <p className="sr-only" role="status">
        Loading…
      </p>
      <div className="tile p-4 sm:p-5">
        <Skeleton className="mb-3 h-7 w-40" />
        <Skeleton className="h-72" />
      </div>
      <div className="tile p-4 sm:p-5">
        <Skeleton className="mb-3 h-7 w-40" />
        <Skeleton className="h-52" />
      </div>
    </div>
    <SkeletonPanel>
      <SkeletonTable lines={LOGBOOK_DAYS} />
    </SkeletonPanel>
    </>
  );
}

export default function Dashboard() {
  const { user, hour } = useAuth();
  const { date, today, lastDay, showDate } = useSelectedDate();
  const { search } = useLocation();
  const { from, to } = getRange(date, lastDay);
  const { data, error, isLoading, reload } = useApi(
    `/api/readings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
  const dayReadings = data?.readings.filter((reading) => reading.date === date);
  const isToday = date === today;
  const monday = isRealDate(date) ? getMonday(date) : getMonday(today);

  return (
    <div className="grid gap-4">
      <title>Dashboard – Sweety</title>
      <section className="grid gap-4" aria-label="Readings of the day">
      <div className="grid gap-4 lg:grid-cols-[1fr_25rem]">
        <DayHero
          name={user.name}
          hour={hour}
          // The server has accepted the date once there is data.
          date={data && date}
          readings={dayReadings}
        />
        <WeekTile
          monday={monday}
          date={date}
          today={today}
          lastDay={lastDay}
          readings={data?.readings}
          onPick={showDate}
        >
          <NextReading readings={dayReadings} hour={hour} isToday={isToday} />
        </WeekTile>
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
      {!error &&
        (data ? (
          <Trends date={date} isToday={isToday} readings={data.readings} search={search} />
        ) : (
          <TrendsShape />
        ))}
    </div>
  );
}
