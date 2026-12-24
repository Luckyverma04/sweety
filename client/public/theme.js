// Puts the chosen theme on the page before it is drawn. Without a choice, the CSS follows the
// device. ThemeMenu.jsx saves the choice.
const theme = localStorage.getItem('sweety-theme');
if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
