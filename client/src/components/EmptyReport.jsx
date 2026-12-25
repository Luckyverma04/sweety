import { Link } from 'react-router-dom';
import { formatDate } from '../dates.js';
import { useApi } from '../hooks/useApi.js';
import { buttonClass } from './buttonClass.js';
import Scene from './Scene.jsx';

// On the narrowest phones the words need 2 lines.
const WRAPS = 'h-auto! min-h-11 px-4 py-2 whitespace-normal!';

// A period without readings: what to do about it, and the way to the newest day that has any.
export default function EmptyReport({ to }) {
  // Without dates the API lists every reading, the newest day first.
  const { data } = useApi('/api/readings');
  const lastDay = data?.readings?.[0]?.date;

  return (
    <section className="tile grid items-center overflow-hidden md:grid-cols-[1fr_1.2fr]">
      <Scene name="empty-report" className="h-40 w-full md:h-full md:min-h-72 print:hidden" />
      <div className="p-5 sm:p-8">
        <p className="text-2xl font-bold">No readings for this period yet.</p>
        <p className="mt-2 max-w-prose text-ink-soft">
          Add a reading and this report shows its highest, lowest and average value. A day without
          readings is left out, never counted as zero.
        </p>
        {/* Room for the second button, so nothing moves when it is known. */}
        <div
          className={`mt-5 flex flex-wrap content-start gap-3 sm:min-h-11 print:hidden ${data ? '' : 'min-h-25'}`}
        >
          {/* The last day of the period. For Monthly, the selected date would be a month too late. */}
          <Link className={buttonClass('primary', WRAPS)} to={`/readings?date=${to}`}>
            Add a reading for {formatDate(to)}
          </Link>
          {lastDay && (
            <Link className={buttonClass('outline', WRAPS)} to={`/reports/daily?date=${lastDay}`}>
              Go to the last day with readings
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
