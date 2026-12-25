import { isTimeZone } from './dates.js';
import { check } from './httpError.js';
import { TIMES } from './reminderTimes.js';
import { SLOTS } from './slots.js';

function checkOnOff(value, field) {
  check(typeof value === 'boolean', field, 'Please choose on or off.');
}

// The whole of the settings, as the page shows them. An empty time zone means the server's.
export function validateReminders(body) {
  const { isOn, byEmail, timeZone, slots } = body ?? {};
  checkOnOff(isOn, 'isOn');
  checkOnOff(byEmail, 'byEmail');
  const isEmpty = timeZone === null || timeZone === '';
  check(isEmpty || isTimeZone(timeZone), 'timeZone', 'Please choose a valid time zone.');

  const chosen = SLOTS.map((slot) => {
    const { isOn: isSlotOn, time } = slots?.[slot] ?? {};
    checkOnOff(isSlotOn, slot);
    check(TIMES.includes(time), slot, 'Please choose a time in steps of 30 minutes.');
    return [slot, { isOn: isSlotOn, time }];
  });
  return { isOn, byEmail, timeZone: isEmpty ? null : timeZone, slots: Object.fromEntries(chosen) };
}
