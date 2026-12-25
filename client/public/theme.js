// Puts the chosen theme on the page before it is drawn. Without a choice, the CSS follows the
// device. src/theme.js saves the choice.
const theme = localStorage.getItem('sweety-theme');
if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;

// The largest picture of some pages is asked for now, not only when the app has run. A build writes
// the addresses into the page.
const pictures = document.querySelector('meta[name="first-pictures"]');
// The same width as the <source> of the land, in Sky.jsx.
const isPhone = matchMedia('(max-width: 39.99rem)').matches;
let first;
// The pages with the sky show its land before anything else.
if (/^\/($|dashboard|login|register|verify-email|forgot-password|reset-password)/i.test(location.pathname)) {
  const isNight =
    theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  first = `data-${isNight ? 'night' : 'day'}${isPhone ? '-phone' : ''}`;
} else if (isPhone && /^\/readings/i.test(location.pathname)) {
  // On a phone the picture above Readings is the largest thing on the screen.
  first = 'data-readings';
}
if (pictures && first) {
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.fetchPriority = 'high';
  link.href = pictures.getAttribute(first);
  document.head.append(link);
}
