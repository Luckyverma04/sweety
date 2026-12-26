import { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth.js';

// Calls onPick with every finished date, also with one that is too late: the server refuses that one.
export default function DatePicker({ label, date, onPick, autoFocus }) {
  const { today, lastDay = today } = useAuth();
  // What the picker holds while the person is using it. It can be unfinished.
  const [typedDate, setTypedDate] = useState(null);

  // Back and Forward change the date while the picker keeps the focus, so onBlur never runs.
  useEffect(() => {
    const forgetTypedDate = () => setTypedDate(null);
    window.addEventListener('popstate', forgetTypedDate);
    return () => window.removeEventListener('popstate', forgetTypedDate);
  }, []);

  function handleChange(event) {
    const { value } = event.target;
    setTypedDate(value);
    // An unfinished date is '', and while 2026 is typed the year is 0002, 0020 and 0202.
    if (value >= '1000') onPick(value);
  }

  return (
    <input
      className="h-11 min-w-fit flex-1 rounded-xl border-[1.5px] border-line-strong bg-surface px-3"
      aria-label={label}
      // Only after a press on the button that opens it.
      autoFocus={autoFocus}
      type="date"
      max={lastDay}
      value={typedDate ?? date}
      onChange={handleChange}
      onBlur={() => setTypedDate(null)}
    />
  );
}
