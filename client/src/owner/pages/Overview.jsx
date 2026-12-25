import { useState } from 'react';
import { Link } from 'react-router-dom';
import Box, { Facts } from '../Box.jsx';
import DayChart from '../DayChart.jsx';
import { PeriodFilter } from '../Filter.jsx';
import { useFilters } from '../useFilters.js';
import { formatTime, formatWhen } from '../format.js';
import OwnerPage, { Waiting } from '../OwnerPage.jsx';
import Strip from '../Strip.jsx';
import { useOwner, useOwnerData } from '../useOwner.js';

// What is out of the ordinary, each with the page that says more.
function toNeeds({ failedLogins, failedEmails, serverErrors, openFeedback, isFull }) {
  const { accounts, most } = failedLogins;
  return [
    failedEmails > 0 && {
      text: `${failedEmails} ${failedEmails === 1 ? 'email' : 'emails'} failed in 24 hours`,
      to: '/owner/emails',
      page: 'Emails',
      isDanger: true,
    },
    serverErrors > 0 && {
      text: `The server failed in ${serverErrors} ${serverErrors === 1 ? 'place' : 'places'} in 24 hours`,
      to: '/owner/performance',
      page: 'Performance',
      isDanger: true,
    },
    openFeedback > 0 && {
      text: `${openFeedback} ${openFeedback === 1 ? 'message' : 'messages'} not done`,
      to: '/owner/feedback',
      page: 'Feedback',
    },
    accounts > 0 && {
      text:
        accounts === 1
          ? `1 account had ${most} failed logins`
          : `${accounts} accounts had up to ${most} failed logins`,
      to: '/owner/security',
      page: 'Security',
    },
    isFull && {
      text: 'The activity table is full: use is no longer counted',
      to: '/owner/activity',
      page: 'Activity',
      isDanger: true,
    },
  ].filter(Boolean);
}

function Needs({ needs }) {
  if (needs.length === 0) return <p className="text-ink-soft">Nothing at the moment.</p>;
  return (
    <ul className="divide-y divide-line">
      {needs.map(({ text, to, page, isDanger }) => (
        <li key={to + text}>
          <Link className="flex min-h-11 items-center justify-between gap-4" to={to}>
            <span className={isDanger ? 'font-semibold text-danger' : ''}>{text}</span>
            <span className="text-ink-soft underline underline-offset-4">{page}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Numbers({ data }) {
  const { timeZone } = useOwner();
  const running = [
    ['Database answers', `${data.running.databaseMs} ms`],
    ['Server is up since', formatWhen(data.running.upSince, timeZone)],
  ];
  const { emails } = data.running;
  if (emails) running.push(['Emails, last 24 hours', `${emails.sent} of ${emails.limit}`]);

  return (
    <>
      <Strip
        items={[
          [data.users, `${data.users === 1 ? 'user' : 'users'}, ${data.newThisWeek} new this week`],
          [data.activeToday, 'active today'],
          [data.activeWeek, 'active in 7 days'],
          [data.activeMonth, 'active in 30 days'],
        ]}
      />
      <p className="mb-5 text-ink-soft">
        Activity counts the {data.sharing} of {data.users} people who share how they use Sweety.
      </p>
      <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Box title="Active people per day">
          {data.activeMonth === 0 && data.perDay.every((day) => day.people === 0) ? (
            <p className="text-ink-soft">No activity yet. It starts when someone uses Sweety.</p>
          ) : (
            <DayChart
              label="Active people per day"
              rows={data.perDay}
              series={[{ key: 'people', label: 'People' }]}
            />
          )}
        </Box>
        <div className="grid gap-5">
          <Box title="Needs a look">
            <Needs needs={toNeeds(data.needs)} />
          </Box>
          <Box title="Running">
            <Facts items={running} />
          </Box>
        </div>
      </div>
    </>
  );
}

export default function Overview() {
  const { timeZone } = useOwner();
  const { query } = useFilters();
  const [now] = useState(Date.now);
  const { data, error, reload } = useOwnerData(`/overview${query}`);

  return (
    <OwnerPage
      title="Overview"
      about={`Days start at midnight in ${timeZone}. Now it is ${formatTime(now, timeZone)}.`}
      actions={<PeriodFilter />}
      onRefresh={reload}
    >
      {!data && <Waiting error={error} onRetry={reload} />}
      {data && <Numbers data={data} />}
    </OwnerPage>
  );
}
