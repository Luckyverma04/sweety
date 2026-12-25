import Box, { Facts } from '../Box.jsx';
import { BROWSERS, DEVICES, SYSTEMS } from '../deviceWords.js';
import { describeDetail } from '../eventWords.js';
import { PeriodFilter } from '../Filter.jsx';
import OwnerPage, { Empty, Waiting } from '../OwnerPage.jsx';
import Shares from '../Shares.jsx';
import Strip from '../Strip.jsx';
import { useFilters } from '../useFilters.js';
import { useOwnerData } from '../useOwner.js';

const KINDS = [
  { kind: 'device', title: 'Kind of device', words: DEVICES },
  { kind: 'system', title: 'System', words: SYSTEMS },
  { kind: 'browser', title: 'Browser', words: BROWSERS },
];

function describeLength(seconds) {
  if (seconds === null) return '–';
  return seconds < 60 ? 'under 1 min' : `about ${Math.round(seconds / 60)} min`;
}

// Each bar is the part of all the people who used Sweety in the period.
function Devices({ devices, people, kind, title, words }) {
  const rows = devices.filter((row) => row.kind === kind);
  return (
    <Box title={title}>
      <Shares
        rows={rows.map((row) => ({ name: words[row.word], count: row.people, of: people }))}
      />
    </Box>
  );
}

function Numbers({ data }) {
  const { views, steps, visits, devices, people } = data;
  const allViews = views.reduce((sum, row) => sum + row.views, 0);

  return (
    <>
      <Strip
        items={[
          [allViews, allViews === 1 ? 'page view' : 'page views'],
          [visits.visits, visits.visits === 1 ? 'visit' : 'visits'],
          [describeLength(visits.usualSeconds), 'usual length of a visit'],
          [
            visits.ofOneAction,
            visits.ofOneAction === 1 ? 'visit of one action' : 'visits of one action',
          ],
        ]}
      />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Box title="Pages">
          <Shares
            rows={views.map((row) => ({
              name: describeDetail(row.page),
              count: row.views,
              of: allViews,
              about: `${row.views} ${row.views === 1 ? 'view' : 'views'}, ${row.people} ${row.people === 1 ? 'person' : 'people'}`,
            }))}
          />
        </Box>
        <Box title="Most common ways from page to page">
          {steps.length === 0 ? (
            <p className="text-ink-soft">No visit had two pages yet.</p>
          ) : (
            <Facts
              items={steps.map((step) => [
                `${describeDetail(step.from)} → ${describeDetail(step.to)}`,
                `${step.times} ${step.times === 1 ? 'time' : 'times'}`,
              ])}
            />
          )}
        </Box>
      </div>
      <p className="mt-5 mb-3 text-ink-soft">
        One person can use more than one, so these can add up to more than everyone.
      </p>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        {KINDS.map((kind) => (
          <Devices key={kind.kind} devices={devices} people={people} {...kind} />
        ))}
      </div>
    </>
  );
}

export default function Website() {
  const { query } = useFilters();
  const { data, error, reload } = useOwnerData(`/website${query}`);

  return (
    <OwnerPage
      title="Website"
      about="Pages and devices of people who share how they use Sweety. Visitors who are not logged in are not counted."
      actions={<PeriodFilter />}
      onRefresh={reload}
    >
      {!data && <Waiting error={error} onRetry={reload} />}
      {data?.views.length === 0 && <Empty>No page views in this period.</Empty>}
      {data?.views.length > 0 && <Numbers data={data} />}
    </OwnerPage>
  );
}
