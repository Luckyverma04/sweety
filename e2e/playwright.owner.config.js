import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';

// The browser tests of the Control Center. They need an owner, and with one every page asks whether
// use may be counted, so they run on their own.
const [apiServer, clientServer] = base.webServer;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  ...base,
  testDir: './owner-tests',
  outputDir: 'test-results/owner',
  reporter: isCI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/owner' }]]
    : 'list',
  // One after the other: they share one owner, and each code of the owner works once.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  webServer: [
    { ...apiServer, command: 'node db/setup.js && node tests/startWithOwner.js' },
    clientServer,
  ],
});
