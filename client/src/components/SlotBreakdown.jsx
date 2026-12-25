import { SLOT_LABELS, SLOTS } from '../slots.js';
import { summarize } from '../stats.js';
import SlotPicture from './SlotPicture.jsx';

function describe({ count, lowest, highest }) {
  if (count === 0) return 'No readings';
  if (count === 1) return '1 reading';
  return `${count} readings, ${lowest} to ${highest}`;
}

// The readings of a report by the time of day: how many, from where to where, and the average.
export default function SlotBreakdown({ readings, className = '' }) {
  return (
    <ul className={className}>
      {SLOTS.map((slot) => {
        const numbers = summarize(readings.filter((reading) => reading.slot === slot));
        return (
          <li key={slot} className="flex items-center gap-3 border-t border-line py-2.5 print:block print:border-0 print:py-0">
            <SlotPicture slot={slot} isRecorded className="size-11 shrink-0 overflow-hidden rounded-xl print:hidden" />
            <p className="min-w-0 flex-1">
              <strong className="block">{SLOT_LABELS[slot]}</strong>
              <span className="text-ink-soft">{describe(numbers)}</span>
            </p>
            <p className="text-right print:flex print:gap-1 print:text-left">
              <strong className="block text-xl print:text-xs">{numbers.average?.toFixed(1) ?? '–'}</strong>
              <span className="block text-sm text-ink-soft">
                {numbers.count === 0 ? 'no average' : 'average'}
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
