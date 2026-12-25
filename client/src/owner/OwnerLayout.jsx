import { Lock, Menu as MenuIcon, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { buttonClass } from '../components/buttonClass.js';
import Logo from '../components/Logo.jsx';
import Toast from '../components/Toast.jsx';
import { formatTime } from './format.js';
import { NAV } from './nav.js';
import { useOwner } from './useOwner.js';

// top is what stands over the list, inside the navigation so that it belongs to a landmark.
function Links({ onChoose, top }) {
  const { openFeedback } = useOwner();

  return (
    <nav aria-label="Control Center">
      {top}
      {NAV.map(({ group, pages }) => (
        <div key={group ?? 'start'}>
          {group && <p className="px-3 pt-4 pb-1 text-sm text-ink-soft">{group}</p>}
          <ul>
            {pages.map(({ to, label }) => (
              <li key={to}>
                <NavLink
                  className={
                    'flex h-11 items-center rounded-[10px] px-3 text-ink hover:bg-quiet ' +
                    'aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold md:h-9'
                  }
                  to={to}
                  end={to === '/owner'}
                  onClick={onChoose}
                >
                  {label}
                  {to === '/owner/feedback' && openFeedback > 0 && (
                    <span className="ml-auto font-semibold">
                      <span className="sr-only">, not done: </span>
                      {openFeedback}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Name() {
  return (
    <p className="px-3 pb-4">
      <Logo />
      <span className="block pl-9.5 text-sm text-ink-soft">Owner</span>
    </p>
  );
}

// The same list behind a button, on a phone.
function PhoneMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger className={buttonClass('outline', 'px-3.5')}>
        <MenuIcon className="size-4" aria-hidden="true" />
        Menu
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-shade" />
        <Dialog.Content
          className="owner-night fixed inset-y-0 right-0 z-50 w-72 max-w-full animate-appear overflow-y-auto p-3"
          aria-describedby={undefined}
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="px-3 font-semibold">Menu</Dialog.Title>
            <Dialog.Close className={buttonClass('ghost', 'w-11')} aria-label="Close menu">
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <Links onChoose={close} />
          <Link
            className="mt-4 flex h-11 items-center border-t border-line px-3 text-ink"
            to="/dashboard"
          >
            Back to my diary
          </Link>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// "Confirmed until 14:52", or that the next change asks for a code. It is looked at again when
// that moment comes.
function ConfirmedUntil() {
  const { confirmedUntil, timeZone } = useOwner();
  const [now, setNow] = useState(Date.now);
  const until = new Date(confirmedUntil).getTime();

  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [until]);

  if (!(until > now)) return <p>A change will ask for a new code</p>;
  return <p>Confirmed until {formatTime(confirmedUntil, timeZone)}</p>;
}

// The frame of the console: the night rail, and the bar over the work.
export default function OwnerLayout() {
  const owner = useOwner();
  const [notice, setNotice] = useState(null);
  const notify = useCallback((text, isError = false) => setNotice({ text, isError }), []);
  const closeNotice = useCallback(() => setNotice(null), []);

  async function handleLock() {
    try {
      await owner.lock();
    } catch (error) {
      notify(error.message, true);
    }
  }

  return (
    <div className="min-h-dvh bg-page md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <a
        className={
          'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 ' +
          'focus:rounded-lg focus:bg-raised focus:px-4 focus:py-2.5'
        }
        href="#content"
      >
        Skip to content
      </a>
      <div className="owner-night hidden border-r border-line px-3 py-5 md:block">
        <div className="sticky top-5">
          <Links top={<Name />} />
        </div>
      </div>
      <div className="min-w-0">
        <header className="owner-bar flex h-16 items-center gap-2 border-b border-line px-4 md:gap-4 md:px-8">
          <p className="mr-auto md:hidden">
            <Logo name="Owner" />
          </p>
          <div className="mr-auto hidden text-ink-soft md:block">
            <ConfirmedUntil />
          </div>
          {owner.isDemoData && <p className="hidden font-semibold md:block">Invented data</p>}
          <Link className="hidden min-h-11 items-center text-ink-soft hover:text-ink md:flex" to="/dashboard">
            Back to my diary
          </Link>
          <button className={buttonClass('outline', 'px-3.5')} type="button" onClick={handleLock}>
            <Lock className="size-4" aria-hidden="true" />
            Lock
          </button>
          <div className="md:hidden">
            <PhoneMenu />
          </div>
        </header>
        <main id="content" tabIndex={-1} className="max-w-310 px-4 pt-6 pb-16 outline-none md:px-8">
          {/* On a phone the bar has no room for it. */}
          {owner.isDemoData && <p className="mb-3 font-semibold md:hidden">Invented data</p>}
          <Outlet context={{ notify }} />
        </main>
      </div>
      <Toast notice={notice} onClose={closeNotice} />
    </div>
  );
}
