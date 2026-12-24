import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/useAuth.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';
import FormField from './FormField.jsx';

// Number('') is 0, so an empty field is sent as null. Only plain digits become a number.
// Anything else goes as it was typed, and the server says what is wrong with it.
function readValue(text) {
  const typed = text.trim();
  if (typed === '') return null;
  return /^\d+$/.test(typed) ? Number(typed) : typed;
}

// A reading with an id is edited. Without one, it is new and holds only its date and slot.
export default function ReadingForm({ reading, onSaved, onCancel }) {
  const { today } = useAuth();
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      date: form.get('date'),
      slot: form.get('slot'),
      value: readValue(form.get('value')),
    };
    setIsSending(true);
    setError(null);
    try {
      const saved = reading.id
        ? await api(`/api/readings/${reading.id}`, { method: 'PUT', body })
        : await api('/api/readings', { method: 'POST', body });
      onSaved(saved.reading);
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  return (
    <form className="reading-form" onSubmit={handleSubmit} noValidate>
      {error && !error.field && (
        <p className="message message-error" role="alert">
          {error.message}
        </p>
      )}
      <FormField
        label="Value (40 to 600 mg/dl)"
        name="value"
        inputMode="numeric"
        autoComplete="off"
        autoFocus
        maxLength={10}
        defaultValue={reading.value}
        error={error}
      />
      <FormField label="Slot" name="slot" as="select" defaultValue={reading.slot} error={error}>
        {SLOTS.map((slot) => (
          <option key={slot} value={slot}>
            {SLOT_LABELS[slot]}
          </option>
        ))}
      </FormField>
      <FormField
        label="Date"
        name="date"
        type="date"
        max={today}
        defaultValue={reading.date}
        error={error}
      />
      <div className="buttons">
        <button className="button" type="submit" disabled={isSending}>
          {isSending ? 'Saving…' : 'Save'}
        </button>
        <button
          className="button button-quiet"
          type="button"
          onClick={onCancel}
          disabled={isSending}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
