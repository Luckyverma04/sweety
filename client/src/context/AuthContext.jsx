import { useEffect, useState } from 'react';
import { api, LOGIN_NEEDED } from '../api.js';
import { AuthContext } from './useAuth.js';

const NOBODY = { user: null, today: null };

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

  async function logIn(details) {
    await api('/api/auth/login', { method: 'POST', body: details });
    setProfile(await api('/api/auth/me'));
  }

  const value = { ...profile, isLoading, loadError, logIn };
  return <AuthContext value={value}>{children}</AuthContext>;
}
