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
      className="sky-frame sky-hero flex min-h-36 flex-col rounded-scene p-3 shadow-card sm:min-h-52 sm:p-6"
      style={{ '--step': getSunStep(hour) }}
    >
      <Sky />
      <h1 className="title relative wrap-anywhere max-sm:text-2xl! max-sm:leading-7! sm:max-w-[58%]">
        {getGreeting(hour)}, {name}
      </h1>
      <p className="relative min-h-6 font-semibold sm:mt-1">{date && formatFullDate(date)}</p>
      {/* On a panel of its own, so the numbers are easy to read over any part of the picture. */}
      <div className="glass relative mt-auto self-start rounded-2xl px-3 py-1 sm:px-4 sm:py-2.5">
        <p>
          <strong className="text-lg font-bold sm:text-2xl">
            {readings ? `${readings.length} of 4` : '– of 4'}
          </strong>{' '}
          recorded
        </p>
        <div className="flex gap-1.5 pb-1 sm:mt-1.5 sm:pb-0" aria-hidden="true">
          {SLOTS.map((slot) => (
            <span
              key={slot}
              className={`keep-fill h-1.5 w-11 sm:h-2 rounded-full border border-(--sky-fill) transition-colors duration-500 ${
                // With forced colours the theme's own colour may vanish into the page.
                recorded.includes(slot) ? 'bg-(--sky-fill) forced-colors:bg-[CanvasText]!' : ''
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
