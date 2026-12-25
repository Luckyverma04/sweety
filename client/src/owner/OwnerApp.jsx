import { Dialog } from 'radix-ui';
import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import LoadError from '../components/LoadError.jsx';
import NotFound from '../pages/NotFound.jsx';
import './owner.css';
import { OWNER_LOCKED, ownerApi } from './ownerApi.js';
import OwnerLayout from './OwnerLayout.jsx';
import OwnerLogin from './OwnerLogin.jsx';
import Activity from './pages/Activity.jsx';
import Emails from './pages/Emails.jsx';
import Features from './pages/Features.jsx';
import Feedback from './pages/Feedback.jsx';
import Health from './pages/Health.jsx';
import Overview from './pages/Overview.jsx';
import Performance from './pages/Performance.jsx';
import Person from './pages/Person.jsx';
import PrivacyOverview from './pages/PrivacyOverview.jsx';
import Security from './pages/Security.jsx';
import Sessions from './pages/Sessions.jsx';
import Settings from './pages/Settings.jsx';
import Users from './pages/Users.jsx';
import Website from './pages/Website.jsx';
import { OwnerContext } from './useOwner.js';

// The Control Center: asks if the console is open, and puts the login in front of it when not.
export default function OwnerApp() {
  // undefined while nobody knows, null while locked, else what the server says of the session.
  const [session, setSession] = useState();
  // The pages stay under the login once they were open, so filters and the place in a list stay.
  const [wasOpen, setWasOpen] = useState(false);
  const [unlocks, setUnlocks] = useState(0);
  const [loadError, setLoadError] = useState(null);

  // The number beside "Feedback" in the list of pages.
  const setOpenFeedback = useCallback((openFeedback) => {
    setSession((old) => old && { ...old, openFeedback });
  }, []);

  const open = useCallback((opened) => {
    setSession(opened);
    setWasOpen(true);
  }, []);

  useEffect(() => {
    ownerApi('/session')
      .then(open)
      .catch((error) => (error.status === 403 ? setSession(null) : setLoadError(error)));
    const lock = () => setSession(null);
    window.addEventListener(OWNER_LOCKED, lock);
    return () => window.removeEventListener(OWNER_LOCKED, lock);
  }, [open]);

  function handleLogin(opened) {
    open(opened);
    setUnlocks((count) => count + 1);
  }

  async function lock() {
    await ownerApi('/logout', { method: 'POST' });
    setSession(null);
  }

  if (!wasOpen) {
    return (
      <main className="grid min-h-dvh content-start justify-items-center gap-4 bg-page px-4 py-12 md:py-24">
        {loadError && <LoadError error={loadError} onRetry={() => window.location.reload()} />}
        {session === null && <OwnerLogin onOpen={handleLogin} />}
        {session === undefined && !loadError && <p role="status">Loading…</p>}
      </main>
    );
  }

  const value = {
    confirmedUntil: session?.confirmedUntil,
    timeZone: session?.timeZone,
    isDemoData: session?.isDemoData,
    unlocks,
    openFeedback: session?.openFeedback,
    setOpenFeedback,
    confirmed: (confirmedUntil) => setSession((old) => ({ ...old, confirmedUntil })),
    lock,
  };

  return (
    <OwnerContext value={value}>
      <Routes>
        <Route element={<OwnerLayout />}>
          <Route index element={<Overview />} />
          <Route path="activity" element={<Activity />} />
          <Route path="website" element={<Website />} />
          <Route path="features" element={<Features />} />
          <Route path="emails" element={<Emails />} />
          <Route path="health" element={<Health />} />
          <Route path="performance" element={<Performance />} />
          <Route path="settings" element={<Settings />} />
          <Route path="feedback" element={<Feedback />} />
          <Route path="privacy" element={<PrivacyOverview />} />
          <Route path="users" element={<Users />} />
          <Route path="users/:id" element={<Person />} />
          <Route path="sessions" element={<Sessions />} />
          <Route path="security" element={<Security />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Dialog.Root open={session === null}>
        <Dialog.Portal>
          {/* Over the whole page and not see-through: someone who locks walks away. */}
          <Dialog.Content
            className="fixed inset-0 z-50 grid content-start justify-items-center overflow-y-auto bg-page px-4 py-12 md:py-24"
            aria-describedby={undefined}
            onEscapeKeyDown={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <OwnerLogin onOpen={handleLogin} Title={Dialog.Title} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </OwnerContext>
  );
}
