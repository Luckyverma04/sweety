import { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth.js';
import FormField from './FormField.jsx';

// Calls onPick with every finished date, also with one after today: the server refuses that one.
export default function DatePicker({ label, date, onPick }) {
  const { today } = useAuth();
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
    <FormField
      label={label}
      name="day"
      type="date"
      max={today}
      value={typedDate ?? date}
      onChange={handleChange}
      onBlur={() => setTypedDate(null)}
    />
  );
}
