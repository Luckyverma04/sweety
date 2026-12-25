import { LoaderCircle } from 'lucide-react';
import { buttonClass } from './buttonClass.js';

// The button that sends a form before the login. The turning ring is the only loop of the app, and
// only while the person waits.
export default function SubmitButton({ isSending, sendingText, children }) {
  return (
    <button className={buttonClass('primary', 'px-4 h-12!')} type="submit" disabled={isSending}>
      {isSending && <LoaderCircle className="size-4 animate-spin" />}
      {isSending ? sendingText : children}
    </button>
  );
}
