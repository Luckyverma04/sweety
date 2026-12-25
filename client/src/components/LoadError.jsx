import { buttonClass } from './buttonClass.js';
import ErrorMessage from './ErrorMessage.jsx';

// Shown in place of data that did not load.
export default function LoadError({ error, onRetry }) {
  return (
    <div className="grid justify-items-start gap-4 rounded-card border border-line bg-surface p-5 shadow-card">
      <ErrorMessage>{error.message}</ErrorMessage>
      {/* When the date is wrong, trying again cannot help. */}
      {!error.field && (
        <button className={buttonClass('primary')} type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
