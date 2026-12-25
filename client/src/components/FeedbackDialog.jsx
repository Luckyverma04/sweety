import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { api } from '../api.js';
import { buttonClass } from './buttonClass.js';
import ErrorMessage from './ErrorMessage.jsx';
import FormField from './FormField.jsx';
import Modal from './Modal.jsx';

export default function FeedbackDialog({ notify, onClose }) {
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      await api('/api/feedback', { method: 'POST', body });
      notify('Thank you. Your message was sent.');
      onClose();
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  return (
    <Modal
      title="Send feedback"
      description="Please write nothing about your health. Numbers are removed. The owner of this site sees your message and your name."
      onClose={() => !isSending && onClose()}
    >
      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        {error && !error.field && <ErrorMessage>{error.message}</ErrorMessage>}
        <FormField label="About" name="topic" as="select" error={error} defaultValue="problem">
          <option value="problem">A problem</option>
          <option value="idea">An idea</option>
          <option value="other">Something else</option>
        </FormField>
        <FormField
          label="Message"
          name="message"
          as="textarea"
          className="min-h-32 py-2"
          maxLength={1000}
          error={error}
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Dialog.Close className={buttonClass('outline')} disabled={isSending}>
            Cancel
          </Dialog.Close>
          <button className={buttonClass('primary')} type="submit" disabled={isSending}>
            {isSending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
