import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import Sky from './sky/Sky.jsx';
import ThemeMenu from './ThemeMenu.jsx';

// What each page shows of the valley: the thing by the water, the place of the sun in degrees from
// the top of its arc, and the words on the picture.
const SCENES = {
  '/login': { prop: 'cabin', at: 18, line: 'A day has four moments.' },
  // The sun stands low on the left: a day begins.
  '/register': { prop: 'tree', at: -38, line: 'Start with one reading.' },
  '/verify-email': { prop: 'mailbox', at: 6, line: 'The code is on its way.' },
  '/forgot-password': { prop: 'lantern', at: 34, line: 'It happens. The way back is short.' },
  '/reset-password': { prop: 'lantern', at: 34, line: 'Choose a new password.' },
};

// The sun rises once, when Login is the first of these pages to open.
let hasRisen = false;

// The frame of every page for people who are not logged in: the valley on one side, the form on
// the other. On a phone the valley is a band above the form. The valley stays while the pages
// change, so it is not drawn anew each time.
export default function AuthLayout() {
  // The router also accepts /Login and /login/, and spellings such as /login// that are not in the
  // list. Those show the valley of Login.
  const path = useLocation().pathname.toLowerCase().replace(/\/$/, '');
  const { prop, at, line } = SCENES[path] ?? SCENES['/login'];
  const [rises] = useState(() => path === '/login' && !hasRisen);

  useEffect(() => {
    hasRisen = true;
  }, []);

  return (
    <div className="grid min-h-dvh grid-rows-[240px_1fr] bg-surface md:grid-cols-[1.15fr_1fr] md:grid-rows-1">
      <header className="sky-frame sky-auth" style={{ '--at': `${at}deg` }}>
        <Sky prop={prop} rises={rises} />
        <Logo className="absolute top-5 left-5 [&_svg]:text-current md:top-10 md:left-10" />
        <p className="absolute top-28 left-12 max-w-[9em] text-[3.25rem] leading-14 font-light tracking-[-0.03em] max-lg:hidden">
          {line}
        </p>
      </header>
      <main className="relative flex p-5 md:p-8">
        <div className="absolute top-7 right-3 md:top-8 md:right-8">
          <ThemeMenu />
        </div>
        <div className="mx-auto w-full max-w-90 pt-3 md:my-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
