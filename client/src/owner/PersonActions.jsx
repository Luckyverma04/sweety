import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import ConfirmAction from './ConfirmAction.jsx';
import { ownerApi } from './ownerApi.js';

// What the owner can do with one account. Each asks first, and is written into the audit log.
export default function PersonActions({ user, onChange }) {
  const { notify } = useOutletContext();
  const [email, setEmail] = useState('');
  const isDisabled = user.status === 'disabled';
  const post = (action) => ownerApi(`/users/${user.id}/${action}`, { method: 'POST' });

  const change = async (action, message) => {
    await post(action);
    onChange();
    notify(message);
  };

  return (
    <div className="mb-6">
      <div className="flex flex-wrap gap-2.5 max-md:*:w-full">
        <ConfirmAction
          trigger="Show email address"
          title={`Show the email address of ${user.name}?`}
          description="It is written into the audit log."
          actionLabel="Show it"
          run={async () => setEmail((await post('show-email')).email)}
        />
        <ConfirmAction
          trigger="End all sessions"
          title={`End all sessions of ${user.name}?`}
          description="They are logged out on every device and can log in again."
          actionLabel="End all sessions"
          run={() => change('end-sessions', 'All sessions have ended.')}
        />
        <ConfirmAction
          trigger={isDisabled ? 'Enable account' : 'Disable account'}
          look={isDisabled ? 'outline' : 'danger'}
          isDanger={!isDisabled}
          title={`${isDisabled ? 'Enable' : 'Disable'} the account of ${user.name}?`}
          description={
            isDisabled
              ? 'They can log in again.'
              : 'They are logged out on every device and cannot log in. Their diary stays.'
          }
          actionLabel={isDisabled ? 'Enable account' : 'Disable account'}
          run={() =>
            isDisabled
              ? change('enable', 'The account is enabled.')
              : change('disable', 'The account is disabled.')
          }
        />
      </div>
      <p className="mt-3 wrap-anywhere" role="status">
        {email && `Email address: ${email}`}
      </p>
    </div>
  );
}
