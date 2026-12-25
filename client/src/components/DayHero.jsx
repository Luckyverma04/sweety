import { formatFullDate } from '../dates.js';
import { getGreeting, getSunStep } from '../greeting.js';
import { SLOTS } from '../slots.js';
import Sky from './sky/Sky.jsx';

// The top of the Dashboard: the greeting, the date and how much of the day is recorded, on the sky
// with the sun or moon at the hour. readings is undefined until they have loaded.
export default function DayHero({ name, hour, date, readings }) {
  const recorded = readings?.map((reading) => reading.slot) ?? [];

  return (
    <div
      className="sky-frame sky-hero flex min-h-52 flex-col rounded-scene p-4 shadow-card sm:p-6 lg:min-h-full"
      style={{ '--step': getSunStep(hour) }}
    >
      <Sky />
      <h1 className="title relative max-w-[75%] wrap-anywhere sm:max-w-[58%]">
        {getGreeting(hour)}, {name}
      </h1>
      <p className="relative mt-1 min-h-6 font-semibold">{date && formatFullDate(date)}</p>
      {/* On a panel of its own, so the numbers are easy to read over any part of the picture. */}
      <div className="glass relative mt-auto self-start rounded-2xl px-4 py-2.5">
        <p>
          <strong className="text-2xl font-semibold">
            {readings ? `${readings.length} of 4` : '– of 4'}
          </strong>{' '}
          recorded
        </p>
        <div className="mt-1.5 flex gap-1.5" aria-hidden="true">
          {SLOTS.map((slot) => (
            <span
              key={slot}
              className={`keep-fill h-2 w-11 rounded-full border border-(--sky-fill) transition-colors duration-500 ${
                recorded.includes(slot) ? 'bg-(--sky-fill)' : ''
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
