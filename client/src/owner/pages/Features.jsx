import Box, { Facts } from '../Box.jsx';
import { describeDetail, describeEvent } from '../eventWords.js';
import { PeriodFilter } from '../Filter.jsx';
import OwnerPage, { Empty, Waiting } from '../OwnerPage.jsx';
import Retention from '../Retention.jsx';
import Shares from '../Shares.jsx';
import { useFilters } from '../useFilters.js';
import { useOwnerData } from '../useOwner.js';

const FEATURES = [
  ['readings', 'Adding or changing readings'],
  ['reports', 'Reports'],
  ['exports', 'Saving a report as a file'],
  ['feedback', 'Sending a message'],
];

function Numbers({ data }) {
  const { adoption, actions, retention } = data;
  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Box title="Who used what">
          <p className="mb-1 text-ink-soft">
            Of the {adoption.active} people who were active in this period.
          </p>
          <Shares
            rows={FEATURES.map(([key, name]) => ({
              name,
              count: adoption[key],
              of: adoption.active,
            }))}
          />
        </Box>
        <Box title="How often">
          <Facts
            items={actions.map((row) => [
              [describeEvent(row.name), describeDetail(row.detail)].filter(Boolean).join(', '),
              row.times,
            ])}
          />
        </Box>
      </div>
      <Box title="Who comes back" className="mt-5">
        <p className="mb-3 text-ink-soft">
          People who share their use, by the week they joined, and how many of them came in each week
          after joining. A dash: the week is not over for all of them.
        </p>
        <Retention groups={retention} />
      </Box>
    </>
  );
}

export default function Features() {
  const { query } = useFilters();
  const { data, error, reload } = useOwnerData(`/features${query}`);

  return (
    <OwnerPage
      title="Features"
      about="What is used, and if people stay. It counts only people who share how they use Sweety."
      actions={<PeriodFilter />}
      onRefresh={reload}
    >
      {!data && <Waiting error={error} onRetry={reload} />}
      {data?.adoption.active === 0 && <Empty>Nobody who shares was active in this period.</Empty>}
      {data?.adoption.active > 0 && <Numbers data={data} />}
    </OwnerPage>
  );
}
