import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { addDays, formatDate, formatMonth, listDays } from '../dates.js';
import { buttonClass } from './buttonClass.js';
import DatePicker from './DatePicker.jsx';

const LETTERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ARROW = 'w-11 aria-disabled:cursor-default aria-disabled:opacity-40';

// The one date control of the Dashboard: the days of the week, arrows for another week, and a
// button that opens a field for any date.
function WeekHead({ monday, date, today, lastDay, onPick, isPicking, onTogglePicker }) {
  const previous = addDays(date, -7);
  const next = addDays(date, 7) < lastDay ? addDays(date, 7) : lastDay;
  const isLastWeek = addDays(monday, 6) >= lastDay;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <h2 className="font-semibold max-sm:text-sm">
        {date === today ? 'This week' : 'Week'}
        <span className="font-normal text-ink-soft"> · {formatMonth(monday)}</span>
      </h2>
      <div className="ml-auto flex print:hidden">
        {date !== today && (
          <button className={buttonClass('ghost', 'px-2')} type="button" onClick={() => onPick(today)}>
            Today
          </button>
        )}
        <button
          className={buttonClass('ghost', ARROW)}
          type="button"
          aria-label="Previous week"
          onClick={() => onPick(previous)}
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          className={buttonClass('ghost', ARROW)}
          type="button"
          aria-label="Next week"
          aria-disabled={isLastWeek}
          onClick={() => !isLastWeek && onPick(next)}
        >
          <ChevronRight className="size-5" />
        </button>
        <button
          className={buttonClass('ghost', 'w-11 aria-expanded:bg-accent-soft')}
          type="button"
          aria-label="Choose a date"
          aria-expanded={isPicking}
          onClick={onTogglePicker}
        >
          <CalendarDays className="size-5" />
        </button>
      </div>
    </div>
  );
}

// The week of the selected date: how many readings each day has, and a way to open it. readings is
// undefined until they have loaded.
export default function WeekTile({ monday, date, today, lastDay = today, readings, onPick, children }) {
  const [isPicking, setIsPicking] = useState(false);

  return (
    <section className="glass flex flex-col gap-1.5 rounded-card p-2 sm:gap-2 sm:p-4" aria-label="Week">
      <WeekHead
        monday={monday}
        date={date}
        today={today}
        lastDay={lastDay}
        onPick={onPick}
        isPicking={isPicking}
        onTogglePicker={() => setIsPicking(!isPicking)}
      />
      {isPicking && (
        <div className="flex">
          <DatePicker
            label="Show readings for"
            date={date}
            autoFocus
            // While a date is typed, the page follows every step. None of them is worth a Back.
            onPick={(picked) => onPick(picked, { replace: true })}
          />
        </div>
      )}
      <div className="grid grid-cols-7 gap-1 text-center lg:flex-1">
        {listDays(monday, addDays(monday, 6)).map((day, index) => {
          const count = readings?.filter((reading) => reading.date === day).length;
          const isFuture = day > lastDay;
          return (
            <button
              key={day}
              type="button"
              className={
                // A phone and a tablet have no tall column beside them, so the days are taller.
                'grid min-h-17 content-center rounded-xl bg-quiet py-1.5 text-sm leading-4 ' +
                'sm:leading-5 lg:min-h-14 lg:py-0 ' +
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
      {children}
    </section>
  );
}
