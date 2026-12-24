import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import ThemeMenu from '../src/components/ThemeMenu.jsx';

async function choose(user, label) {
  await user.click(screen.getByRole('button', { name: 'Theme' }));
  await user.click(screen.getByRole('menuitemradio', { name: label }));
}

test('puts the chosen theme on the page and saves it', async () => {
  const user = userEvent.setup();
  render(<ThemeMenu />);

  await choose(user, 'Dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(localStorage.getItem('sweety-theme')).toBe('dark');

  await choose(user, 'Light');
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(localStorage.getItem('sweety-theme')).toBe('light');
});

test('"Same as device" removes the choice', async () => {
  const user = userEvent.setup();
  render(<ThemeMenu />);
  await choose(user, 'Dark');

  await choose(user, 'Same as device');

  expect(document.documentElement.dataset.theme).toBeUndefined();
  expect(localStorage.getItem('sweety-theme')).toBeNull();
});
