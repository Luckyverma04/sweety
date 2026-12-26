import { describeUsualTime, getNextSlot, getSlotState } from '../slotTimes.js';
import { SLOT_LABELS } from '../slots.js';

function describe(recorded, hour) {
  const slot = getNextSlot(recorded, hour);
  if (!slot) return ['All 4 recorded today', 'Nothing is left for today.'];
  const isUpcoming = getSlotState(slot, { isToday: true, hour }) === 'upcoming';
  // The reminders will put the time of the person's reminder in this line.
  return [`Next: ${SLOT_LABELS[slot]}`, isUpcoming ? describeUsualTime(slot) : 'Not recorded yet'];
}

// The next reading of today. While another day is on the page, it only says where to find it.
// readings is that of today, and undefined while it is not known.
export default function NextReading({ readings, hour, isToday }) {
  let [title, note] = ['Next reading', '\u00a0'];
  if (!isToday) [title, note] = ['Another day is shown', 'Choose Today to see what is next.'];
  else if (readings) [title, note] = describe(readings.map((reading) => reading.slot), hour);

  return (
    <p className="mt-auto flex min-h-10 flex-wrap items-center gap-x-2 rounded-xl bg-gold px-3 py-1.5 max-sm:text-sm">
      <strong>{title}</strong>
      <span>{note}</span>
    </p>
  );
}
