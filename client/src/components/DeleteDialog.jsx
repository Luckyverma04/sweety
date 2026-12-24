import { AlertDialog } from 'radix-ui';
import { useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../dates.js';
import { useOnScreen } from '../hooks/useOnScreen.js';
import { SLOT_LABELS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import ErrorMessage from './ErrorMessage.jsx';
import Modal from './Modal.jsx';

export default function DeleteDialog({ reading, onDeleted, onClose }) {
  const { id, date, slot, value } = reading;
  const isOnScreen = useOnScreen();
  const [error, setError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await api(`/api/readings/${id}`, { method: 'DELETE' });
      if (isOnScreen.current) onDeleted(reading);
    } catch (failure) {
      if (failure.status === 404 && isOnScreen.current) {
        // Another tab deleted it first, so the page is out of date.
        onDeleted(reading, failure.message);
        return;
      }
      setError(failure);
      setIsDeleting(false);
    }
  }

  return (
    <Modal
      kind={AlertDialog}
      title="Delete this reading?"
      description={`${SLOT_LABELS[slot]}, ${formatDate(date)}: ${value} mg/dl. You cannot undo this.`}
      onClose={() => !isDeleting && onClose()}
    >
      {error && <ErrorMessage>{error.message}</ErrorMessage>}
      <div className="mt-5 flex justify-end gap-3">
        <AlertDialog.Cancel className={buttonClass('outline')} disabled={isDeleting}>
          Cancel
        </AlertDialog.Cancel>
        <button
          className={buttonClass('danger')}
          type="button"
          onClick={handleDelete}
          disabled={isDeleting}
        >
          {isDeleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </Modal>
  );
}
