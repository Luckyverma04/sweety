import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useEffect } from 'react';

const TIME_ON_SCREEN = 6000;

// A short message about what just happened: { text, isError }. The box around it is always on the
// page, because a screen reader only announces changes inside a box it already knows.
export default function Toast({ notice, onClose }) {
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(onClose, TIME_ON_SCREEN);
    return () => clearTimeout(timer);
  }, [notice, onClose]);

  const Icon = notice?.isError ? CircleAlert : CircleCheck;

  return (
    <div
      className={
        'fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 flex ' +
        'justify-center md:right-8 md:bottom-8 md:justify-end print:hidden'
      }
      role="status"
      aria-live="polite"
    >
      {notice && (
        <div
          className={
            'toast flex max-w-md animate-appear items-center gap-3 rounded-xl border ' +
            'border-line bg-raised py-1.5 pr-1.5 pl-4 shadow-float'
          }
        >
          <Icon className={`size-5 shrink-0 ${notice.isError ? 'text-danger' : 'text-accent'}`} />
          <p>{notice.text}</p>
          <button
            className="grid size-11 shrink-0 place-items-center rounded-lg text-ink-soft hover:text-ink"
            type="button"
            aria-label="Close message"
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
