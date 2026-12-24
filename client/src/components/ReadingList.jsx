import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../formatDate.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';
import ReadingForm from './ReadingForm.jsx';

// Each button names its slot for screen readers, because a page can hold 4 Edit buttons.
function SlotButtons({ label, hasReading, hasFocus, onOpen }) {
  const openText = hasReading ? 'Edit' : 'Add';

  return (
    <div className="buttons">
      <button
        className="button button-quiet"
        type="button"
        aria-label={`${openText} ${label}`}
        onClick={onOpen}
        autoFocus={hasFocus}
      >
        {openText}
      </button>
    </div>
  );
}

// The 4 slots of one day. showDate(date, action) starts this list again and loads the readings,
// so every save and cancel ends with it.
export default function ReadingList({ date, focusSlot, message, showDate }) {
  const [readings, setReadings] = useState(null);
  const [error, setError] = useState(null);
  const [openSlot, setOpenSlot] = useState(null);
  const isOnScreen = useRef(false);

  useEffect(() => {
    isOnScreen.current = true;
    return () => {
      isOnScreen.current = false;
    };
  }, []);

  useEffect(() => {
    api(`/api/readings?date=${encodeURIComponent(date)}`)
      .then((data) => setReadings(data.readings))
      .catch(setError);
  }, [date]);

  // A slow save must not pull the person back from another day or page.
  function finish(newDate, slot, result) {
    if (isOnScreen.current) showDate(newDate, { slot, message: result });
  }

  function handleSaved({ date: savedDate, slot }) {
    finish(savedDate, slot, `Saved: ${SLOT_LABELS[slot]}, ${formatDate(savedDate)}.`);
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
                      onOpen={() => setOpenSlot(slot)}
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
