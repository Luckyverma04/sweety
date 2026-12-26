import ActivityFilters from './ActivityFilters.jsx';
import { activityQuery } from './activityQuery.js';
import { useFilters } from './useFilters.js';
import { Empty, ShowMore, Waiting } from './OwnerPage.jsx';
import Timeline from './Timeline.jsx';
import { useOwnerList } from './useOwner.js';

// The timeline on the page of one person.
export default function PersonActivity({ user }) {
  const { params } = useFilters();
  const list = useOwnerList(
    activityQuery(params, user.id),
    'events',
    (events) => `before=${events.at(-1).id}`
  );

  return (
    <section aria-labelledby="activity">
      <h2 className="mb-3 text-xl font-semibold" id="activity">
        Activity
      </h2>
      {user.sharesUsage !== 'yes' && (
        <p className="mb-3 text-ink-soft">
          {user.sharesUsage === 'asked again'
            ? 'This person has not said yes to what is counted now, so no usage is added.'
            : 'This person does not share usage. You see only logins and other security entries.'}
        </p>
      )}
      <ActivityFilters />
      {!list.items && <Waiting error={list.error} onRetry={list.reload} />}
      {list.items?.length === 0 && <Empty>Nothing in this period.</Empty>}
      {list.items?.length > 0 && <Timeline events={list.items} />}
      <ShowMore list={list} />
      <p className="mt-4 text-ink-soft">
        You see what was done, never a glucose value, a reading’s date or its time of day. The time
        of an entry is when it was done in the app.
      </p>
    </section>
  );
}
