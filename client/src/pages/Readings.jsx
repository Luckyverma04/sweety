import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import DatePicker from '../components/DatePicker.jsx';
import ReadingList from '../components/ReadingList.jsx';
import { useAuth } from '../context/useAuth.js';

export default function Readings() {
  const { today } = useAuth();
  const { key } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  // In the address, so a refresh keeps it and another page can link to a date.
  const date = searchParams.get('date') || today;
  // What the person just did: the message to show, and the slot that gets the focus back.
  const [lastAction, setLastAction] = useState({});
  // A link or Back can show another day, and the message must not follow to it.
  const { slot, message } = lastAction.date === date ? lastAction : {};

  function showDate(newDate, action = {}) {
    setLastAction({ ...action, date: newDate });
    // Today stays out of the address, so a page left open overnight moves on to the new day.
    setSearchParams(newDate === today ? {} : { date: newDate }, { replace: true });
  }

  return (
    <>
      <h1>Readings</h1>
      <DatePicker label="Show readings for" date={date} onPick={showDate} />
      {/* The router makes a new key for every showDate. A new key starts a new list, so a slow
          answer for an old date has nowhere to go. */}
      <ReadingList
        key={`${date} ${key}`}
        date={date}
        focusSlot={slot}
        message={message}
        showDate={showDate}
      />
    </>
  );
}
