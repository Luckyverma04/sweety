import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDate, formatMonth, listDays } from '../dates.js';
import { buttonClass } from './buttonClass.js';
import DateNav from './DateNav.jsx';

const LETTERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// The week of the selected date: how many readings each day has, and a way to open it. readings is
// undefined until they have loaded.
export default function WeekTile({ monday, date, today, lastDay = today, readings, onPick, children }) {
  const previous = addDays(date, -7);
  const next = addDays(date, 7) < lastDay ? addDays(date, 7) : lastDay;
  const isLastWeek = addDays(monday, 6) >= lastDay;
  const arrow = 'w-11 aria-disabled:cursor-default aria-disabled:opacity-40';

  return (
    <section className="glass flex flex-col gap-2 rounded-card p-3 sm:p-4" aria-label="Week">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">
          {date === today ? 'This week' : 'Week'}
          <span className="font-normal text-ink-soft"> · {formatMonth(monday)}</span>
        </h2>
        <div className="-my-2 flex print:hidden">
          <button
            className={buttonClass('ghost', arrow)}
            type="button"
            aria-label="Previous week"
            onClick={() => onPick(previous)}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            className={buttonClass('ghost', arrow)}
            type="button"
            aria-label="Next week"
            aria-disabled={isLastWeek}
            onClick={() => !isLastWeek && onPick(next)}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {listDays(monday, addDays(monday, 6)).map((day, index) => {
          const count = readings?.filter((reading) => reading.date === day).length;
          const isFuture = day > lastDay;
          return (
            <button
              key={day}
              type="button"
              className={
                'grid min-h-15 content-center rounded-xl bg-quiet text-sm leading-5 ' +
                'hover:bg-accent-soft disabled:cursor-default disabled:bg-transparent ' +
                'disabled:text-ink-soft aria-[current=date]:bg-accent ' +
                'aria-[current=date]:text-on-accent'
              }
              aria-label={
                isFuture ? formatDate(day) : `${formatDate(day)}, ${count ?? 0} of 4 recorded`
              }
              aria-current={day === date ? 'date' : undefined}
              disabled={isFuture}
              onClick={() => onPick(day)}
            >
              <span aria-hidden="true">{LETTERS[index]}</span>
              <span className="text-base font-bold">{Number(day.slice(8))}</span>
              <span className="text-xs">{isFuture || count === undefined ? '–' : `${count}/4`}</span>
            </button>
          );
        })}
      </div>
      <DateNav label="Show readings for" />
      {children}
    </section>
  );
}
