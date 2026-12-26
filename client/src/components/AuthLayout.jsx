import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import Scene from './Scene.jsx';
import Sky from './sky/Sky.jsx';
import ThemeMenu from './ThemeMenu.jsx';

// What each page shows: its picture above the form, the place of the sun in degrees from the top of
// its arc, and the words on the sky.
const SCENES = {
  '/login': { art: 'login', at: 18, line: 'A day has four moments.' },
  // The sun stands low on the left: a day begins.
  '/register': { art: 'register', at: -38, line: 'Start with one reading.' },
  '/verify-email': { art: 'verify', at: 6, line: 'The code is on its way.', isLong: true },
  '/forgot-password': { art: 'forgot', at: 6, line: 'It happens. The way back is short.' },
  '/reset-password': { art: 'reset', at: 6, line: 'Choose a new password.', isLong: true },
};

// The sun rises once, when Login is the first of these pages to open.
let hasRisen = false;

// The frame of every page for people who are not logged in: the sky and mountains on one side, the form on
// the other. On a phone they are a band above the form. They stay while the pages
// change, so they are not drawn anew each time.
export default function AuthLayout() {
  // The router also accepts /Login and /login/, and spellings such as /login// that are not in the
  // list. Those show what Login shows.
  const path = useLocation().pathname.toLowerCase().replace(/\/$/, '');
  const { art, at, line, isLong } = SCENES[path] ?? SCENES['/login'];
  const [rises] = useState(() => path === '/login' && !hasRisen);

  useEffect(() => {
    hasRisen = true;
  }, []);

  return (
    <div
      className={`auth ${isLong ? 'auth-long' : ''} relative grid min-h-dvh grid-rows-[var(--band)_1fr] md:grid-cols-[1.15fr_1fr] md:grid-rows-1`}
    >
      <header className="sky-frame sky-auth" style={{ '--at': `${at}deg` }}>
        <Sky rises={rises} />
        <Logo className="absolute top-5 left-5 [&_svg]:text-current md:top-10 md:left-10" />
        <p className="absolute top-28 left-10 max-w-[9em] text-[3.25rem] leading-14 font-light tracking-[-0.03em] max-lg:hidden">
          {line}
        </p>
      </header>
      <main className="auth-main flex flex-col p-4 md:p-8">
        {/* The button stands on the sky or the world, so it has its own patch behind it. */}
        <div className="auth-theme self-end rounded-xl bg-surface max-md:absolute max-md:top-3 max-md:right-3">
          <ThemeMenu />
        </div>
        <div className="auth-tile tile mx-auto my-2 w-full max-w-108 overflow-hidden md:my-auto">
          <Scene name={art} isFirst className="auth-art w-full" />
          <div className="auth-body p-5 sm:p-8">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
