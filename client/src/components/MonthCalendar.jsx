import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDate, formatMonth, listDays } from '../dates.js';
import { SLOTS } from '../slots.js';
import { buttonClass } from './buttonClass.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// 4 dots, one for each slot. A recorded slot is filled.
function SlotDots({ recorded }) {
  return (
    <span className="flex gap-0.5" aria-hidden="true">
      {SLOTS.map((slot) => (
        <span
          key={slot}
          className={`size-1.5 rounded-full border ${recorded.includes(slot) ? 'border-accent bg-accent' : 'border-line-strong'}`}
        />
      ))}
    </span>
  );
}

// The month of the selected date. The dots show at a glance which readings are missing.
export default function MonthCalendar({ from, to, date, today, readings, onPick }) {
  // Monday is column 1, and getUTCDay() says 0 for Sunday.
  const firstColumn = new Date(from).getUTCDay() || 7;

  return (
    <section
      aria-label="Calendar"
      className="flex flex-col rounded-2xl border border-line bg-surface px-3 py-4 sm:p-6"
    >
      <div className="mb-3 flex items-center justify-between max-sm:pl-2">
        <h2 className="text-xl font-bold">{formatMonth(from)}</h2>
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
            aria-disabled={to >= today}
            onClick={() => to < today && onPick(addDays(to, 1))}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      <div className="grid flex-1 grid-cols-7 grid-rows-[auto] gap-y-1 text-center sm:gap-x-1">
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
              className="grid min-h-12 place-content-center justify-items-center gap-1 rounded-lg hover:bg-quiet disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent aria-[current=date]:bg-accent-soft aria-[current=date]:font-bold"
              style={index === 0 ? { gridColumnStart: firstColumn } : undefined}
              aria-label={`${formatDate(day)}, ${recorded.length} of 4 recorded`}
              aria-current={day === date ? 'date' : undefined}
              disabled={day > today}
              onClick={() => onPick(day)}
            >
              <span className="leading-none">{Number(day.slice(8))}</span>
              {day <= today && <SlotDots recorded={recorded} />}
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
