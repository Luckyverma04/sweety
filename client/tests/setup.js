import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { setAccountId } from '../src/api.js';

// The first page of a test file can take longer than a second to appear on a busy computer.
configure({ asyncUtilTimeout: 4_000 });

// jsdom has no screen, so everything counts as near it.
globalThis.IntersectionObserver = class {
  constructor(callback) {
    this.callback = callback;
  }

  observe(target) {
    this.callback([{ isIntersecting: true, target }]);
  }

  disconnect() {}
};

// Every test starts with an empty page and nothing saved.
afterEach(() => {
  // bundle.test.js builds the app, and has no page.
  if (typeof window === 'undefined') return;
  cleanup();
  setAccountId(undefined);
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
