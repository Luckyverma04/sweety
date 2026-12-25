import DateNav from '../components/DateNav.jsx';
import DayReadings from '../components/DayReadings.jsx';
import LoadError from '../components/LoadError.jsx';
import MonthCalendar from '../components/MonthCalendar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { formatFullDate, getMonth } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';

// The month calendar before its readings are here: a title, 7 days a row and 5 rows.
function CalendarShape() {
  return (
    <div className="rounded-2xl border border-line bg-surface px-3 py-4 sm:p-6">
      <p className="sr-only" role="status">
        Loading…
      </p>
      <Skeleton className="mb-3 h-11 w-48" />
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 35 }, (unused, day) => (
          <Skeleton key={day} className="h-12" />
        ))}
      </div>
      <Skeleton className="mt-4 h-5 w-56" />
    </div>
  );
}

export default function Readings() {
  const { date, today, showDate } = useSelectedDate();
  const { from, to } = getMonth(date);
  const day = useApi(`/api/readings?date=${encodeURIComponent(date)}`);
  // The server refuses a range that ends after today.
  const month = useApi(
    `/api/readings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to < today ? to : today)}`
  );

  function reload() {
    day.reload();
    month.reload();
  }

  return (
    <>
      <PageHeader
        title="Readings"
        subtitle={`${formatFullDate(date)}: ${day.data?.readings.length ?? 0} of 4 recorded`}
        isPending={!day.data}
      >
        <DateNav label="Show readings for" />
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1fr_25rem]">
        {day.error ? (
          <LoadError error={day.error} onRetry={reload} />
        ) : (
          <DayReadings
            className="grid gap-3 sm:grid-cols-2 sm:gap-4 *:rounded-2xl *:border *:border-line *:bg-surface"
            date={date}
            readings={day.data?.readings}
            isLoading={day.isLoading}
            reload={reload}
            showDate={showDate}
          />
        )}
        {!month.data && !month.error && <CalendarShape />}
        {month.data && (
          <MonthCalendar
            from={from}
            to={to}
            date={date}
            today={today}
            readings={month.data.readings}
            onPick={showDate}
          />
        )}
      </div>
    </>
  );
}
