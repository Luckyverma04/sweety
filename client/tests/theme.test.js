import { afterEach, expect, test, vi } from 'vitest';
import { changeTheme } from '../src/theme.js';

const page = () => document.documentElement.dataset.theme;

// jsdom has no View Transitions and no media queries, so the test gives the page both.
function fakeBrowser({ reducesMotion = false } = {}) {
  vi.stubGlobal('matchMedia', () => ({ matches: reducesMotion }));
  // A browser calls the functions later, one after the other.
  const waiting = [];
  document.startViewTransition = vi.fn((change) => waiting.push(change));
  return { showNextFrame: () => waiting.splice(0).forEach((change) => change()) };
}

afterEach(() => {
  delete document.startViewTransition;
});

test('changes the theme inside a View Transition', () => {
  const { showNextFrame } = fakeBrowser();

  changeTheme('dark');
  expect(page()).toBeUndefined();
  showNextFrame();

  expect(document.startViewTransition).toHaveBeenCalledOnce();
  expect(page()).toBe('dark');
  expect(localStorage.getItem('sweety-theme')).toBe('dark');
});

test('changes the theme at once when motion is not wanted', () => {
  fakeBrowser({ reducesMotion: true });

  changeTheme('dark');

  expect(document.startViewTransition).not.toHaveBeenCalled();
  expect(page()).toBe('dark');
});

test('changes the theme in a browser without View Transitions', () => {
  changeTheme('dark');

  expect(page()).toBe('dark');
});

test('ends on the last of two quick changes', () => {
  const { showNextFrame } = fakeBrowser();

  changeTheme('dark');
  changeTheme('light');
  showNextFrame();

  expect(page()).toBe('light');
});
