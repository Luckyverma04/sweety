import { useEffect, useState, useSyncExternalStore } from 'react';
import { readTheme, subscribeTheme } from '../theme.js';

export const TIMES = ['day', 'night'];
const DEVICE_DARK = '(prefers-color-scheme: dark)';

function subscribeTime(listener) {
  const device = window.matchMedia?.(DEVICE_DARK);
  device?.addEventListener('change', listener);
  const unsubscribe = subscribeTheme(listener);
  return () => {
    device?.removeEventListener('change', listener);
    unsubscribe();
  };
}

function readTime() {
  const theme = readTheme();
  const isNight = theme === 'dark' || (theme === 'system' && window.matchMedia?.(DEVICE_DARK).matches);
  return isNight ? 'night' : 'day';
}

// The pictures to have: that of the present theme at once, and the other one only when the page
// has nothing else to do. A picture that was shown stays, so that it can fade out.
export function useTimesToLoad() {
  const now = useSyncExternalStore(subscribeTime, readTime);
  const [times, setTimes] = useState([now]);
  if (!times.includes(now)) setTimes(TIMES);

  useEffect(() => {
    let timer;
    const loadBoth = () => {
      // Safari has no requestIdleCallback.
      if (window.requestIdleCallback) window.requestIdleCallback(() => setTimes(TIMES));
      else timer = setTimeout(() => setTimes(TIMES), 1500);
    };
    if (document.readyState === 'complete') loadBoth();
    else window.addEventListener('load', loadBoth, { once: true });
    return () => {
      window.removeEventListener('load', loadBoth);
      clearTimeout(timer);
    };
  }, []);

  return times;
}
