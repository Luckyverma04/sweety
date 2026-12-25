import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { buttonClass } from '../../components/buttonClass.js';
import FormField from '../../components/FormField.jsx';
import DataTable from '../DataTable.jsx';
import { formatDate, formatWhen } from '../format.js';
import OwnerPage, { Empty, ShowMore, Waiting } from '../OwnerPage.jsx';
import PersonLink from '../PersonLink.jsx';
import { useOwner, useOwnerList } from '../useOwner.js';
import UserStatus from '../UserStatus.jsx';

// The search and the two choices are in the address, so Back and a reload keep them.
function Filters({ params, onChange }) {
  function handleSearch(event) {
    event.preventDefault();
    onChange('search', new FormData(event.currentTarget).get('search').trim());
  }

  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <form className="flex min-w-0 flex-1 basis-64 items-end gap-2" role="search" onSubmit={handleSearch}>
        <div className="min-w-0 flex-1">
          <FormField
            key={params.get('search')}
            label="Name, or a whole email address"
            name="search"
            type="search"
            className="h-11"
            defaultValue={params.get('search') ?? ''}
          />
        </div>
        <button className={buttonClass('outline', 'w-11')} type="submit" aria-label="Search">
          <Search className="size-4" />
        </button>
      </form>
      <FormField
        label="Status"
        name="status"
        as="select"
        className="h-11"
        value={params.get('status') ?? ''}
        onChange={(event) => onChange('status', event.target.value)}
      >
        <option value="">All</option>
        <option value="active">Active</option>
        <option value="disabled">Disabled</option>
      </FormField>
      <FormField
        label="Order"
        name="sort"
        as="select"
        className="h-11"
        value={params.get('sort') ?? ''}
        onChange={(event) => onChange('sort', event.target.value)}
      >
        <option value="">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="name">By name</option>
        <option value="last_active">Last active first</option>
      </FormField>
    </div>
  );
}

export default function Users() {
  const { timeZone } = useOwner();
  const [params, setParams] = useSearchParams();
  const list = useOwnerList(`/users?${params}`, 'users', (users) => `skip=${users.length}`);
  const waiting = list.data?.waitingForCode;

  function change(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  }

  const columns = [
    { label: 'Name', show: (user) => <PersonLink id={user.id} name={user.name} /> },
    { label: 'Email', isPlain: true, show: (user) => user.email },
    { label: 'Joined', show: (user) => formatDate(user.createdAt, timeZone) },
    {
      label: 'Last active',
      show: (user) =>
        user.lastActiveAt ? formatWhen(user.lastActiveAt, timeZone) : 'not known',
    },
    { label: 'Status', isPlain: true, show: (user) => <UserStatus status={user.status} /> },
  ];

  return (
    <OwnerPage title="Users" about="Who has an account. Never what is in a diary." onRefresh={list.reload}>
      <Filters params={params} onChange={change} />
      {waiting > 0 && (
        <p className="mb-4 text-ink-soft">
          Registered and still to enter the code from the email: {waiting}.
        </p>
      )}
      {!list.items && <Waiting error={list.error} onRetry={list.reload} />}
      {list.items?.length === 0 && (
        <Empty>
          {params.get('search') || params.get('status') ? 'Nobody matches.' : 'No users yet.'}
        </Empty>
      )}
      {list.items?.length > 0 && <DataTable label="Users" columns={columns} rows={list.items} />}
      <ShowMore list={list} />
    </OwnerPage>
  );
}
