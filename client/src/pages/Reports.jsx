import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import DatePicker from '../components/DatePicker.jsx';
import ReportDetails from '../components/ReportDetails.jsx';
import { useAuth } from '../context/useAuth.js';
import NotFound from './NotFound.jsx';

// The type is the report's name in the web address, here and in the API.
const REPORTS = [
  { type: 'daily', label: 'Daily', covers: 'The selected date.' },
  {
    type: 'month-to-date',
    label: 'Month-to-date',
    covers: 'From the 1st of the month to the selected date.',
  },
  { type: 'monthly', label: 'Monthly', covers: 'The whole month before the selected date.' },
];

export default function Reports() {
  const { today } = useAuth();
  const { type = 'daily' } = useParams();
  const { key, search } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') || today;
  const report = REPORTS.find((one) => one.type === type);

  function showDate(newDate) {
    // Today stays out of the address, so a page left open overnight moves on to the new day.
    setSearchParams(newDate === today ? {} : { date: newDate }, { replace: true });
  }

  if (!report) return <NotFound />;

  return (
    <>
      <h1>Reports</h1>
      {/* Links and not buttons: each report has its own address, so Back and a refresh work. */}
      <nav className="tabs" aria-label="Report">
        {REPORTS.map((one) => (
          <Link
            key={one.type}
            to={`/reports/${one.type}${search}`}
            aria-current={one === report ? 'page' : undefined}
          >
            {one.label}
          </Link>
        ))}
      </nav>
      {/* Back can change the tab while the picker has the focus. A new picker drops what was typed. */}
      <DatePicker key={type} label="Selected date" date={date} onPick={showDate} />
      {/* The router makes a new key for every link and showDate. A new key starts a new report,
          so a slow answer for an old one has nowhere to go. */}
      <ReportDetails
        key={`${date} ${key}`}
        type={type}
        covers={report.covers}
        date={date}
        onRetry={() => showDate(date)}
      />
    </>
  );
}
