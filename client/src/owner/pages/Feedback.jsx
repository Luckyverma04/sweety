import { useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import ConfirmAction from '../ConfirmAction.jsx';
import { Filter } from '../Filter.jsx';
import { formatWhen } from '../format.js';
import { ownerApi } from '../ownerApi.js';
import OwnerPage, { Empty, ShowMore, Waiting } from '../OwnerPage.jsx';
import PersonLink from '../PersonLink.jsx';
import { useFilters } from '../useFilters.js';
import { useOwner, useOwnerList } from '../useOwner.js';

const TOPICS = { problem: 'Problem', idea: 'Idea', other: 'Something else' };

function Message({ message, onMark }) {
  const { timeZone } = useOwner();
  const action = message.isDone ? 'Open again' : 'Mark as done';

  return (
    <li className="rounded-2xl border border-line bg-surface p-4">
      <p className="flex flex-wrap items-center gap-x-3">
        <span className="font-semibold">{TOPICS[message.topic]}</span>
        <PersonLink id={message.userId} name={message.name} />
        <span className="text-ink-soft">{formatWhen(message.at, timeZone)}</span>
        {message.isDone && <span className="text-ink-soft">Done</span>}
      </p>
      {/* Plain text, with its line breaks. */}
      <p className="my-2 whitespace-pre-wrap wrap-anywhere">{message.message}</p>
      <ConfirmAction
        trigger={action}
        name={`${action}: message of ${message.name}`}
        title={`${action}?`}
        description="It is written into the audit log."
        actionLabel={action}
        run={() => onMark(message)}
      />
    </li>
  );
}

export default function Feedback() {
  const { setOpenFeedback } = useOwner();
  const { notify } = useOutletContext();
  const { params } = useFilters();
  const list = useOwnerList(
    `/feedback${params.get('status') ? '?status=open' : ''}`,
    'messages',
    (messages) => `before=${messages.at(-1).id}`
  );
  const open = list.data?.open;

  useEffect(() => {
    if (open !== undefined) setOpenFeedback(open);
  }, [open, setOpenFeedback]);

  async function mark({ id, isDone }) {
    await ownerApi(`/feedback/${id}`, { method: 'PUT', body: { done: !isDone } });
    list.reload();
    notify('Saved.');
  }

  return (
    <OwnerPage
      title="Feedback"
      about="What people wrote. Numbers were replaced by “#” before it was stored."
      actions={
        <Filter
          label="Which messages"
          name="status"
          options={[
            ['', 'All messages'],
            ['open', 'Not done'],
          ]}
        />
      }
      onRefresh={list.reload}
    >
      {!list.items && <Waiting error={list.error} onRetry={list.reload} />}
      {list.items?.length === 0 && (
        <Empty>{params.get('status') ? 'No message is left to do.' : 'No messages yet.'}</Empty>
      )}
      <ul className="grid max-w-3xl gap-3">
        {list.items?.map((message) => (
          <Message key={message.id} message={message} onMark={mark} />
        ))}
      </ul>
      <ShowMore list={list} />
    </OwnerPage>
  );
}
