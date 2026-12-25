import { useOutletContext } from 'react-router-dom';
import Box, { Facts } from '../Box.jsx';
import ConfirmAction from '../ConfirmAction.jsx';
import DataTable from '../DataTable.jsx';
import { formatDate, formatWhen } from '../format.js';
import { ownerApi } from '../ownerApi.js';
import OwnerPage, { Waiting } from '../OwnerPage.jsx';
import Shares from '../Shares.jsx';
import { useOwner, useOwnerData } from '../useOwner.js';

const TABLES = {
  events: 'Activity entries',
  logins: 'Logins',
  email_log: 'Notes about emails',
  request_stats: 'Request numbers',
  server_errors: 'Server errors',
  feedback: 'Messages',
  audit_log: 'Audit log',
};

function formatSize(bytes) {
  const kb = Math.ceil(bytes / 1024);
  return kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function Held({ data }) {
  const { timeZone } = useOwner();
  const columns = [
    { label: 'What', show: (row) => TABLES[row.table] },
    { label: 'Rows', show: (row) => row.rows },
    { label: 'Size', show: (row) => formatSize(row.bytes) },
    {
      label: 'Oldest',
      show: (row) => (row.oldest ? formatDate(row.oldest, timeZone) : '–'),
    },
  ];
  return (
    <DataTable label="What is held" columns={columns} rows={data.tables} rowKey={(row) => row.table} />
  );
}

function Choices({ choices }) {
  const all = choices.yes + choices.no + choices.notAsked;
  return (
    <Box title="May use be counted?">
      <Shares
        rows={[
          { name: 'Yes', count: choices.yes, of: all },
          { name: 'No', count: choices.no, of: all },
          { name: 'Not answered', count: choices.notAsked, of: all },
        ]}
      />
    </Box>
  );
}

export default function PrivacyOverview() {
  const { timeZone } = useOwner();
  const { notify } = useOutletContext();
  const { data, error, reload } = useOwnerData('/privacy');

  async function cleanUp() {
    await ownerApi('/privacy/clean-up', { method: 'POST' });
    reload();
    notify('Old data was deleted.');
  }

  return (
    <OwnerPage
      title="Privacy"
      about="What is held about people, and for how long. Never anything from a diary."
      onRefresh={reload}
      actions={
        <ConfirmAction
          trigger="Delete old data now"
          title="Delete old data now?"
          description="Everything that is older than its period is deleted for good."
          actionLabel="Delete old data"
          run={cleanUp}
        />
      }
    >
      {!data && <Waiting error={error} onRetry={reload} />}
      {data && (
        <>
          <Held data={data} />
          <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
            <Box title="How long">
              <Facts
                items={[
                  ['Use, request numbers, email notes', `${data.usageDays} days`],
                  ['Security entries, messages', `${data.accountDays} days`],
                  ['Logins', 'until they expire, 7 days'],
                  ['Audit log', 'at least a year'],
                  [
                    'Old data last deleted',
                    data.lastCleanUpAt
                      ? formatWhen(data.lastCleanUpAt, timeZone)
                      : 'not since the server started',
                  ],
                ]}
              />
              <p className="mt-3 text-ink-soft">
                The server deletes old data when it starts and every 12 hours. A server that sleeps
                deletes nothing until it wakes.
              </p>
            </Box>
            <Choices choices={data.choices} />
          </div>
        </>
      )}
    </OwnerPage>
  );
}
