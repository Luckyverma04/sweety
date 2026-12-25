import Box, { Facts } from '../Box.jsx';
import DataTable from '../DataTable.jsx';
import { describeDetail } from '../eventWords.js';
import { PeriodFilter } from '../Filter.jsx';
import { formatWhen } from '../format.js';
import OwnerPage, { Empty, Waiting } from '../OwnerPage.jsx';
import { useFilters } from '../useFilters.js';
import { useOwner, useOwnerData } from '../useOwner.js';

// "9 of 12", and from 20 requests "95 %".
function share(part, all) {
  return all < 20 ? `${part} of ${all}` : `${Math.floor((100 * part) / all)} %`;
}

const ROUTE_COLUMNS = [
  { label: 'Route', show: (row) => row.route },
  { label: 'Requests', show: (row) => row.requests },
  { label: 'Under 100 ms', show: (row) => share(row.under100, row.requests) },
  { label: 'Under 300 ms', show: (row) => share(row.under300, row.requests) },
  { label: 'Under 1 s', show: (row) => share(row.under1000, row.requests) },
  { label: 'Refused (4xx)', show: (row) => row.refused },
  {
    label: 'Failed (5xx)',
    show: (row) => (
      <span className={row.failures > 0 ? 'font-semibold text-danger' : ''}>{row.failures}</span>
    ),
  },
];

function Errors({ errors }) {
  const { timeZone } = useOwner();
  if (errors.length === 0) return <p className="text-ink-soft">No server error in this period.</p>;
  return (
    <Facts
      items={errors.map((error) => [
        <span key="what" className="wrap-anywhere">
          <span className="font-semibold text-danger">{error.type}</span> in {error.place}
          <span className="block text-ink-soft">{error.route}</span>
        </span>,
        `${error.times} ${error.times === 1 ? 'time' : 'times'}, last ${formatWhen(error.lastAt, timeZone)}`,
        `${error.route} ${error.type} ${error.place}`,
      ])}
    />
  );
}

function Numbers({ data }) {
  return (
    <>
      {data.routes.length === 0 ? (
        <Empty>No requests in this period.</Empty>
      ) : (
        <DataTable
          label="Routes, the slowest first"
          columns={ROUTE_COLUMNS}
          rows={data.routes}
          rowKey={(row) => row.route}
        />
      )}
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Box title="Server errors">
          <Errors errors={data.errors} />
        </Box>
        <Box title="How long the app took to open">
          {data.openings.length === 0 ? (
            <p className="text-ink-soft">Nothing yet. Only people who share tell this.</p>
          ) : (
            <Facts items={data.openings.map((row) => [describeDetail(row.detail), row.times])} />
          )}
        </Box>
      </div>
    </>
  );
}

export default function Performance() {
  const { query } = useFilters();
  const { data, error, reload } = useOwnerData(`/performance${query}`);

  return (
    <OwnerPage
      title="Performance"
      about="What is slow or failing, for each route of the API, the slowest first. The numbers are written every 10 seconds."
      actions={<PeriodFilter />}
      onRefresh={reload}
    >
      {!data && <Waiting error={error} onRetry={reload} />}
      {data && <Numbers data={data} />}
    </OwnerPage>
  );
}
