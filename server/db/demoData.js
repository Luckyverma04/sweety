// Invented people and what they did in the last 90 days, for the demo of the Control Center only.
import { USAGE_VERSION } from '../src/utils/usageConsent.js';

const DAY = 24 * 60 * 60 * 1000;
const FIRST = ['Asha', 'Ravi', 'Meena', 'Kiran', 'Divya', 'Arjun', 'Lata', 'Vikram', 'Nisha', 'Sunil'];
const LAST = ['Rao', 'Iyer', 'Shah', 'Nair', 'Das', 'Menon'];
const DEVICES = [
  ['chrome', 'android', 'phone'],
  ['safari', 'ios', 'phone'],
  ['chrome', 'windows', 'computer'],
  ['safari', 'macos', 'computer'],
  ['firefox', 'linux', 'computer'],
];
// What one visit can hold, in order.
const VISIT = [
  ['usage', 'page_viewed', 'dashboard'],
  ['usage', 'page_viewed', 'readings'],
  ['usage', 'reading_form_opened'],
  ['usage', 'reading_added'],
  ['usage', 'page_viewed', 'report_daily'],
  ['usage', 'report_viewed', 'daily'],
  ['usage', 'page_viewed', 'report_monthly'],
  ['usage', 'report_viewed', 'monthly'],
  ['usage', 'csv_exported', 'monthly'],
  ['usage', 'page_viewed', 'settings'],
  ['usage', 'theme_changed', 'dark'],
];
// A form that is opened again and closed without saving, at the end of some visits.
const LEFT_FORM = [
  ['usage', 'reading_form_opened'],
  ['usage', 'reading_form_closed'],
];
// What was not counted yet for a yes from before the list grew.
const NEW_SINCE_THEN = ['reading_form_opened', 'reading_form_closed', 'theme_changed', 'settings'];
const ROUTES = [
  ['GET /api/auth/me', 0.99],
  ['POST /api/auth/login', 0.7],
  ['GET /api/readings', 0.97],
  ['POST /api/readings', 0.93],
  ['GET /api/reports/monthly', 0.82],
];
const MESSAGES = [
  ['idea', 'A reminder in the evening would help me.'],
  ['problem', 'The calendar is hard to read on my old phone.'],
  ['other', 'Thank you, it is simple to use.'],
  ['problem', 'The report did not print on one page.'],
  ['idea', 'Please add Hindi.'],
];

// A generator with a fixed start, so that every demo looks the same.
let seed = 7;
function chance() {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
}
const messageTime = (index) => ago((5 - index) * DAY);
const pick = (list) => list[Math.floor(chance() * list.length)];
const ago = (ms) => new Date(Date.now() - ms);

function insert(pool, table, rows) {
  const columns = Object.keys(rows[0]).join(', ');
  return pool.query(
    `INSERT INTO ${table} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::${table}, $1)`,
    [JSON.stringify(rows)]
  );
}

// 60 people, joined over 90 days. 48 said yes, 6 of them before Sweety counted more, 6 said no and
// 6 were not asked.
async function addPeople(pool) {
  const people = Array.from({ length: 60 }, (unused, index) => ({
    name: `${FIRST[index % 10]} ${LAST[index % 6]}`,
    email: `${FIRST[index % 10].toLowerCase()}${index}@example.com`,
    // No password fits this, so nobody can log in as an invented person.
    password_hash: 'invented',
    created_at: ago(index < 4 ? index * DAY : (index / 60) * 90 * DAY),
    shares_usage: index % 10 === 9 ? null : index % 10 !== 8,
    usage_version: index % 10 < 8 && index % 10 !== 7 ? USAGE_VERSION : null,
  }));
  await insert(pool, 'users', people);
  const { rows } = await pool.query(
    "SELECT id, created_at, shares_usage, usage_version FROM users WHERE role = 'USER' ORDER BY id"
  );
  return rows;
}

function visitsOf(person, index) {
  const [browser, system, device] = DEVICES[index % DEVICES.length];
  const event = (at, [kind, name, detail = null]) => ({
    at, kind, name, detail, user_id: person.id, browser, system, device,
  });
  const events = [];
  const age = Math.floor((Date.now() - person.created_at) / DAY);
  for (let day = 0; day <= age; day += 1) {
    if (chance() > 0.3) continue;
    let time = Date.now() - day * DAY - chance() * 10 * 60 * 60 * 1000 - 60 * 60 * 1000;
    events.push(event(new Date(time), ['account', 'logged_in']));
    if (!person.shares_usage) continue;
    const steps = VISIT.slice(0, 2 + Math.floor(chance() * 10));
    if (chance() < 0.25) steps.push(...LEFT_FORM);
    const counted = steps.filter(
      ([, name, detail]) =>
        person.usage_version || !(NEW_SINCE_THEN.includes(name) || NEW_SINCE_THEN.includes(detail))
    );
    for (const step of counted) {
      time += 20_000 + chance() * 150_000;
      events.push(event(new Date(time), step));
    }
    if (chance() < 0.02) events.push(event(new Date(time + 5000), ['usage', 'page_error', 'type_error']));
    if (chance() < 0.2) events.push(event(new Date(time), ['usage', 'app_opened', pick(['under_two_seconds', 'under_two_seconds', 'under_five_seconds', 'slower'])]));
  }
  return events;
}

async function addEvents(pool, people) {
  const events = people.flatMap(visitsOf);
  const unknown = { browser: 'other', system: 'other', device: 'computer', detail: null };
  for (let tries = 0; tries < 10; tries += 1) {
    events.push({ ...unknown, at: ago(tries * 60_000 + DAY / 24), kind: 'account', name: 'login_failed', user_id: people[3].id });
  }
  events.push({ ...unknown, at: ago(DAY / 24), kind: 'account', name: 'limit_reached', detail: 'login', user_id: null });
  events.push({ ...unknown, at: ago(3 * DAY), kind: 'account', name: 'code_refused', detail: 'register', user_id: null });
  // Every account was confirmed by email, and who shares use was noted when they sent a message.
  people.forEach((person) => {
    events.push({ ...unknown, at: person.created_at, kind: 'account', name: 'email_verified', user_id: person.id });
  });
  MESSAGES.forEach((message, index) => {
    const person = people[index * 7];
    if (person.shares_usage) {
      events.push({ ...unknown, at: messageTime(index), kind: 'usage', name: 'feedback_sent', user_id: person.id });
    }
  });
  // Ids grow with time, as when the server writes them.
  events.sort((a, b) => a.at - b.at);
  await insert(pool, 'events', events);
}

async function addLogins(pool, people) {
  const logins = people.slice(0, 14).map((person, index) => {
    const [browser, system, device] = DEVICES[index % DEVICES.length];
    return {
      login_id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      user_id: person.id,
      password_version: 0,
      started_at: ago((index + 1) * 0.3 * DAY),
      seen_at: ago(index * 20 * 60_000),
      expires_at: new Date(Date.now() + 5 * DAY),
      browser, system, device,
    };
  });
  await insert(pool, 'logins', logins);
}

async function addSystemNumbers(pool) {
  const emails = Array.from({ length: 200 }, (unused, index) => ({
    at: ago(index * 0.14 * DAY + 60_000),
    purpose: pick(['verify', 'verify', 'reset', 'password_changed']),
    result: index < 3 ? 'refused' : 'sent',
    reason: index < 3 ? 'unauthorized' : null,
    took_ms: 200 + Math.floor(chance() * 600),
  }));
  await insert(pool, 'email_log', emails);
  const stats = [];
  for (let hour = 0; hour < 30 * 24; hour += 6) {
    const start = new Date(Math.floor(ago(hour * 3_600_000) / 3_600_000) * 3_600_000);
    for (const [route, fast] of ROUTES) {
      const requests = 20 + Math.floor(chance() * 60);
      stats.push({
        hour: start, route, requests, refused: Math.floor(chance() * 3), failures: 0,
        under_100: Math.floor(requests * fast * 0.8), under_300: Math.floor(requests * fast), under_1000: requests,
      });
    }
  }
  await insert(pool, 'request_stats', stats);
  await insert(pool, 'server_errors', [
    { route: 'GET /api/reports/monthly', type: 'DatabaseError', place: 'services/reports.js:31', first_at: ago(5 * DAY), last_at: ago(DAY / 8), times: 3 },
  ]);
}

async function addOwnersWork(pool, people) {
  const messages = MESSAGES.map(([topic, message], index) => ({
    at: messageTime(index),
    user_id: people[index * 7].id,
    topic,
    message,
    is_done: index < 3,
  }));
  await insert(pool, 'feedback', messages);
  await insert(pool, 'audit_log', [
    { at: ago(2 * DAY), action: 'console_opened', user_id: null, detail: 'code' },
    { at: ago(DAY), action: 'sessions_ended', user_id: people[5].id, detail: null },
  ]);
}

export async function fillWithInventedData(pool) {
  const people = await addPeople(pool);
  await addEvents(pool, people);
  await addLogins(pool, people);
  await addSystemNumbers(pool);
  await addOwnersWork(pool, people);
}
