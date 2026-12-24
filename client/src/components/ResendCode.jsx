import { useEffect, useState } from 'react';
import { buttonClass } from './buttonClass.js';

const countSecondsUntil = (time) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

const formatWait = (seconds) => (seconds > 90 ? `${Math.ceil(seconds / 60)} min` : `${seconds} s`);

// The button for a new code, with the time until it works. onResend answers true when it went well.
export default function ResendCode({ resendAt, onResend }) {
  const [secondsLeft, setSecondsLeft] = useState(() => countSecondsUntil(resendAt));
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const isBlocked = isSending || secondsLeft > 0;
  const wait = secondsLeft > 0 ? ` in ${formatWait(secondsLeft)}` : '';

  useEffect(() => {
    const update = () => setSecondsLeft(countSecondsUntil(resendAt));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  async function handleClick() {
    if (isBlocked) return;
    setIsSending(true);
    setMessage('');
    if (await onResend()) setMessage('Please look in your inbox again. Only the newest code works.');
    setIsSending(false);
  }

  return (
    <div className="mt-5 grid gap-3">
      <p className="text-ink-soft">No email after a minute? Look in your spam folder too.</p>
      {/* aria-disabled and not disabled: a disabled button would lose the keyboard focus. */}
      <button
        className={buttonClass(
          'outline',
          'px-4 tabular-nums aria-disabled:cursor-default aria-disabled:opacity-60'
        )}
        type="button"
        aria-disabled={isBlocked}
        onClick={handleClick}
      >
        {isSending ? 'Sending…' : `Send a new code${wait}`}
      </button>
      {/* A screen reader reads this text aloud, and not every second of the wait. */}
      <p role="status">{message}</p>
    </div>
  );
}
