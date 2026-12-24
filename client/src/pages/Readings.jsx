import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import FormField from '../components/FormField.jsx';
import ReadingList from '../components/ReadingList.jsx';
import { useAuth } from '../context/useAuth.js';

export default function Readings() {
  const { today } = useAuth();
  const { key } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  // In the address, so a refresh keeps it and another page can link to a date.
  const date = searchParams.get('date') || today;
  // What the date picker holds while the person is using it. It can be unfinished.
  const [typedDate, setTypedDate] = useState(null);
  // What the person just did: the message to show, and the slot that gets the focus back.
  const [lastAction, setLastAction] = useState({});

  function showDate(newDate, action = {}) {
    setLastAction(action);
    // Today stays out of the address, so a page left open overnight moves on to the new day.
    setSearchParams(newDate === today ? {} : { date: newDate }, { replace: true });
  }

  function handleDateChange(event) {
    const { value } = event.target;
    setTypedDate(value);
    // An unfinished date is '', and while 2026 is typed the year is 0002, 0020 and 0202.
    if (value >= '1000') showDate(value);
  }

  return (
    <>
      <h1>Readings</h1>
      <FormField
        label="Show readings for"
        name="day"
        type="date"
        max={today}
        value={typedDate ?? date}
        onChange={handleDateChange}
        onBlur={() => setTypedDate(null)}
      />
      {/* The router makes a new key for every showDate. A new key starts a new list, so a slow
          answer for an old date has nowhere to go. */}
      <ReadingList
        key={`${date} ${key}`}
        date={date}
        focusSlot={lastAction.slot}
        message={lastAction.message}
        showDate={showDate}
      />
    </>
  );
}
