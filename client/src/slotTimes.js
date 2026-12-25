import { SLOTS } from './slots.js';

// When a reading is usually taken, in minutes after midnight. They only say "Upcoming" and never
// block anything. The times of a person's reminders take their place.
const USUAL_TIMES = {
  morning_fasting: 7 * 60,
  after_breakfast: 9 * 60 + 30,
  after_lunch: 14 * 60,
  after_dinner: 21 * 60,
};

// 14:00 becomes 840.
function toMinutes(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

// reminderSlots is what /me says while reminders are on: { slot: { isOn, time } }.
export function getUsualTimes(reminderSlots) {
  const own = Object.entries(reminderSlots ?? {})
    .filter(([, chosen]) => chosen.isOn)
    .map(([slot, chosen]) => [slot, toMinutes(chosen.time)]);
  return { ...USUAL_TIMES, ...Object.fromEntries(own) };
}

// 840 becomes 2:00 PM.
function formatTime(minutes) {
  const hour = Math.floor(minutes / 60);
  const twelve = hour % 12 || 12;
  return `${twelve}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

// 14:00 becomes 2:00 PM.
export function formatClock(time) {
  return formatTime(toMinutes(time));
}

export function describeUsualTime(slot, times = USUAL_TIMES) {
  return `Usually around ${formatTime(times[slot])}`;
}

// 'recorded', 'upcoming' or 'missing'. Only today has upcoming slots. hour is the hour now, as the
// server sends it; an older server sends none.
export function getSlotState(slot, { isRecorded, isToday, hour, times = USUAL_TIMES }) {
  if (isRecorded) return 'recorded';
  const isEarly = hour !== null && hour !== undefined && hour < Math.floor(times[slot] / 60);
  return isToday && isEarly ? 'upcoming' : 'missing';
}

// The slot of today to measure next: the first one still to come, or else the first one without a
// reading. Nothing when all are recorded.
export function getNextSlot(recorded, hour, times) {
  const open = SLOTS.filter((slot) => !recorded.includes(slot));
  const toCome = open.find(
    (slot) => getSlotState(slot, { isToday: true, hour, times }) === 'upcoming'
  );
  return toCome ?? open[0];
}
