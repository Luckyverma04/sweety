import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/useAuth.js';
import { addDays, formatDate } from '../dates.js';
import { useOnScreen } from '../hooks/useOnScreen.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';
import { buttonClass } from './buttonClass.js';
import ErrorMessage from './ErrorMessage.jsx';
import FormField from './FormField.jsx';
import Modal from './Modal.jsx';

// Number('') is 0, so an empty field is sent as null. Only plain digits become a number.
// Anything else goes as it was typed, and the server says what is wrong with it.
function readValue(text) {
  const typed = text.trim();
  if (typed === '') return null;
  return /^\d+$/.test(typed) ? Number(typed) : typed;
}

// A reading with an id is edited. Without one, it is new and holds only its date and slot.
export default function ReadingDialog({ reading, onSaved, onClose }) {
  const { today, hour } = useAuth();
  const [slot, setSlot] = useState(reading.slot);
  const [date, setDate] = useState(reading.date);
  const isOnScreen = useOnScreen();
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);
  // Before noon, "after dinner" is more likely last night's than tonight's. Only a question: the
  // reading can be saved for today all the same.
  const isMaybeYesterday =
    !reading.id && slot === 'after_dinner' && date === today && hour !== null && hour < 12;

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
      if (isOnScreen.current) onSaved(saved.reading);
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  return (
    <Modal
      title={reading.id ? 'Edit reading' : 'Add reading'}
      // The line says what the form will save. A date field that is half typed has no date.
      description={[SLOT_LABELS[slot], date && formatDate(date)].filter(Boolean).join(', ')}
      // Closing now would hide whether the reading was saved.
      onClose={() => !isSending && onClose()}
    >
      <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
        {error && !error.field && <ErrorMessage>{error.message}</ErrorMessage>}
        <FormField
          label="Glucose value (40 to 600)"
          name="value"
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          defaultValue={reading.value}
          error={error}
          className="h-16 pr-20 text-3xl font-bold"
          end={<span className="pr-4 text-ink-soft">mg/dl</span>}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Slot"
            name="slot"
            as="select"
            value={slot}
            onChange={(event) => setSlot(event.target.value)}
            error={error}
          >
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
            value={date}
            onChange={(event) => setDate(event.target.value)}
            error={error}
          />
        </div>
        {isMaybeYesterday && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gold px-4 py-3">
            <p className="font-semibold">Is this for yesterday evening?</p>
            <button
              className={buttonClass('outline', 'bg-surface px-3')}
              type="button"
              onClick={() => setDate(addDays(today, -1))}
            >
              Use yesterday’s date
            </button>
          </div>
        )}
        <div className="flex justify-end gap-3">
          <button
            className={buttonClass('outline')}
            type="button"
            onClick={onClose}
            disabled={isSending}
          >
            Cancel
          </button>
          <button className={buttonClass('primary')} type="submit" disabled={isSending}>
            {isSending ? 'Saving…' : 'Save reading'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
