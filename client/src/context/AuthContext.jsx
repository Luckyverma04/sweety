import { useEffect, useState } from 'react';
import { api, LOGIN_NEEDED } from '../api.js';
import { AuthContext } from './useAuth.js';

const NOBODY = { user: null, today: null, hasLoggedOut: false };

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(NOBODY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    async function loadProfile() {
      try {
        setProfile(await api('/api/auth/me'));
      } catch (error) {
        // 401 only means that nobody is logged in.
        if (error.status !== 401) setLoadError(error.message);
      }
      setIsLoading(false);
    }
    loadProfile();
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
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', reloadIfRestored);
    return () => window.removeEventListener('pageshow', reloadIfRestored);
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
