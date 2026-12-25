import { AUDIT_ACTIONS } from './actions.js';
import DataTable from './DataTable.jsx';
import { formatWhen } from './format.js';
import { SETTING_NAMES } from './settingWords.js';
import OwnerPage, { Empty, ShowMore, Waiting } from './OwnerPage.jsx';
import Tabs from './SecurityTabs.jsx';
import { useOwner, useOwnerList } from './useOwner.js';

function describeAction({ action, detail }) {
  const words = AUDIT_ACTIONS[action] ?? action;
  if (action === 'setting_changed') return `${words}: ${SETTING_NAMES[detail] ?? detail}`;
  return detail === 'recovery_code' ? `${words} with a recovery code` : words;
}

function describeAccount({ userId, name }) {
  if (userId === null) return '–';
  return name ?? `Deleted account, user ${userId}`;
}

export default function AuditLog() {
  const { timeZone } = useOwner();
  const list = useOwnerList('/audit', 'entries', (entries) => `before=${entries.at(-1).id}`);
  const columns = [
    { label: 'What', show: describeAction },
    { label: 'Account', show: describeAccount },
    { label: 'When', isPlain: true, show: (entry) => formatWhen(entry.at, timeZone) },
  ];

  return (
    <OwnerPage
      title="Security"
      about="The audit log: what was done in the Control Center and to the owner. A line stays at least a year."
      onRefresh={list.reload}
    >
      <Tabs />
      {!list.items && <Waiting error={list.error} onRetry={list.reload} />}
      {list.items?.length === 0 && <Empty>Nothing yet.</Empty>}
      {list.items?.length > 0 && <DataTable label="Audit log" columns={columns} rows={list.items} />}
      <ShowMore list={list} />
    </OwnerPage>
  );
}
