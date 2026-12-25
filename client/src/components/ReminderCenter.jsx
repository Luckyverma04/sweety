import { Dialog } from 'radix-ui';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/useAuth.js';
import { formatDate } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { formatClock } from '../slotTimes.js';
import { SLOT_ICONS, SLOT_LABELS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import ErrorMessage from './ErrorMessage.jsx';
import LoadError from './LoadError.jsx';
import Modal from './Modal.jsx';
import Skeleton from './Skeleton.jsx';

const STATES = {
  unread: 'New',
  read: 'Read',
  dismissed: 'Dismissed',
  recorded: 'Recorded',
};

const describeState = ({ state, snoozedTime }) =>
  state === 'snoozed' ? `Again at ${formatClock(snoozedTime)}` : STATES[state];

// One reminder and what can be done with it. Each button names its reminder for screen readers.
function Reminder({ reminder, isBusy, onAction, onOpen }) {
  const { today } = useAuth();
  const { slot, date, time, state } = reminder;
  const Icon = SLOT_ICONS[slot];
  const name = `${SLOT_LABELS[slot]}, ${formatDate(date)}`;
  const isUnread = state === 'unread';
  const isOpen = state !== 'recorded' && state !== 'dismissed';
  const button = (action, text) => (
    <button
      className={buttonClass('outline', 'px-3')}
      type="button"
      aria-label={`${text}: ${name}`}
      disabled={isBusy}
      onClick={() => onAction(reminder, action)}
    >
      {text}
    </button>
  );

  return (
    <li
      className={`rounded-xl border p-3 ${isUnread ? 'border-accent bg-accent-soft' : 'border-line'}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3">
        <div className="flex gap-2">
          <Icon className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
          <p>
            <strong className="block">{SLOT_LABELS[slot]}</strong>
            <span className="text-ink-soft">
              {date === today ? 'Today' : formatDate(date)}, {formatClock(time)}
            </span>
          </p>
        </div>
        <span className="text-sm font-semibold">{describeState(reminder)}</span>
      </div>
      {isOpen && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Link
            className={buttonClass('primary', 'px-3')}
            to={date === today ? '/readings' : `/readings?date=${date}`}
            aria-label={`Open day: ${name}`}
            onClick={() => onOpen(reminder)}
          >
            Open day
          </Link>
          {isUnread && button('snooze', 'In 1 hour')}
          {isUnread && button('read', 'Mark read')}
          {button('dismiss', 'Dismiss')}
        </div>
      )}
    </li>
  );
}

const DONE = {
  read: 'Marked as read.',
  dismiss: 'Dismissed.',
  snooze: 'You will be reminded in 1 hour.',
  'read-all': 'All marked as read.',
};

// The reminders of the last 30 days, the newest first. onLeave closes it for a link to another page.
export default function ReminderCenter({ notify, onClose, onLeave }) {
  const { reminderSlots, setUnread } = useAuth();
  const [page, setPage] = useState(1);
  // After the first turn the two buttons stay, also while a page loads, so they keep the focus.
  const [hasTurned, setHasTurned] = useState(false);
  const { data, error, reload } = useApi(`/api/reminders?page=${page}`);
  const [failure, setFailure] = useState(null);
  const [status, setStatus] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (data) setUnread(data.unread);
  }, [data, setUnread]);

  function turnTo(number) {
    setPage(number);
    setHasTurned(true);
  }

  const isFirst = page === 1;
  const isLast = !data?.hasMore;
  // aria-disabled and not disabled: a disabled button would lose the keyboard focus.
  const turner = buttonClass('ghost', 'aria-disabled:cursor-default aria-disabled:opacity-40');

  async function send(path, action) {
    setIsBusy(true);
    setFailure(null);
    setStatus('');
    try {
      await api(path, { method: 'POST' });
      setStatus(DONE[action]);
    } catch (problem) {
      setFailure(problem);
    }
    reload();
    setIsBusy(false);
  }

  const act = ({ id }, action) => send(`/api/reminders/${id}/${action}`, action);

  // The page changes at once, so nothing waits for this. A problem shows as a message.
  function open({ id, state }) {
    onLeave();
    if (state !== 'unread') return;
    api(`/api/reminders/${id}/read`, { method: 'POST' })
      .then(() => setUnread(Math.max(0, data.unread - 1)))
      .catch((problem) => notify(problem.message, true));
  }

  return (
    <Modal title="Reminders" description="Those of the last 30 days." onClose={onClose}>
      <p className="sr-only" role="status">
        {status}
      </p>
      {/* Above the list, so that they are in view however long it is. */}
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        <Link
          className="mr-auto inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
          to="/settings#reminders"
          onClick={onLeave}
        >
          Settings
        </Link>
        {data?.unread > 0 && (
          <button
            className={buttonClass('outline', 'px-3')}
            type="button"
            disabled={isBusy}
            onClick={() => send('/api/reminders/read-all', 'read-all')}
          >
            Mark all read
          </button>
        )}
        <Dialog.Close className={buttonClass('outline', 'px-3')}>Close</Dialog.Close>
      </div>
      {!reminderSlots && (
        <p className="mb-3 rounded-xl bg-quiet px-4 py-3">Reminders are off.</p>
      )}
      {failure && <ErrorMessage>{failure.message}</ErrorMessage>}
      {error && <LoadError error={error} onRetry={reload} />}
      {!data && !error && (
        <>
          <p className="sr-only" role="status">
            Loading…
          </p>
          <Skeleton className="h-28" />
        </>
      )}
      {data?.reminders.length === 0 && <p className="text-ink-soft">No reminders yet.</p>}
      {data?.reminders.length > 0 && (
        <ul className="grid gap-2" aria-label="Reminders">
          {data.reminders.map((reminder) => (
            <Reminder
              key={reminder.id}
              reminder={reminder}
              isBusy={isBusy}
              onAction={act}
              onOpen={open}
            />
          ))}
        </ul>
      )}
      {(hasTurned || data?.hasMore) && (
        <div className="mt-3 flex justify-between gap-2">
          <button
            className={turner}
            type="button"
            aria-disabled={isFirst}
            onClick={() => !isFirst && turnTo(page - 1)}
          >
            Newer
          </button>
          <button
            className={turner}
            type="button"
            aria-disabled={isLast}
            onClick={() => !isLast && turnTo(page + 1)}
          >
            Older
          </button>
        </div>
      )}
    </Modal>
  );
}
