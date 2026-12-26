import { Bell } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAuth } from '../context/useAuth.js';
import { buttonClass } from './buttonClass.js';
import ReminderCenter from './ReminderCenter.jsx';

// The bell in the header, with the number of unread reminders. It opens the list.
export default function ReminderBell({ notify }) {
  const { unreadReminders: unread = 0 } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef(null);

  // The dialog has no Radix trigger, so the keyboard would be left at the top of the page.
  function close() {
    setIsOpen(false);
    setTimeout(() => button.current?.focus());
  }

  return (
    <>
      <button
        ref={button}
        className={buttonClass('ghost', 'relative w-11')}
        type="button"
        aria-label={unread ? `Reminders, ${unread} unread` : 'Reminders'}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span
            className="absolute top-1 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent"
            aria-hidden="true"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {isOpen && <ReminderCenter notify={notify} onClose={close} onLeave={() => setIsOpen(false)} />}
    </>
  );
}
