import { AlertDialog } from 'radix-ui';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import { buttonClass } from './buttonClass.js';
import ErrorMessage from './ErrorMessage.jsx';
import Modal from './Modal.jsx';
import Panel from './Panel.jsx';
import PasswordField from './PasswordField.jsx';

function AccountDialog({ onClose }) {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    setIsDeleting(true);
    setError(null);
    try {
      await deleteAccount(password);
      navigate('/privacy', { replace: true, state: { isDeleted: true } });
    } catch (failure) {
      setError(failure);
      setIsDeleting(false);
    }
  }

  return (
    <Modal
      kind={AlertDialog}
      title="Delete your account?"
      description="Your readings and everything stored with your account are deleted at once. You cannot undo this."
      onClose={() => !isDeleting && onClose()}
    >
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        {error && <ErrorMessage>{error.message}</ErrorMessage>}
        <PasswordField label="Your password" autoComplete="current-password" />
        <div className="flex flex-wrap justify-end gap-3">
          <AlertDialog.Cancel className={buttonClass('outline')} disabled={isDeleting}>
            Cancel
          </AlertDialog.Cancel>
          <button className={buttonClass('danger')} type="submit" disabled={isDeleting}>
            {isDeleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function DeleteAccount() {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef(null);

  // The dialog has no Radix trigger, so the keyboard would be left at the top of the page.
  function close() {
    setIsOpen(false);
    setTimeout(() => button.current?.focus());
  }

  return (
    <Panel title="Delete your account">
      <p className="mb-4 text-ink-soft">
        It removes your diary for good. To keep a copy of your readings, first save a report as a
        file.
      </p>
      <button
        ref={button}
        className={buttonClass('danger')}
        type="button"
        onClick={() => setIsOpen(true)}
      >
        Delete my account
      </button>
      {isOpen && <AccountDialog onClose={close} />}
    </Panel>
  );
}
