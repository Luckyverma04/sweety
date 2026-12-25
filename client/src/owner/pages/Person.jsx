import { Link, useParams } from 'react-router-dom';
import { formatDate, formatWhen } from '../format.js';
import OwnerPage, { Waiting } from '../OwnerPage.jsx';
import PersonActions from '../PersonActions.jsx';
import PersonActivity from '../PersonActivity.jsx';
import PersonJourney from '../PersonJourney.jsx';
import Tabs from '../Tabs.jsx';
import { useFilters } from '../useFilters.js';
import { useOwner, useOwnerData } from '../useOwner.js';
import UserStatus from '../UserStatus.jsx';

function Fact({ name, children }) {
  return (
    <div className="flex gap-2">
      <dt className="text-ink-soft">{name}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

const TABS = [
  ['', 'Activity'],
  ['journey', 'Journey'],
];

export default function Person() {
  const { id } = useParams();
  const tab = useFilters().params.get('tab');
  const { timeZone } = useOwner();
  const person = useOwnerData(`/users/${encodeURIComponent(id)}`);
  const sessions = useOwnerData(`/sessions?user=${encodeURIComponent(id)}`);
  const user = person.data?.user;
  const open = sessions.data && `${sessions.data.sessions.length}${sessions.data.hasMore ? '+' : ''}`;

  function reload() {
    person.reload();
    sessions.reload();
  }

  return (
    <OwnerPage
      title={user?.name ?? 'Person'}
      about={user && `User ${user.id}, ${user.email}`}
      onRefresh={reload}
    >
      {!user && <Waiting error={person.error} onRetry={person.reload} lines={3} />}
      {user && (
        <>
          <dl className="mb-5 flex flex-wrap gap-x-7 gap-y-2">
            <Fact name="Joined">{formatDate(user.createdAt, timeZone)}</Fact>
            <Fact name="Last active">
              {user.lastActiveAt ? formatWhen(user.lastActiveAt, timeZone) : 'not known'}
            </Fact>
            <Fact name="Shares usage">{user.sharesUsage}</Fact>
            <Fact name="Status">
              <UserStatus status={user.status} />
            </Fact>
            <Fact name="Open sessions">
              <Link className="text-accent underline underline-offset-4" to={`/owner/sessions?user=${user.id}`}>
                {open ?? '…'}
              </Link>
            </Fact>
          </dl>
          {!user.lastActiveAt && (
            <p className="mb-5 text-ink-soft">
              “Last active” is known only while a login is open: it ends after 7 days, or with Log
              out.
            </p>
          )}
          <PersonActions user={user} onChange={reload} />
          <div>
            <Tabs label="Views of this person" path={`/owner/users/${user.id}`} tabs={TABS} />
          </div>
          {tab === 'journey' ? <PersonJourney user={user} /> : <PersonActivity user={user} />}
        </>
      )}
    </OwnerPage>
  );
}
