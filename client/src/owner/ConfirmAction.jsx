import { AlertDialog } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import { buttonClass } from '../components/buttonClass.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Modal from '../components/Modal.jsx';
import CodeInput from './CodeInput.jsx';
import { ownerApi } from './ownerApi.js';
import { useOwner } from './useOwner.js';

function ConfirmDialog({ title, description, actionLabel, isDanger, run, onClose }) {
  const { confirmedUntil, confirmed } = useOwner();
  // The server decides. This only asks for the code at once when it is sure to be wanted.
  const [needsCode, setNeedsCode] = useState(() => !(new Date(confirmedUntil) > Date.now()));
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      if (needsCode) {
        const answer = await ownerApi('/confirm', { method: 'POST', body });
        confirmed(answer.confirmedUntil);
        setNeedsCode(false);
      }
      await run();
      onClose();
    } catch (failure) {
      // Locked: the login comes over the page, and this dialog must not be in its way.
      if (failure.field === 'login') return onClose();
      if (failure.field === 'code') setNeedsCode(true);
      setError(failure);
      setIsSending(false);
    }
  }

  return (
    <Modal
      kind={AlertDialog}
      title={title}
      description={description}
      onClose={() => !isSending && onClose()}
    >
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        {error && <ErrorMessage>{error.message}</ErrorMessage>}
        {needsCode && <CodeInput />}
        <div className="flex flex-wrap justify-end gap-3">
          <AlertDialog.Cancel className={buttonClass('outline')} disabled={isSending}>
            Cancel
          </AlertDialog.Cancel>
          <button
            className={buttonClass(isDanger ? 'danger' : 'primary')}
            type="submit"
            disabled={isSending}
          >
            {isSending ? 'Sending…' : actionLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// A button for something that changes things: it asks first, and for a code when the last one is
// old. run does it. size is as for buttonClass.
export default function ConfirmAction({ trigger, name, size = 'px-3.5', look = 'outline', ...dialog }) {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef(null);
  const wasOpen = useRef(false);

  // The dialog has no Radix trigger, so the keyboard would be left at the top of the page.
  useEffect(() => {
    if (wasOpen.current && !isOpen) button.current.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);

  return (
    <>
      <button
        ref={button}
        className={buttonClass(look, size)}
        type="button"
        aria-label={name}
        onClick={() => setIsOpen(true)}
      >
        {trigger}
      </button>
      {isOpen && <ConfirmDialog {...dialog} onClose={() => setIsOpen(false)} />}
    </>
  );
}
