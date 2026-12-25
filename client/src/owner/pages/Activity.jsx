import ActivityFilters from '../ActivityFilters.jsx';
import { activityQuery } from '../activityQuery.js';
import DataTable from '../DataTable.jsx';
import { describeDetail, describeEvent, isTrouble } from '../eventWords.js';
import { useFilters } from '../useFilters.js';
import { describeDevice, formatWhen } from '../format.js';
import OwnerPage, { Empty, ShowMore, Waiting } from '../OwnerPage.jsx';
import PersonLink from '../PersonLink.jsx';
import { useOwner, useOwnerList } from '../useOwner.js';

// The owner is not in the list of users, so there is no page to link to.
function showPerson(event) {
  if (!event.userId) return 'Nobody known';
  if (event.isOwner) return 'The owner';
  return <PersonLink id={event.userId} name={event.userName} />;
}

export default function Activity() {
  const { timeZone } = useOwner();
  const { params } = useFilters();
  const isFiltered = ['kind', 'days', 'device'].some((name) => params.get(name));
  const list = useOwnerList(
    activityQuery(params),
    'events',
    (events) => `before=${events.at(-1).id}`
  );
  const columns = [
    {
      label: 'What',
      show: (event) => (
        <span className={isTrouble(event.name) ? 'font-semibold text-danger' : ''}>
          {describeEvent(event.name)}
        </span>
      ),
    },
    { label: 'About', isPlain: true, show: (event) => describeDetail(event.detail) },
    {
      label: 'Person',
      show: showPerson,
    },
    { label: 'Device', isPlain: true, show: (event) => describeDevice(event) },
    { label: 'When', isPlain: true, show: (event) => formatWhen(event.at, timeZone) },
  ];

  return (
    <OwnerPage
      title="Activity"
      about="The newest entries of everyone. Use of the app is there only for people who share it. Choose a person to see their visits."
      onRefresh={list.reload}
    >
      <ActivityFilters />
      {!list.items && <Waiting error={list.error} onRetry={list.reload} />}
      {list.items?.length === 0 && (
        <Empty>
          {isFiltered
            ? 'Nothing matches these filters.'
            : 'No activity yet. It starts when someone uses Sweety.'}
        </Empty>
      )}
      {list.items?.length > 0 && <DataTable label="Activity" columns={columns} rows={list.items} />}
      <ShowMore list={list} />
    </OwnerPage>
  );
}
