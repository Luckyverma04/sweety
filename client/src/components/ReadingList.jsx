import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../formatDate.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';
import ReadingForm from './ReadingForm.jsx';

// Each button names its slot for screen readers, because a page can hold 4 Edit buttons.
function SlotButtons({ label, hasReading, hasFocus, disabled, onOpen, onDelete }) {
  const openText = hasReading ? 'Edit' : 'Add';

  return (
    <div className="buttons">
      <button
        className="button button-quiet"
        type="button"
        aria-label={`${openText} ${label}`}
        onClick={onOpen}
        disabled={disabled}
        autoFocus={hasFocus}
      >
        {openText}
      </button>
      {hasReading && (
        <button
          className="button button-quiet"
          type="button"
          aria-label={`Delete ${label}`}
          onClick={onDelete}
          disabled={disabled}
        >
          Delete
        </button>
      )}
    </div>
  );
}

// The 4 slots of one day. showDate(date, action) starts this list again and loads the readings,
// so every save, delete and cancel ends with it.
export default function ReadingList({ date, focusSlot, message, showDate }) {
  const [readings, setReadings] = useState(null);
  const [error, setError] = useState(null);
  const [openSlot, setOpenSlot] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const isOnScreen = useRef(false);

  useEffect(() => {
    isOnScreen.current = true;
    return () => {
      isOnScreen.current = false;
    };
  }, []);

  useEffect(() => {
    // In development React asks twice. Only the second answer counts, so an error from one
    // request never shows above the readings from the other.
    let isCurrent = true;
    api(`/api/readings?date=${encodeURIComponent(date)}`)
      .then((data) => isCurrent && setReadings(data.readings))
      .catch((failure) => isCurrent && setError(failure));
    return () => {
      isCurrent = false;
    };
  }, [date]);

  // A slow save or delete must not pull the person back from another day or page.
  function finish(newDate, slot, result) {
    if (isOnScreen.current) showDate(newDate, { slot, message: result });
  }

  function handleSaved({ date: savedDate, slot }) {
    finish(savedDate, slot, `Saved: ${SLOT_LABELS[slot]}, ${formatDate(savedDate)}.`);
  }

  function openForm(slot) {
    // The error of a failed delete is old news now, and the form may show the same one.
    setError(null);
    setOpenSlot(slot);
  }

  async function handleDelete({ id, slot, value }) {
    const label = SLOT_LABELS[slot];
    if (!window.confirm(`Delete the ${label} reading (${value} mg/dl)?`)) return;
    setIsDeleting(true);
    setError(null);
    try {
      await api(`/api/readings/${id}`, { method: 'DELETE' });
      finish(date, slot, `Deleted: ${label}, ${formatDate(date)}.`);
    } catch (failure) {
      if (failure.status === 404) {
        // Another tab deleted it first, so this list is out of date.
        finish(date, slot, failure.message);
        return;
      }
      setError(failure);
      setIsDeleting(false);
    }
  }

  return (
    <section className="panel day">
      {/* Old news next to an open form or an error would only confuse. */}
      {message && !openSlot && !error && (
        <p className="message" role="status">
          {message}
        </p>
      )}
      {!readings && !error && <p>Loading…</p>}
      {error && (
        <p className="message message-error" role="alert">
          {error.message}
        </p>
      )}
      {/* The readings did not load. When the date is wrong, trying again cannot help. */}
      {!readings && error && !error.field && (
        <button className="button" type="button" onClick={() => showDate(date)}>
          Try again
        </button>
      )}
      {readings && (
        <>
          <h2>{formatDate(date)}</h2>
          {readings.length === 0 && <p>No readings for this day yet.</p>}
          <ul>
            {SLOTS.map((slot) => {
              const reading = readings.find((one) => one.slot === slot);
              return (
                <li key={slot}>
                  <div className="slot-text">
                    <h3>{SLOT_LABELS[slot]}</h3>
                    {reading && (
                      <span>
                        <strong>{reading.value}</strong> mg/dl
                      </span>
                    )}
                  </div>
                  {slot === openSlot && (
                    <ReadingForm
                      reading={reading ?? { date, slot }}
                      onSaved={handleSaved}
                      onCancel={() => showDate(date, { slot })}
                    />
                  )}
                  {/* Hidden while a form is open, so no other button can throw away what was typed. */}
                  {!openSlot && (
                    <SlotButtons
                      label={SLOT_LABELS[slot]}
                      hasReading={Boolean(reading)}
                      hasFocus={slot === focusSlot}
                      disabled={isDeleting}
                      onOpen={() => openForm(slot)}
                      onDelete={() => handleDelete(reading)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
