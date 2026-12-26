import { SLOTS } from './slots.js';

// When a reading is usually taken, in minutes after midnight. They only say "Upcoming" and never
// block anything. The reminders will put the person's own times here.
const USUAL_TIMES = {
  morning_fasting: 7 * 60,
  after_breakfast: 9 * 60 + 30,
  after_lunch: 14 * 60,
  after_dinner: 21 * 60,
};

// 840 becomes 2:00 PM.
function formatTime(minutes) {
  const hour = Math.floor(minutes / 60);
  const twelve = hour % 12 || 12;
  return `${twelve}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function describeUsualTime(slot) {
  return `Usually around ${formatTime(USUAL_TIMES[slot])}`;
}

// 'recorded', 'upcoming' or 'missing'. Only today has upcoming slots. hour is the hour now, as the
// server sends it; an older server sends none.
export function getSlotState(slot, { isRecorded, isToday, hour }) {
  if (isRecorded) return 'recorded';
  const isEarly = hour !== null && hour !== undefined && hour < Math.floor(USUAL_TIMES[slot] / 60);
  return isToday && isEarly ? 'upcoming' : 'missing';
}

// The slot of today to measure next: the first one still to come, or else the first one without a
// reading. Nothing when all are recorded.
export function getNextSlot(recorded, hour) {
  const open = SLOTS.filter((slot) => !recorded.includes(slot));
  const toCome = open.find(
    (slot) => getSlotState(slot, { isToday: true, hour }) === 'upcoming'
  );
  return toCome ?? open[0];
}
