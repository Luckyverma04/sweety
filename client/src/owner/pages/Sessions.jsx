import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import ConfirmAction from '../ConfirmAction.jsx';
import DataTable from '../DataTable.jsx';
import { describeDevice, formatWhen } from '../format.js';
import { ownerApi } from '../ownerApi.js';
import OwnerPage, { Empty, ShowMore, Waiting } from '../OwnerPage.jsx';
import PersonLink from '../PersonLink.jsx';
import { useOwner, useOwnerList } from '../useOwner.js';

export default function Sessions() {
  const { timeZone } = useOwner();
  const { notify } = useOutletContext();
  const [params] = useSearchParams();
  const person = params.get('user');
  const list = useOwnerList(
    `/sessions${person ? `?user=${encodeURIComponent(person)}` : ''}`,
    'sessions',
    (sessions) => `skip=${sessions.length}`
  );

  async function end(session) {
    await ownerApi(`/sessions/${session.id}/end`, { method: 'POST' });
    list.reload();
    notify('The session has ended.');
  }

  const columns = [
    { label: 'Person', show: (row) => <PersonLink id={row.userId} name={row.name} /> },
    { label: 'Device', isPlain: true, show: (row) => describeDevice(row) },
    { label: 'Started', show: (row) => formatWhen(row.startedAt, timeZone) },
    { label: 'Last seen', show: (row) => formatWhen(row.seenAt, timeZone) },
    {
      label: 'Action',
      isPlain: true,
      show: (row) => (
        <ConfirmAction
          trigger="End"
          name={`End the session of ${row.name}, ${describeDevice(row)}`}
          title={`End this session of ${row.name}?`}
          description={`${describeDevice(row)}, started ${formatWhen(row.startedAt, timeZone)}.`}
          actionLabel="End session"
          run={() => end(row)}
        />
      ),
    },
  ];

  return (
    <OwnerPage
      title="Sessions"
      about="Who is logged in now. A login lasts 7 days, and the last use is noted every few minutes."
      onRefresh={list.reload}
      actions={
        person && (
          <Link className="inline-flex min-h-11 items-center text-accent underline underline-offset-4" to="/owner/sessions">
            Show everyone
          </Link>
        )
      }
    >
      {!list.items && <Waiting error={list.error} onRetry={list.reload} />}
      {list.items?.length === 0 && (
        <Empty>{person ? 'This person is not logged in.' : 'Nobody is logged in.'}</Empty>
      )}
      {list.items?.length > 0 && <DataTable label="Sessions" columns={columns} rows={list.items} />}
      <ShowMore list={list} />
      <p className="mt-4 max-w-160 text-ink-soft">
        Logins from before there was an owner are not listed, for up to 7 days. The owner’s own are
        not listed either.
      </p>
    </OwnerPage>
  );
}
