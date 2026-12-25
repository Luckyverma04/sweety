import Box, { Facts } from './Box.jsx';
import DataTable from './DataTable.jsx';
import { describeDetail } from './eventWords.js';
import { countOf, FEATURES, NOT_OBSERVED, observed, SOURCES } from './journeyWords.js';
import { describeSeconds } from './visits.js';

const estimate = (seconds) =>
  seconds === null ? NOT_OBSERVED : `${describeSeconds(seconds)} (estimated)`;

// A count of what only a page can tell says so.
const reported = (count) => observed(count, `${count} · ${SOURCES.browser}`);

function Engagement({ summary }) {
  return (
    <Box title="Summary">
      <Facts
        items={[
          ['Visits', observed(summary.visits)],
          ['Days with a visit', observed(summary.activeDays)],
          ['Returning visits', observed(summary.returnVisits)],
          ['Time in visits', estimate(summary.estimatedSeconds)],
          ['Pages opened', reported(summary.pageViews)],
          ['Visits that left the reading form unsaved', reported(summary.visitsWithFormLeft)],
          ['Failed logins with this address', observed(summary.failedLogins)],
        ]}
      />
    </Box>
  );
}

// One line for each way of seeing the feature, with where it comes from.
function Seen({ words, how }) {
  if (!how) return null;
  return (
    <span className="block">
      {words}: {how.times === null ? NOT_OBSERVED : countOf(how.times, 'time')}
      {how.times !== null && <span className="text-ink-soft"> · {SOURCES[how.source]}</span>}
    </span>
  );
}

function Features({ features, used }) {
  return (
    <Box title="Features">
      <p className="mb-2 text-ink-soft">
        {used} of {features.length} observed.
      </p>
      <ul className="divide-y divide-line">
        {features.map(({ feature, opened, completed, closedUnsaved }) => (
          <li key={feature} className="py-2">
            <span className="font-semibold">{FEATURES[feature]}</span>
            <Seen words="Opened" how={opened} />
            <Seen words="Finished" how={completed} />
            <Seen words="Closed without saving" how={closedUnsaved} />
          </li>
        ))}
      </ul>
    </Box>
  );
}

const listPages = (rows) =>
  rows.length === 0
    ? NOT_OBSERVED
    : rows.map(({ page, times }) => `${describeDetail(page)} ${times}×`).join(', ');

function Pages({ pages, entryPages, exitPages }) {
  const columns = [
    { label: 'Page', show: (row) => describeDetail(row.page) },
    { label: 'Opened', show: (row) => countOf(row.views, 'time') },
    {
      label: 'Time on it, estimated',
      show: (row) =>
        row.estimatedSeconds === null ? 'Not known' : describeSeconds(row.estimatedSeconds),
    },
  ];
  return (
    <Box title="Pages" className="lg:col-span-2">
      <div className="mb-3">
        <Facts
          items={[
            ['Visits started on', listPages(entryPages)],
            ['Visits ended on', listPages(exitPages)],
          ]}
        />
      </div>
      {pages.length > 0 && (
        <DataTable label="Pages" columns={columns} rows={pages} rowKey={(row) => row.page} />
      )}
    </Box>
  );
}

export default function JourneySummary({ journey }) {
  const { summary, features, pages, entryPages, exitPages } = journey;
  return (
    <div className="mb-5 grid items-start gap-5 lg:grid-cols-2">
      <Engagement summary={summary} />
      <Features features={features} used={summary.featuresObserved} />
      <Pages pages={pages} entryPages={entryPages} exitPages={exitPages} />
    </div>
  );
}
