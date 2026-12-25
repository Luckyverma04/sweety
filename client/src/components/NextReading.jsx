import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import {
  describeUsualTime,
  formatClock,
  getNextSlot,
  getSlotState,
  getUsualTimes,
} from '../slotTimes.js';
import { SLOT_LABELS } from '../slots.js';

function describe(recorded, hour, reminderSlots) {
  const times = getUsualTimes(reminderSlots);
  const slot = getNextSlot(recorded, hour, times);
  if (!slot) return { title: 'All 4 recorded today', note: 'Nothing is left for today.' };

  const title = `Next: ${SLOT_LABELS[slot]}`;
  const reminder = reminderSlots?.[slot].isOn ? reminderSlots[slot].time : undefined;
  if (getSlotState(slot, { isToday: true, hour, times }) !== 'upcoming') {
    return { title, note: 'Not recorded yet', canRemind: !reminder };
  }
  const note = reminder ? `Reminder at ${formatClock(reminder)}` : describeUsualTime(slot, times);
  return { title, note, canRemind: !reminder };
}

// The next reading of today, with the time of its reminder or a way to set one. While another day is
// on the page, it only says where to find it. readings is that of today, and undefined while it is
// not known.
export default function NextReading({ readings, hour, isToday }) {
  const { user, reminderSlots } = useAuth();
  let next = { title: 'Next reading', note: '\u00a0' };
  if (!isToday) {
    next = { title: 'Another day is shown', note: 'Choose Today for the next reading.' };
  } else if (readings) {
    next = describe(readings.map((reading) => reading.slot), hour, reminderSlots);
  }

  return (
    <div className="mt-auto flex min-h-16 items-center justify-between gap-3 rounded-xl bg-gold px-3 py-2">
      <p>
        <strong className="block">{next.title}</strong>
        <span>{next.note}</span>
      </p>
      {next.canRemind && !user.isOwner && (
        <Link
          className="inline-flex min-h-11 max-w-28 shrink-0 items-center text-right leading-5 font-semibold underline underline-offset-4"
          to="/settings#reminders"
        >
          Set a reminder
        </Link>
      )}
    </div>
  );
}
