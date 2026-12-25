import Box, { Facts } from './Box.jsx';
import DayChart from './DayChart.jsx';
import { PeriodFilter } from './Filter.jsx';
import { formatWhen } from './format.js';
import OwnerPage, { Waiting } from './OwnerPage.jsx';
import PersonLink from './PersonLink.jsx';
import Tabs from './SecurityTabs.jsx';
import Strip from './Strip.jsx';
import { useFilters } from './useFilters.js';
import { useOwner, useOwnerData } from './useOwner.js';

const SERIES = [
  { key: 'failedLogins', label: 'Failed logins' },
  { key: 'refusedCodes', label: 'Refused codes from emails' },
  {
    key: 'refusedConsole',
    label: 'Refused at the Control Center',
    fill: 'var(--color-ink-soft)',
  },
  { key: 'limits', label: 'Limits reached', fill: 'var(--color-danger)' },
];

function Numbers({ data }) {
  const { timeZone } = useOwner();
  const total = (key) => data.perDay.reduce((sum, row) => sum + row[key], 0);
  const isQuiet = SERIES.every(({ key }) => total(key) === 0);

  return (
    <>
      <Strip items={SERIES.map(({ key, label }) => [
        total(key),
        label.charAt(0).toLowerCase() + label.slice(1),
      ])} />
      {isQuiet ? (
        <p className="text-ink-soft">Nothing unusual.</p>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Box title="Per day">
            <DayChart label="Attempts per day" rows={data.perDay} series={SERIES} />
          </Box>
          <Box title="Accounts with failed logins">
            <Facts
              items={data.accounts.map((account) => [
                account.isOwner ? (
                  <span className="font-semibold">The owner</span>
                ) : (
                  <PersonLink id={account.userId} name={account.name} />
                ),
                `${account.failed}, last ${formatWhen(account.lastAt, timeZone)}`,
                account.userId,
              ])}
            />
          </Box>
        </div>
      )}
    </>
  );
}

export default function Attempts() {
  const { params } = useFilters();
  const days = params.get('days');
  const { data, error, reload } = useOwnerData(`/security${days ? `?days=${days}` : ''}`);

  return (
    <OwnerPage
      title="Security"
      about="Is someone trying to get in? Failed logins, refused codes and limits that were reached."
      actions={<PeriodFilter />}
      onRefresh={reload}
    >
      <Tabs />
      {!data && <Waiting error={error} onRetry={reload} />}
      {data && <Numbers data={data} />}
    </OwnerPage>
  );
}
