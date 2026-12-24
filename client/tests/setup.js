import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { setAccountId } from '../src/api.js';

// Every test starts with an empty page and nothing saved.
afterEach(() => {
  cleanup();
  setAccountId(undefined);
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
