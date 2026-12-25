import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import Layout from './Layout.jsx';
import Logo from './Logo.jsx';
import ThemeMenu from './ThemeMenu.jsx';

// The privacy page is for everyone: inside the app when logged in, on its own otherwise.
export default function PrivacyFrame() {
  const { user } = useAuth();
  if (user) return <Layout key={user.id} />;

  return (
    <>
      <header className="tile mx-4 mt-3 flex h-15 items-center justify-between rounded-2xl px-4 sm:mx-auto sm:max-w-[45rem]">
        <Link className="inline-flex min-h-11 items-center" to="/login" aria-label="Sweety, to the login">
          <Logo />
        </Link>
        <ThemeMenu />
      </header>
      <main className="mx-auto max-w-3xl px-4 pt-4 pb-16 sm:px-6">
        <Outlet />
      </main>
    </>
  );
}
