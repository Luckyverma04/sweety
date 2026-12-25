import { EVENTS } from './eventList.js';

// Turns the entries of one person into visits and counts. No database here, so that every rule can
// be read and tested by itself. A count of something that nothing was seen of is null, never 0:
// "not observed" is not the same as "did not happen".

// Entries with less than 30 minutes between them are one visit.
const GAP = 30 * 60 * 1000;
// The most entries of one range that are counted, so that an answer stays quick.
export const MOST_ENTRIES = 20_000;
// A visit can hold hundreds of entries. Only so many are sent.
const MOST_STEPS = 200;

const seen = (count) => count || null;
const seconds = (from, to) => Math.round((to - from) / 1000);
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
const sumOrNull = (numbers) => (numbers.length ? sum(numbers) : null);

// What a page tells comes from the browser. Everything else the server saw itself.
const sourceOf = (name) => (EVENTS[name]?.fromBrowser ? 'browser' : 'confirmed');

// entries are oldest first, and so are the visits. at is in milliseconds.
export function toVisits(entries) {
  const visits = [];
  for (const entry of entries) {
    const visit = visits.at(-1);
    if (visit && entry.at - visit.at(-1).at < GAP) visit.push(entry);
    else visits.push([entry]);
  }
  return visits;
}

// How long a page was open is not measured. It is estimated as the time to the next page or the log
// out, at most 30 minutes. What happens on the page meanwhile does not end it. The last page of a
// visit has no such end, so its time is not known.
function estimatePageTimes(visit) {
  const times = new Map();
  let open = null;
  for (const entry of visit) {
    if (entry.name !== 'page_viewed' && entry.name !== 'logged_out') continue;
    if (open) times.set(open.id, Math.min(seconds(open.at, entry.at), GAP / 1000));
    open = entry.name === 'page_viewed' ? entry : null;
  }
  return times;
}

const count = (entries, ...names) => entries.filter((entry) => names.includes(entry.name)).length;
const SAVED = ['reading_added', 'reading_changed'];

function listDevices(visit) {
  const words = visit.map(({ browser, system, device }) => ({ browser, system, device }));
  return [...new Map(words.map((one) => [Object.values(one).join(), one])).values()];
}

// startedEarlier: the start was not read. So it is not known whether this was a return, and the first
// page that was read is not the one the visit started on.
function describeVisit(visit, firstEntryAt, startedEarlier) {
  const times = estimatePageTimes(visit);
  const pages = visit
    .filter((entry) => entry.name === 'page_viewed')
    .map((entry) => ({ page: entry.detail, estimatedSeconds: times.get(entry.id) ?? null }));
  const first = visit[0];
  const last = visit.at(-1);
  const steps = visit.slice(0, MOST_STEPS).map(({ id, at, name, detail }) => ({
    id,
    at: new Date(at).toISOString(),
    name,
    detail,
    source: sourceOf(name),
    ...(name === 'page_viewed' && { estimatedSeconds: times.get(id) ?? null }),
  }));
  return {
    id: first.id,
    day: first.day,
    startedAt: new Date(first.at).toISOString(),
    endedAt: new Date(last.at).toISOString(),
    estimatedSeconds: visit.length > 1 ? seconds(first.at, last.at) : null,
    // Whether an earlier visit is still held. Older entries may have been deleted.
    isReturn: !startedEarlier && first.at > firstEntryAt,
    startedEarlier,
    devices: listDevices(visit),
    entryPage: startedEarlier ? null : (pages[0]?.page ?? null),
    exitPage: pages.at(-1)?.page ?? null,
    pages,
    // The reading form was opened, and no save followed in this visit.
    isFormLeft:
      visit.findLastIndex((entry) => entry.name === 'reading_form_opened') >
      visit.findLastIndex((entry) => SAVED.includes(entry.name)),
    steps,
    moreSteps: visit.length - steps.length,
  };
}

// How often each value comes up, the most frequent first.
function tally(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

// From one page to the next, within a visit.
function countFlow(visits) {
  const moves = visits.flatMap(({ pages }) =>
    pages.slice(1).map((next, index) => `${pages[index].page} ${next.page}`)
  );
  return tally(moves).map(([move, times]) => {
    const [from, to] = move.split(' ');
    return { from, to, times };
  });
}

const countPages = (visits, side) =>
  tally(visits.map((visit) => visit[side]).filter(Boolean)).map(([page, times]) => ({
    page,
    times,
  }));

function describePages(visits) {
  const views = visits.flatMap((visit) => visit.pages);
  return tally(views.map((view) => view.page)).map(([page, times]) => {
    const known = views
      .filter((view) => view.page === page && view.estimatedSeconds !== null)
      .map((view) => view.estimatedSeconds);
    return { page, views: times, estimatedSeconds: sumOrNull(known), timedViews: known.length };
  });
}

// opened is what shows that someone started, completed what shows that it was done. Each with where
// it comes from. A feature without one of the two has no way to see it.
function describeFeatures(entries) {
  const how = (source, times) => ({ source, times: seen(times) });
  const confirmed = (...names) => how('confirmed', count(entries, ...names));
  const browser = (...names) => how('browser', count(entries, ...names));
  const reportPages = entries.filter(
    (entry) => entry.name === 'page_viewed' && entry.detail.startsWith('report_')
  ).length;
  return [
    {
      feature: 'reading_form',
      opened: browser('reading_form_opened'),
      completed: confirmed(...SAVED),
      closedUnsaved: browser('reading_form_closed'),
    },
    { feature: 'reading_delete', completed: confirmed('reading_deleted') },
    {
      feature: 'reports',
      opened: how('browser', reportPages),
      completed: confirmed('report_viewed'),
    },
    { feature: 'csv_export', completed: browser('csv_exported') },
    { feature: 'feedback', completed: confirmed('feedback_sent') },
    { feature: 'theme', completed: browser('theme_changed') },
  ].map((one) => ({ ...one, isObserved: Boolean(one.opened?.times || one.completed.times) }));
}

// entries are oldest first, of one person, from the day before the range to the day after, so that
// a visit over midnight is whole. A visit belongs to the day on which it started.
export function describeJourney(entries, { from, to, firstEntryAt, isCut }) {
  const isInRange = (day) => day >= from && day <= to;
  // A failed login can be anyone who knows the address, so it is no part of this person's visits.
  const own = entries.filter((entry) => entry.name !== 'login_failed');
  const all = toVisits(own);
  // When older entries were not read, the oldest visit may lack its start, so it is left out. A
  // visit that is the only one stays: without it the answer would say that there was none.
  const isOnlyAndCut = isCut && all.length === 1;
  if (isCut && all.length > 1) all.shift();
  const kept = all.filter((visit) => isInRange(visit[0].day));
  const visits = kept.map((visit) => describeVisit(visit, firstEntryAt, isOnlyAndCut));
  const features = describeFeatures(kept.flat());
  const failed = entries.filter((entry) => entry.name === 'login_failed' && isInRange(entry.day));
  const lengths = visits.map((visit) => visit.estimatedSeconds).filter((length) => length !== null);
  return {
    summary: {
      visits: seen(visits.length),
      activeDays: seen(new Set(visits.map((visit) => visit.day)).size),
      returnVisits: seen(visits.filter((visit) => visit.isReturn).length),
      pageViews: seen(sum(visits.map((visit) => visit.pages.length))),
      estimatedSeconds: sumOrNull(lengths),
      visitsWithFormLeft: seen(visits.filter((visit) => visit.isFormLeft).length),
      featuresObserved: features.filter((one) => one.isObserved).length,
      failedLogins: seen(failed.length),
    },
    features,
    flow: countFlow(visits),
    entryPages: countPages(visits, 'entryPage'),
    exitPages: countPages(visits, 'exitPage'),
    pages: describePages(visits),
    // Newest first. A very long visit is cut short here, after everything was counted.
    visits: visits.reverse().map((visit) => ({ ...visit, pages: visit.pages.slice(0, MOST_STEPS) })),
  };
}
