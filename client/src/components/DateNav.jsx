import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, addMonths } from '../dates.js';
import { useSelectedDate } from '../hooks/useSelectedDate.js';
import { buttonClass } from './buttonClass.js';
import DatePicker from './DatePicker.jsx';

// Previous day, date picker and next day, or months with step "month". The date is in the address,
// so the page needs no props.
export default function DateNav({ label, step = 'day' }) {
  const { date, today, lastDay, showDate } = useSelectedDate();
  const isByMonth = step === 'month';
  const move = (count) => (isByMonth ? addMonths(date, count) : addDays(date, count));
  // By month there is no next one while the month of the date is that of today.
  const isLast = isByMonth ? date.slice(0, 7) >= lastDay.slice(0, 7) : date >= lastDay;
  const goOn = () => showDate(move(1) > lastDay ? lastDay : move(1));

  return (
    <div className="flex flex-wrap items-center gap-1 max-sm:w-full print:hidden">
      <button
        className={buttonClass('ghost', 'w-11')}
        type="button"
        aria-label={`Previous ${step}`}
        onClick={() => showDate(move(-1))}
      >
        <ChevronLeft className="size-5" />
      </button>
      {/* While a date is typed, the page follows every step. None of them is worth a Back. */}
      <DatePicker
        label={label}
        date={date}
        onPick={(picked) => showDate(picked, { replace: true })}
      />
      {/* aria-disabled and not disabled: a disabled button would lose the keyboard focus. */}
      <button
        className={buttonClass(
          'ghost',
          'w-11 aria-disabled:cursor-default aria-disabled:opacity-40'
        )}
        type="button"
        aria-label={`Next ${step}`}
        aria-disabled={isLast}
        onClick={() => !isLast && goOn()}
      >
        <ChevronRight className="size-5" />
      </button>
      {date !== today && (
        <button
          className={buttonClass('ghost', 'ml-auto px-4')}
          type="button"
          onClick={() => showDate(today)}
        >
          Today
        </button>
      )}
    </div>
  );
}
