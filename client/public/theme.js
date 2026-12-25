// Puts the chosen theme on the page before it is drawn. Without a choice, the CSS follows the
// device. src/theme.js saves the choice.
const theme = localStorage.getItem('sweety-theme');
if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;

// The pages with the sky show its land first of all, so it is asked for now. A build writes the
// addresses of the 4 pictures into the page.
const land = document.querySelector('meta[name="sky-land"]');
const hasSky = /^\/($|dashboard|login|register|verify-email|forgot-password|reset-password)/i;
if (land && hasSky.test(location.pathname)) {
  const isNight =
    theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  // The same width as the <source> of the picture, in Sky.jsx.
  const isPhone = matchMedia('(max-width: 39.99rem)').matches;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.fetchPriority = 'high';
  link.href = land.getAttribute(`data-${isNight ? 'night' : 'day'}${isPhone ? '-phone' : ''}`);
  document.head.append(link);
}
