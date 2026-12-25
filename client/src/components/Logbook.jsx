import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, formatDay } from '../dates.js';
import { SLOT_ICONS, SLOT_LABELS, SLOTS } from '../slots.js';

function ColumnHead({ slot }) {
  const Icon = SLOT_ICONS[slot];
  return (
    <th className="py-3 pl-2 text-right align-bottom font-semibold" scope="col">
      {/* A phone has no room for 4 names, so there the icon stands for the name. */}
      <Icon className="ml-auto size-5 text-accent sm:hidden" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only sm:inline-block sm:w-min">{SLOT_LABELS[slot]}</span>
    </th>
  );
}

// Whether the top of a long table has left the screen, so that its head is over the lines.
function useIsStuck() {
  const mark = useRef(null);
  const [isStuck, setIsStuck] = useState(false);

  useEffect(() => {
    // What is still below the screen counts as seen, so that the mark is missing only once it is
    // above it, also after a jump straight to the end of the page.
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { rootMargin: '0px 0px 1000000px 0px' }
    );
    observer.observe(mark.current);
    return () => observer.disconnect();
  }, []);

  return [mark, isStuck];
}

// Readings the way a paper diary shows them: one line for a day, one column for a slot. Days
// without any reading are left out. The date opens the day.
export default function Logbook({ readings, caption }) {
  // The server sends the newest day first.
  const dates = [...new Set(readings.map((reading) => reading.date))];
  const [mark, isStuck] = useIsStuck();

  function findValue(date, slot) {
    return readings.find((reading) => reading.date === date && reading.slot === slot)?.value;
  }

  return (
    <>
      <div ref={mark} className="-mb-px h-px" aria-hidden="true" />
      <table className="w-full table-fixed tabular-nums">
        <caption className="sr-only">{caption}</caption>
        {/* The names of the slots stay in sight while a long table scrolls, on paper of their own
            only then: at rest they are part of their card. */}
        <thead className={`sticky top-0 z-10 print:static ${isStuck ? 'bg-surface' : ''}`}>
          <tr className="text-sm text-ink-soft">
            <th className="w-1/4 py-3 text-left align-bottom font-semibold" scope="col">
              Date
            </th>
            {SLOTS.map((slot) => (
              <ColumnHead key={slot} slot={slot} />
            ))}
          </tr>
        </thead>
        <tbody>
          {dates.map((date) => (
            <tr key={date} className="h-12 border-t border-line">
              <th className="text-left font-normal" scope="row">
                <Link
                  className="inline-flex min-h-11 min-w-11 items-center text-accent underline-offset-4 hover:underline"
                  to={`/readings?date=${date}`}
                  aria-label={formatDate(date)}
                >
                  {formatDay(date)}
                </Link>
              </th>
              {SLOTS.map((slot) => (
                <td key={slot} className="pl-2 text-right text-lg font-semibold">
                  {findValue(date, slot) ?? (
                    <span className="font-normal text-ink-soft">
                      <span aria-hidden="true">–</span>
                      <span className="sr-only">No reading</span>
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
