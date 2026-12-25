import { describeDetail, describeEvent, isTrouble } from './eventWords.js';
import { describeDevice, formatDayName, formatTime } from './format.js';
import { useOwner } from './useOwner.js';
import { describeLength, toVisits } from './visits.js';

function Entry({ event, timeZone }) {
  return (
    <li className="flex min-h-10 items-center gap-3 px-4 py-1">
      <span className="w-12 shrink-0 text-ink-soft tabular-nums">
        {formatTime(event.at, timeZone)}
      </span>
      {/* Filled for use, a ring for what is kept for security. */}
      <span
        className={`size-2.5 shrink-0 rounded-full border-2 border-chart ${event.kind === 'usage' ? 'bg-chart' : ''}`}
        aria-hidden="true"
      />
      <span className={`mr-auto ${isTrouble(event.name) ? 'font-semibold text-danger' : ''}`}>
        {describeEvent(event.name)}
      </span>
      <span className="text-right text-ink-soft">{describeDetail(event.detail)}</span>
    </li>
  );
}

// What one person did, by day and visit.
export default function Timeline({ events }) {
  const { timeZone } = useOwner();
  const days = new Map();
  for (const visit of toVisits(events)) {
    const day = formatDayName(visit[0].at, timeZone);
    days.set(day, [...(days.get(day) ?? []), visit]);
  }

  return [...days].map(([day, visits]) => (
    <section key={day} className="mb-5">
      <h3 className="mb-2 text-lg font-semibold">{day}</h3>
      {visits.map((visit) => (
        <div
          key={visit[0].id}
          className="mb-3 overflow-hidden rounded-2xl border border-line bg-surface"
        >
          <p className="flex flex-wrap gap-x-3 bg-quiet px-4 py-2">
            <span className="font-semibold">{describeLength(visit)}</span>
            <span className="text-ink-soft">{describeDevice(visit[0])}</span>
          </p>
          <ol>
            {visit.map((event) => (
              <Entry key={event.id} event={event} timeZone={timeZone} />
            ))}
          </ol>
        </div>
      ))}
    </section>
  ));
}
