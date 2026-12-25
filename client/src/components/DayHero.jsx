import { getGreeting, getSunStep } from '../greeting.js';
import { SLOTS } from '../slots.js';
import Sky from './sky/Sky.jsx';
import SlotNode from './SlotNode.jsx';

// The place of each moment on the arc, in the order of the day.
const STEPS = [-3, -1, 1, 3];

// The top of the Dashboard: the greeting, and the 4 moments on the path of the sun. readings is
// undefined until they have loaded.
export default function DayHero({ name, hour, readings }) {
  const recorded = readings?.map((reading) => reading.slot) ?? [];

  return (
    <div
      className="sky-frame sky-hero flex min-h-85 flex-col rounded-3xl lg:min-h-95 lg:rounded-scene"
      style={{ '--step': getSunStep(hour) }}
    >
      <Sky />
      {/* The space below keeps the moments free, and lets a long name make the box higher. */}
      <h1
        className={
          'title relative px-5.5 pt-5.5 pb-58 wrap-anywhere ' +
          'lg:max-w-[calc(min(42%,66%_-_300px)+4.5rem)] lg:px-9 lg:pt-8 lg:pb-36'
        }
      >
        {getGreeting(hour)}, {name}
      </h1>
      {SLOTS.map((slot, index) => (
        <span key={slot} className="sky-moment" style={{ '--step': STEPS[index] }}>
          <SlotNode slot={slot} isRecorded={recorded.includes(slot)} />
        </span>
      ))}
      <p
        className={
          'absolute top-[calc(100%-9.5rem)] left-(--cx) -translate-x-1/2 text-center ' +
          'whitespace-nowrap lg:top-[calc(100%-10.5rem)]'
        }
      >
        <strong className="block text-[2.75rem] leading-tight font-semibold">
          {readings ? `${readings.length} of 4` : '– of 4'}
        </strong>
        recorded
      </p>
    </div>
  );
}
