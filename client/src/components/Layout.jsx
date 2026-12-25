import { CalendarDays, ChartLine, LayoutDashboard } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import Logo from './Logo.jsx';
import ReminderBell from './ReminderBell.jsx';
import ThemeMenu from './ThemeMenu.jsx';
import Toast from './Toast.jsx';
import SiteMessage from './SiteMessage.jsx';
import UsageQuestion from './UsageQuestion.jsx';
import UserMenu from './UserMenu.jsx';

const PAGES = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/readings', label: 'Readings', Icon: CalendarDays },
  { to: '/reports', label: 'Reports', Icon: ChartLine },
];

// On a phone the links are a bar at the bottom, near the thumb. On a wider screen they are tabs of
// glass in the header. It is one list in both places, so a keyboard or a screen reader finds it
// only once. The current page is filled with the accent.
function MainNav() {
  return (
    <nav
      aria-label="Main"
      className={
        'app-nav fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface ' +
        'pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:rounded-2xl md:border ' +
        'md:bg-surface/85 md:p-1 md:shadow-card'
      }
    >
      {PAGES.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={
            'group flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-sm ' +
            'font-semibold text-ink-soft transition-colors hover:text-ink ' +
            'aria-[current=page]:text-ink md:h-11 md:flex-none md:flex-row md:gap-2 ' +
            'md:rounded-xl md:px-4 md:text-base md:hover:bg-quiet ' +
            'md:aria-[current=page]:bg-accent md:aria-[current=page]:text-on-accent'
          }
        >
          <span
            className={
              'grid h-8 w-14 place-items-center rounded-full transition-colors ' +
              'group-aria-[current=page]:bg-accent group-aria-[current=page]:text-on-accent ' +
              'md:size-auto md:bg-transparent! md:text-inherit!'
            }
          >
            <Icon className="size-5 md:size-4.5" aria-hidden="true" />
          </span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

// The content of a new page comes in with a short fade. It does not on the first page, nor when
// only the ?date= changes.
function usePageFade() {
  const { pathname } = useLocation();
  const content = useRef(null);
  const lastPath = useRef(pathname);

  useLayoutEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    // jsdom has no animate().
    if (content.current.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      content.current.animate([{ opacity: 0.4 }, { opacity: 1 }], 140);
    }
  }, [pathname]);

  return content;
}

// The frame around every page that needs a login. Pages get notify() to show a short message.
export default function Layout() {
  const [notice, setNotice] = useState(null);
  const notify = useCallback((text, isError = false) => setNotice({ text, isError }), []);
  const closeNotice = useCallback(() => setNotice(null), []);
  const content = usePageFade();
  const { user } = useAuth();

  return (
    <>
      <a
        className={
          'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 ' +
          'focus:rounded-lg focus:bg-raised focus:px-4 focus:py-2.5'
        }
        href="#content"
      >
        Skip to content
      </a>
      {/* Above the pages, so that an open menu is not drawn under the sky of the Dashboard. */}
      <header className="app-header relative z-20 px-4 pt-3 sm:px-6 print:hidden">
        <div className="tile md:glass mx-auto flex h-15 max-w-[81rem] items-center gap-6 rounded-2xl px-3 sm:px-4 lg:gap-8">
          <Logo />
          <MainNav />
          <div className="ml-auto flex items-center gap-1">
            {/* The owner is never reminded. */}
            {!user.isOwner && <ReminderBell notify={notify} />}
            <ThemeMenu />
            <UserMenu notify={notify} />
          </div>
        </div>
      </header>
      {/* The space at the bottom keeps the last lines above the bar on a phone. */}
      <main
        ref={content}
        id="content"
        tabIndex={-1}
        className="mx-auto max-w-[84rem] px-4 pt-4 pb-28 outline-none sm:px-6 md:pb-12 print:p-0"
      >
        <SiteMessage />
        <UsageQuestion notify={notify} />
        <Outlet context={{ notify }} />
      </main>
      <Toast notice={notice} onClose={closeNotice} />
    </>
  );
}
