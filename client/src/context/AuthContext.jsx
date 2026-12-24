import { useEffect, useState } from 'react';
import { api, LOGIN_NEEDED } from '../api.js';
import { AuthContext } from './useAuth.js';

const NOBODY = { user: null, today: null, hasLoggedOut: false };

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(NOBODY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    // React runs this twice in development. A late first answer must not undo a later log out.
    let isCurrent = true;
    async function loadProfile() {
      try {
        const loaded = await api('/api/auth/me');
        if (isCurrent) setProfile(loaded);
      } catch (error) {
        // 401 only means that nobody is logged in.
        if (isCurrent && error.status !== 401) setLoadError(error.message);
      }
      if (isCurrent) setIsLoading(false);
    }
    loadProfile();
    return () => {
      isCurrent = false;
    };
  }, []);

  // A login can expire while the app is open. The next request then gets a 401.
  useEffect(() => {
    const forgetUser = () => setProfile(NOBODY);
    window.addEventListener(LOGIN_NEEDED, forgetUser);
    return () => window.removeEventListener(LOGIN_NEEDED, forgetUser);
  }, []);

  // Back can restore a page from the browser's memory, with the user who was logged in then.
  useEffect(() => {
    const reloadIfRestored = (event) => {
      if (!event.persisted) return;
      // The old page stays visible until the server answers the reload, so hide it at once.
      setIsLoading(true);
      window.location.reload();
    };
    window.addEventListener('pageshow', reloadIfRestored);
    return () => window.removeEventListener('pageshow', reloadIfRestored);
  }, []);

  // A tab can stay open past midnight, or someone else can log in from another tab. Only the server
  // knows, so ask it again when the person comes back to this one.
  useEffect(() => {
    async function refreshProfile() {
      if (document.visibilityState !== 'visible') return;
      try {
        const fresh = await api('/api/auth/me');
        // Someone who logged out while this was on its way must stay logged out.
        setProfile((current) => (current.user ? fresh : current));
      } catch {
        // Nobody asked for this, so it stays silent. The next thing the person does shows the error.
      }
    }
    document.addEventListener('visibilitychange', refreshProfile);
    return () => document.removeEventListener('visibilitychange', refreshProfile);
  }, []);

  async function logIn(details) {
    await api('/api/auth/login', { method: 'POST', body: details });
    setProfile(await api('/api/auth/me'));
  }

  async function logOut() {
    await api('/api/auth/logout', { method: 'POST' });
    setProfile({ ...NOBODY, hasLoggedOut: true });
  }

  const value = { ...profile, isLoading, loadError, logIn, logOut };
  return <AuthContext value={value}>{children}</AuthContext>;
}
