import { CalendarDays, ChartLine, LayoutDashboard } from 'lucide-react';
import { useCallback, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import Logo from './Logo.jsx';
import ThemeMenu from './ThemeMenu.jsx';
import Toast from './Toast.jsx';
import UserMenu from './UserMenu.jsx';

const PAGES = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/readings', label: 'Readings', Icon: CalendarDays },
  { to: '/reports', label: 'Reports', Icon: ChartLine },
];

// On a phone the links are a bar at the bottom, near the thumb. On a wider screen they are in the
// header. It is one list in both places, so a keyboard or a screen reader finds it only once.
function MainNav() {
  return (
    <nav
      aria-label="Main"
      className="app-nav fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:border-0 md:bg-transparent md:pb-0"
    >
      {PAGES.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-sm font-semibold text-ink-soft transition-colors hover:text-ink aria-[current=page]:text-accent md:h-11 md:flex-none md:flex-row md:rounded-lg md:px-4 md:text-base md:aria-[current=page]:bg-accent-soft"
        >
          <Icon className="size-5 md:hidden" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

// The frame around every page that needs a login. Pages get notify() to show a short message.
export default function Layout() {
  const [notice, setNotice] = useState(null);
  const notify = useCallback((text, isError = false) => setNotice({ text, isError }), []);
  const closeNotice = useCallback(() => setNotice(null), []);

  return (
    <>
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-raised focus:px-4 focus:py-2.5"
        href="#content"
      >
        Skip to content
      </a>
      {/* Above the pages, so that an open menu is not drawn under the sky of the Dashboard. */}
      <header className="app-header relative z-20 border-b border-line bg-surface print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6">
          <Logo />
          <MainNav />
          <div className="ml-auto flex items-center gap-1">
            <ThemeMenu />
            <UserMenu notify={notify} />
          </div>
        </div>
      </header>
      {/* The space at the bottom keeps the last lines above the bar on a phone. */}
      <main
        id="content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 pt-6 pb-28 outline-none sm:px-6 md:pt-10 md:pb-16 print:p-0"
      >
        <Outlet context={{ notify }} />
      </main>
      <Toast notice={notice} onClose={closeNotice} />
    </>
  );
}
