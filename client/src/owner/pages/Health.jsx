import Box, { Facts } from '../Box.jsx';
import { formatWhen } from '../format.js';
import OwnerPage, { Waiting } from '../OwnerPage.jsx';
import { useOwner, useOwnerData } from '../useOwner.js';

function Lists({ data }) {
  const { timeZone } = useOwner();
  const server = [
    ['Up since', formatWhen(data.upSince, timeZone)],
    ['Node.js', data.nodeVersion],
    ['Memory in use', `${data.memoryMb} MB`],
    ['Longest wait of the event loop', `${data.loopDelayMs} ms`],
    ['Emails', data.isEmailOn ? 'On' : 'Off'],
    ['Entries not recorded', data.notRecorded],
  ];
  const database = [
    ['Answers in', `${data.databaseMs} ms`],
    ['PostgreSQL', data.databaseVersion],
    ['Size', `${data.databaseMb} MB`],
    ['Connections', `${data.connections.open} open, ${data.connections.idle} idle`],
    [
      'Old data last deleted',
      data.lastCleanUpAt ? formatWhen(data.lastCleanUpAt, timeZone) : 'not since the start',
    ],
  ];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Box title="Server">
        <Facts items={server} />
      </Box>
      <Box title="Database">
        <Facts items={database} />
      </Box>
    </div>
  );
}

export default function Health() {
  const { data, error, reload } = useOwnerData('/health');

  return (
    <OwnerPage
      title="Health"
      about="Does it run now? A server that sleeps cannot see its own sleep, so no uptime is shown."
      onRefresh={reload}
    >
      {!data && <Waiting error={error} onRetry={reload} />}
      {data && <Lists data={data} />}
    </OwnerPage>
  );
}
