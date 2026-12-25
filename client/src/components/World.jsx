import { useEffect, useState, useSyncExternalStore } from 'react';
import { findArt } from '../art.js';
import { readTheme, subscribeTheme } from '../theme.js';

const TIMES = ['day', 'night'];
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
function useWorldTimes() {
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

// The world behind the whole app. Day and night lie on top of each other, and the night fades in
// with the sunset (sky.css). A veil in the colour of the page keeps the words easy to read.
export default function World() {
  const times = useWorldTimes();

  return (
    <div className="world" aria-hidden="true">
      {TIMES.filter((time) => times.includes(time)).map((time) => (
        <picture key={time} className={`world-${time}`}>
          {findArt(`world-${time}-phone`) && (
            <source media="(max-width: 47.99rem)" srcSet={findArt(`world-${time}-phone`)} />
          )}
          <img src={findArt(`world-${time}`)} alt="" fetchPriority="low" decoding="async" />
        </picture>
      ))}
    </div>
  );
}
