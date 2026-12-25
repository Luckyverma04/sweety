import { Link } from 'react-router-dom';
import { buttonClass } from '../components/buttonClass.js';
import Sky from '../components/sky/Sky.jsx';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-160 px-4 py-10 text-center md:py-16">
      <title>Page not found – Sweety</title>
      {/* The sun is almost gone behind the hill. The words are below, not over the picture. */}
      <div className="sky-frame sky-lost h-65 rounded-3xl lg:rounded-scene" style={{ '--at': '60deg' }}>
        <Sky />
      </div>
      <h1 className="title mt-8">Page not found</h1>
      <p className="mt-2 mb-6 text-ink-soft">This address does not exist.</p>
      <Link className={buttonClass('primary')} to="/">
        Go to the start page
      </Link>
    </div>
  );
}
