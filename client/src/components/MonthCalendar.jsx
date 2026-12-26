import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDate, formatMonth, listDays } from '../dates.js';
import { SLOTS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import Skeleton from './Skeleton.jsx';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CARD = 'rounded-card border border-line bg-surface px-3 py-4 shadow-card sm:p-6';
const GRID = 'grid grid-cols-7 gap-y-1 text-center sm:gap-x-1';

// Monday is column 1, and getUTCDay() says 0 for Sunday.
const getFirstColumn = (from) => new Date(from).getUTCDay() || 7;

// 4 dots on a small arc, like the logo: one for each slot. A recorded slot is filled.
function SlotDots({ recorded }) {
  return (
    <span className="flex gap-0.5" aria-hidden="true">
      {SLOTS.map((slot, index) => (
        <span
          key={slot}
          // The 2 outer dots are lower.
          className={[
            'keep-fill size-1.5 rounded-full border',
            index % 3 === 0 ? 'translate-y-0.5' : '',
            recorded.includes(slot) ? 'border-accent bg-accent' : 'border-line-strong',
          ].join(' ')}
        />
      ))}
    </span>
  );
}

// The calendar before its readings are here, with as many rows as the month will need.
export function MonthCalendarShape({ from, to }) {
  const cells = getFirstColumn(from) - 1 + listDays(from, to).length;

  return (
    <div className={CARD}>
      <Skeleton className="mb-3 h-11 w-48" />
      <div className={GRID}>
        <Skeleton className="col-span-7 h-7" />
        {Array.from({ length: Math.ceil(cells / 7) * 7 }, (unused, cell) => (
          <Skeleton key={cell} className="h-12 px-px" />
        ))}
      </div>
      <Skeleton className="mt-4 h-5 w-56" />
    </div>
  );
}

// The month of the selected date. The dots show at a glance which readings are missing.
export default function MonthCalendar({ from, to, date, today, lastDay = today, readings, onPick }) {
  return (
    <section aria-label="Calendar" className={CARD}>
      <div className="mb-3 flex items-center justify-between max-sm:pl-2">
        <h2 className="text-[1.375rem] font-semibold">{formatMonth(from)}</h2>
        <div className="flex">
          <button
            className={buttonClass('ghost', 'w-11')}
            type="button"
            aria-label="Previous month"
            onClick={() => onPick(addDays(from, -1))}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            className={buttonClass(
              'ghost',
              'w-11 aria-disabled:cursor-default aria-disabled:opacity-40'
            )}
            type="button"
            aria-label="Next month"
            aria-disabled={to >= lastDay}
            onClick={() => to < lastDay && onPick(addDays(to, 1))}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      <div className={GRID}>
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="py-1 text-sm text-ink-soft" aria-hidden="true">
            {weekday}
          </span>
        ))}
        {listDays(from, to).map((day, index) => {
          const recorded = readings.filter((one) => one.date === day).map((one) => one.slot);
          return (
            <button
              key={day}
              type="button"
              // The selected day has a ring of ink, so it does not depend on its pale colour.
              className={
                'grid h-12 place-content-center justify-items-center gap-1 rounded-xl border-2 ' +
                'border-transparent hover:bg-quiet disabled:cursor-default disabled:opacity-40 ' +
                'disabled:hover:bg-transparent aria-[current=date]:border-ink ' +
                'aria-[current=date]:bg-accent-soft'
              }
              style={index === 0 ? { gridColumnStart: getFirstColumn(from) } : undefined}
              aria-label={`${formatDate(day)}, ${recorded.length} of 4 recorded`}
              aria-current={day === date ? 'date' : undefined}
              disabled={day > lastDay}
              onClick={() => onPick(day)}
            >
              <span
                className={`leading-none ${day === today ? 'font-bold underline decoration-2 underline-offset-4' : ''}`}
              >
                {Number(day.slice(8))}
              </span>
              {day <= lastDay && <SlotDots recorded={recorded} />}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-ink-soft max-sm:pl-2">
        Each filled dot is a recorded reading.
      </p>
    </section>
  );
}
