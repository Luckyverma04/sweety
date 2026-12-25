import { noteTheme } from './usageEvents.js';

// Both the menu in the header and the Settings page show the choice.
const listeners = new Set();

export const readTheme = () => document.documentElement.dataset.theme ?? 'system';

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// index.css and sky.css read data-theme. Without it, the colours follow the device.
function applyTheme(theme) {
  if (theme === 'system') {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem('sweety-theme');
  } else {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('sweety-theme', theme);
  }
  listeners.forEach((listener) => listener());
}

// A View Transition cross-fades the page while the sky moves (see sky.css). Where it is missing,
// or motion is not wanted, the theme changes at once. CSS alone cannot switch this fade off.
export function changeTheme(theme) {
  if (theme !== (document.documentElement.dataset.theme ?? 'system')) noteTheme(theme);
  const reducesMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reducesMotion) {
    applyTheme(theme);
    return;
  }
  document.startViewTransition(() => applyTheme(theme));
}
