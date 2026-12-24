import { Link } from 'react-router-dom';
import { buttonClass } from '../components/buttonClass.js';
import DayArc from '../components/DayArc.jsx';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <title>Page not found – Sweety</title>
      <DayArc className="mb-10 h-28" />
      <h1 className="text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-2 mb-6 text-ink-soft">This address does not exist.</p>
      <Link className={buttonClass('primary')} to="/">
        Go to the start page
      </Link>
    </div>
  );
}
