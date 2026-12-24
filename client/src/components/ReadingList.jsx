import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../formatDate.js';
import { SLOT_LABELS, SLOTS } from '../slots.js';

// The 4 slots of one day. showDate(date) starts this list again and loads the readings.
export default function ReadingList({ date, showDate }) {
  const [readings, setReadings] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api(`/api/readings?date=${encodeURIComponent(date)}`)
      .then((data) => setReadings(data.readings))
      .catch(setError);
  }, [date]);

  return (
    <section className="panel day">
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
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
