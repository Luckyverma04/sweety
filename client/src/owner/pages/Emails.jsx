import Box from '../Box.jsx';
import DataTable from '../DataTable.jsx';
import DayChart from '../DayChart.jsx';
import { PeriodFilter } from '../Filter.jsx';
import OwnerPage, { Empty, Waiting } from '../OwnerPage.jsx';
import Strip from '../Strip.jsx';
import { useFilters } from '../useFilters.js';
import { useOwnerData } from '../useOwner.js';

const PURPOSES = {
  verify: 'Code to confirm an account',
  account_exists: 'Notice: the account exists',
  reset: 'Code for a new password',
  password_changed: 'Notice: password changed',
  reminder: 'Reminder',
};
const RESULTS = { sent: 'Sent', refused: 'Refused by Brevo', no_answer: 'No answer from Brevo' };

const COLUMNS = [
  { label: 'Email', show: (row) => PURPOSES[row.purpose] },
  {
    label: 'Result',
    isPlain: true,
    show: (row) => (
      <span className={row.result === 'sent' ? '' : 'font-semibold text-danger'}>
        {RESULTS[row.result]}
        {row.reason && `: ${row.reason}`}
      </span>
    ),
  },
  { label: 'Emails', show: (row) => row.emails },
  { label: 'Usual time', show: (row) => `${row.medianMs} ms` },
];

// How much of the free plan of one day is used.
function Limit({ sent, limit }) {
  return (
    <Box title="Daily limit of Brevo" className="mb-5">
      <p className="mb-2">
        {sent} of {limit} sent in the last 24 hours.
      </p>
      <span className="block h-2 overflow-hidden rounded-full bg-quiet" aria-hidden="true">
        <span
          className="block h-full rounded-full bg-chart"
          style={{ width: `${Math.min(100, (100 * sent) / limit)}%` }}
        />
      </span>
    </Box>
  );
}

function Numbers({ data }) {
  const rowKey = (row) => `${row.purpose} ${row.result} ${row.reason}`;
  return (
    <>
      <Strip
        items={[
          [data.lastDay.sent, 'sent in 24 hours'],
          [data.lastDay.failed, 'failed in 24 hours'],
          [data.codesRefused, 'codes refused in the period'],
          [data.confirmed, 'accounts confirmed in the period'],
        ]}
      />
      <Limit sent={data.lastDay.sent} limit={data.limit} />
      <Box title="Emails per day" className="mb-5">
        <DayChart
          label="Emails per day"
          rows={data.perDay}
          series={[
            { key: 'sent', label: 'Sent' },
            { key: 'failed', label: 'Failed', fill: 'var(--color-danger)' },
          ]}
        />
      </Box>
      {data.results.length === 0 ? (
        <Empty>No email in this period.</Empty>
      ) : (
        <DataTable label="Results" columns={COLUMNS} rows={data.results} rowKey={rowKey} />
      )}
      <p className="mt-4 text-ink-soft">
        “Sent” means that Brevo accepted the email. Bounces and openings are shown by Brevo.
      </p>
    </>
  );
}

export default function Emails() {
  const { query } = useFilters();
  const { data, error, reload } = useOwnerData(`/emails${query}`);

  return (
    <OwnerPage
      title="Emails"
      about="Do codes and notices go out? No address and no code is kept."
      actions={<PeriodFilter />}
      onRefresh={reload}
    >
      {!data && <Waiting error={error} onRetry={reload} />}
      {data && !data.isEmailOn && <Empty>This server sends no emails.</Empty>}
      {data?.isEmailOn && <Numbers data={data} />}
    </OwnerPage>
  );
}
