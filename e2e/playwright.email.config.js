import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';

// The browser tests with EMAIL_VERIFICATION on. The server is the same, but a fake email server on
// this computer takes the place of Brevo, and the tests read the codes from it.
const [apiServer, clientServer] = base.webServer;

export default defineConfig({
  ...base,
  testDir: './email-tests',
  outputDir: 'test-results/emails',
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/emails' }]]
    : 'list',
  webServer: [
    {
      ...apiServer,
      command:
        'node db/setup.js && node tests/removeOwnerForTests.js && node db/seed.js && node tests/startWithFakeBrevo.js',
      env: {
        ...apiServer.env,
        FAKE_INBOX_PORT: process.env.E2E_INBOX_PORT || '4025',
        // Short, so that a test can wait until a new code may be sent.
        OTP_RESEND_COOLDOWN_SECONDS: '5',
        OTP_EXPIRY_MINUTES: '5',
        OTP_MAX_ATTEMPTS: '5',
      },
    },
    clientServer,
  ],
});
