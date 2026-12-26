import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ACCOUNT_CHANGED,
  api,
  confirmLogin,
  getFirstProfile,
  LOGIN_NEEDED,
  setAccountId,
  setSharingUsage,
} from '../api.js';
import { noteAppOpened } from '../usageEvents.js';
import { USAGE_VERSION } from '../usageVersion.js';
import { AuthContext } from './useAuth.js';

const NOBODY = { user: null, today: null, hour: null, hasLoggedOut: false };
const LOGIN_CHANGED = 'login-changed';
// Longer than a server that is awake ever needs.
const SLOW_AFTER = 4_000;

// The browser sends a "storage" event to every other tab and window of the app. Only the time is
// stored, never anything about the login.
function tellOtherTabs() {
  localStorage.setItem(LOGIN_CHANGED, Date.now());
}

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(NOBODY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isSlow, setIsSlow] = useState(false);
  // The email and password of someone who still has to enter the code from the email. They are kept
  // in memory only, so after a refresh VerifyEmail asks for the password again.
  const [typed, setTyped] = useState(null);
  const userId = profile.user?.id;

  // A layout effect runs before the other effects, so also the first request of a new page has the id.
  useLayoutEffect(() => {
    setAccountId(userId);
    setSharingUsage(profile.usage === 'on');
  }, [userId, profile.usage]);

  useEffect(() => {
    // React runs this twice in development. A late first answer must not undo a later log out.
    let isCurrent = true;
    const slowTimer = setTimeout(() => setIsSlow(true), SLOW_AFTER);
    async function loadProfile() {
      try {
        const loaded = await getFirstProfile();
        if (isCurrent) {
          setProfile(loaded);
          noteAppOpened(loaded);
        }
      } catch (error) {
        // 401 only means that nobody is logged in.
        if (isCurrent && error.status !== 401) setLoadError(error.message);
      }
      if (!isCurrent) return;
      clearTimeout(slowTimer);
      // Another tab can make this one load again, and that must not start with the message.
      setIsSlow(false);
      setIsLoading(false);
    }
    loadProfile();
    return () => {
      isCurrent = false;
      clearTimeout(slowTimer);
    };
  }, []);

  // A login can expire while the app is open. The next request then gets a 401.
  useEffect(() => {
    const forgetUser = () => setProfile(NOBODY);
    window.addEventListener(LOGIN_NEEDED, forgetUser);
    return () => window.removeEventListener(LOGIN_NEEDED, forgetUser);
  }, []);

  // Back can restore a page from the browser's memory, and another tab can log in or out. The message
  // of that tab can be late or missing, but then the server refuses the next request of this page.
  // Each time this page may show the wrong person, so load it again.
  useEffect(() => {
    function reload() {
      // The old page stays visible until the server answers the reload, so hide it at once.
      setIsLoading(true);
      window.location.reload();
    }
    function reloadIfRestored(event) {
      if (event.persisted) reload();
    }
    function reloadIfLoginChanged(event) {
      if (event.key === LOGIN_CHANGED) reload();
    }
    window.addEventListener('pageshow', reloadIfRestored);
    window.addEventListener('storage', reloadIfLoginChanged);
    window.addEventListener(ACCOUNT_CHANGED, reload);
    return () => {
      window.removeEventListener('pageshow', reloadIfRestored);
      window.removeEventListener('storage', reloadIfLoginChanged);
      window.removeEventListener(ACCOUNT_CHANGED, reload);
    };
  }, []);

  // A tab can stay open past midnight. Only the server knows the new date and hour, so ask it
  // again when the person comes back to the tab.
  useEffect(() => {
    if (!userId) return undefined;
    // An answer that arrives after a log out or another login is about the wrong person.
    let isCurrent = true;
    async function refreshProfile() {
      if (document.visibilityState !== 'visible') return;
      try {
        const fresh = await api('/api/auth/me');
        if (isCurrent) setProfile(fresh);
      } catch {
        // Nobody asked for this, so it shows no message. A 401 still leads to Login, through api().
      }
    }
    document.addEventListener('visibilitychange', refreshProfile);
    return () => {
      isCurrent = false;
      document.removeEventListener('visibilitychange', refreshProfile);
    };
  }, [userId]);

  // VerifyEmail sends the code to its own address. An answer without a user means that this person
  // has to enter a code first.
  async function logIn(details, path = '/api/auth/login') {
    const answer = await api(path, { method: 'POST', body: details });
    if (!answer.user) return answer;
    tellOtherTabs();
    setProfile(await confirmLogin('/api/auth/me'));
    setTyped(null);
    return answer;
  }

  async function chooseUsage(share) {
    const body = share ? { share, version: USAGE_VERSION } : { share };
    await api('/api/auth/usage', { method: 'PUT', body });
    setProfile((old) => ({ ...old, usage: share ? 'on' : 'off' }));
  }

  async function deleteAccount(password) {
    await api('/api/auth/account', { method: 'DELETE', body: { password } });
    tellOtherTabs();
    setProfile({ ...NOBODY, hasLoggedOut: true });
  }

  async function logOut() {
    await api('/api/auth/logout', { method: 'POST' });
    tellOtherTabs();
    setProfile({ ...NOBODY, hasLoggedOut: true });
  }

  const value = {
    ...profile,
    isLoading,
    isSlow,
    loadError,
    typed,
    rememberPassword: setTyped,
    logIn,
    logOut,
    chooseUsage,
    deleteAccount,
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}
