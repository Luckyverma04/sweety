import JourneyDates from './JourneyDates.jsx';
import JourneyFlow from './JourneyFlow.jsx';
import JourneySummary from './JourneySummary.jsx';
import JourneyVisits from './JourneyVisits.jsx';
import { describeCollection } from './journeyWords.js';
import { Empty, ShowMore, Waiting } from './OwnerPage.jsx';
import { useFilters } from './useFilters.js';
import { useOwnerList } from './useOwner.js';

function journeyPath(userId, params) {
  const query = new URLSearchParams();
  for (const name of ['from', 'to']) {
    if (params.get(name)) query.set(name, params.get(name));
  }
  const path = `/users/${userId}/journey`;
  return query.size > 0 ? `${path}?${query}` : path;
}

// The visits of one person in a range of days, on their page.
export default function PersonJourney({ user }) {
  const { params } = useFilters();
  const list = useOwnerList(
    journeyPath(user.id, params),
    'visits',
    (visits) => `before=${visits.at(-1).id}`
  );
  const journey = list.data;
  const notice = journey && describeCollection(journey.usage);

  return (
    <section aria-labelledby="journey">
      <h2 className="mb-3 text-xl font-semibold" id="journey">
        Journey
      </h2>
      <JourneyDates from={journey?.from} to={journey?.to} />
      {!journey && <Waiting error={list.error} onRetry={list.reload} />}
      {journey && (
        <>
          {notice && (
            <p className="mb-5 rounded-2xl border border-line bg-quiet p-4">
              {notice} Security entries are kept and shown as before.
            </p>
          )}
          {journey.isCut && (
            <p className="mb-5 font-semibold">Only the newest entries of these days are counted.</p>
          )}
          {list.items.length === 0 && (
            <Empty>
              No visit observed in these days.
              {journey.summary.failedLogins !== null &&
                ` Failed logins with this address: ${journey.summary.failedLogins} (confirmed).`}
            </Empty>
          )}
          {list.items.length > 0 && (
            <>
              <JourneySummary journey={journey} />
              <JourneyFlow flow={journey.flow} />
              <h3 className="mb-3 text-lg font-semibold">Visits, the newest first</h3>
              <JourneyVisits visits={list.items} />
              <ShowMore list={list} />
            </>
          )}
        </>
      )}
      <p className="mt-4 text-ink-soft">
        “Confirmed” is what the server did itself. “Reported by the browser” is what a page told it,
        which can get lost. “Estimated” times are worked out from when entries arrived: a visit ends
        after 30 quiet minutes, and the time on a page lasts until the next page or log out. “Not
        observed” does not mean that it did not happen.
      </p>
    </section>
  );
}
