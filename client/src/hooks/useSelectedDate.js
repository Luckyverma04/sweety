import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

// The date of the page. It is in the address, so a refresh keeps it and another page can link to it.
export function useSelectedDate() {
  const { today, lastDay = today } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') || today;

  // options are the router's: { replace: true } leaves no extra step for the Back button.
  function showDate(newDate, options) {
    // Today stays out of the address, so a page left open overnight moves on to the new day.
    setSearchParams(newDate === today ? {} : { date: newDate }, options);
  }

  // lastDay is the last day that can be looked at. It is after today only after a move west.
  return { date, today, lastDay, showDate };
}
