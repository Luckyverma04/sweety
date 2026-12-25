import { Link } from 'react-router-dom';
import { buttonClass } from '../components/buttonClass.js';
import Scene from '../components/Scene.jsx';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-160 px-4 py-10 md:py-16">
      <title>Page not found – Sweety</title>
      <div className="tile overflow-hidden text-center">
        <Scene name="not-found" className="h-56 w-full sm:h-80" />
        <div className="p-6 sm:p-8">
          <h1 className="title">Page not found</h1>
          <p className="mt-2 mb-5 text-ink-soft">This address does not exist.</p>
          <Link className={buttonClass('primary')} to="/">
            Go to the start page
          </Link>
        </div>
      </div>
    </div>
  );
}
