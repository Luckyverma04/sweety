import DateNav from '../components/DateNav.jsx';
import DayReadings from '../components/DayReadings.jsx';
import LoadError from '../components/LoadError.jsx';
import MonthCalendar, { MonthCalendarShape } from '../components/MonthCalendar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { formatFullDate, getMonth } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';

export default function Readings() {
  const { date, today, lastDay, showDate } = useSelectedDate();
  const { from, to } = getMonth(date);
  const day = useApi(`/api/readings?date=${encodeURIComponent(date)}`);
  // The server refuses a range that ends after the last day.
  const month = useApi(
    `/api/readings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to < lastDay ? to : lastDay)}`
  );

  function reload() {
    day.reload();
    month.reload();
  }

  return (
    <>
      <PageHeader
        title="Readings"
        art="readings"
        subtitle={`${formatFullDate(date)}: ${day.data?.readings.length ?? 0} of 4 recorded`}
        isPending={!day.data}
      >
        <div className="sm:max-w-sm">
          <DateNav label="Show readings for" />
        </div>
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_25rem]">
        {day.error ? (
          <LoadError error={day.error} onRetry={reload} />
        ) : (
          <DayReadings
            className="grid gap-3 sm:grid-cols-2 sm:gap-4"
            date={date}
            readings={day.data?.readings}
            isLoading={day.isLoading}
            reload={reload}
            showDate={showDate}
          />
        )}
        {!month.data && !month.error && (
          <>
            <p className="sr-only" role="status">
              Loading…
            </p>
            <MonthCalendarShape from={from} to={to} />
          </>
        )}
        {month.data && (
          <MonthCalendar
            from={from}
            to={to}
            date={date}
            today={today}
            lastDay={lastDay}
            readings={month.data.readings}
            onPick={showDate}
          />
        )}
      </div>
    </>
  );
}
