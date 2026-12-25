import { getToday } from './dates.js';
import { SLOTS } from './slots.js';

// When a reminder is due. No database here, so every case of the clock can be tested.

const HALF_HOUR = 30 * 60_000;
const DAY = 48 * HALF_HOUR;
// A reminder that is later than this is not sent any more.
export const LATEST = 4 * HALF_HOUR;

// "00:00" to "23:30".
export const TIMES = Array.from({ length: 48 }, (_, i) => {
  const hour = String(Math.floor(i / 2)).padStart(2, '0');
  return `${hour}:${i % 2 ? '30' : '00'}`;
});

// Suggestions, not medical advice.
const SUGGESTED = ['07:00', '09:30', '14:00', '21:00'];
export const DEFAULT_SLOTS = Object.fromEntries(
  SLOTS.map((slot, i) => [slot, { isOn: true, time: SUGGESTED[i] }])
);

const formats = new Map();

function getFormat(zone) {
  if (!formats.has(zone)) {
    const format = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formats.set(zone, format);
  }
  return formats.get(zone);
}

// How far the clocks of a zone are ahead of UTC at this instant.
function offsetAt(instant, zone) {
  const parts = getFormat(zone).formatToParts(instant);
  const at = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const wall = Date.UTC(at.year, at.month - 1, at.day, at.hour, at.minute, at.second);
  return wall - instant;
}

// 14:00, as the clocks of a zone show this instant.
export function clockOf(instant, zone) {
  const parts = getFormat(zone).formatToParts(instant);
  const at = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${at.hour}:${at.minute}`;
}

// The instant at which the clocks of a zone show this date and time. When the clocks go back, a time
// comes twice, and the first one counts. When they go forward, a time is skipped, and it counts as
// the time that much later.
export function instantOf(date, time, zone) {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const [before, after] = [wall - DAY, wall + DAY].map((near) => wall - offsetAt(near, zone));
  const right = [before, after].filter((instant) => instant + offsetAt(instant, zone) === wall);
  return new Date(right.length > 0 ? Math.min(...right) : before);
}

// Every time of a zone whose reminder is due now: not later than LATEST, also across midnight. With
// isCatchUp, for someone who opens the app, also everything earlier today.
export function findDueTimes(zone, now, { isCatchUp = false } = {}) {
  const today = getToday(now, zone);
  const dates = new Set([getToday(new Date(now - LATEST), zone), today]);
  return [...dates]
    .flatMap((date) =>
      TIMES.map((time) => ({ zone, date, time, due_at: instantOf(date, time, zone) }))
    )
    .filter(
      ({ date, due_at }) =>
        due_at <= now && (now - due_at <= LATEST || (isCatchUp && date === today))
    );
}
