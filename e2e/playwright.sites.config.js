import { defineConfig } from '@playwright/test';
import { API_DIRECT, API_PORT, INBOX_PORT, WEB_PORT, WEB_URL } from './sites-tests/addresses.js';

// The browser tests of the client and the API on two different sites, as on Amplify and Render. The
// client is a production build with VITE_API_URL, and the server runs with NODE_ENV=production.
// Everything runs twice: in a browser as it comes, and in one that blocks third-party cookies.
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './sites-tests',
  outputDir: 'test-results/sites',
  reporter: isCI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/sites' }]]
    : 'list',
  forbidOnly: isCI,
  // One after the other: they share one owner, and each code of the owner works once.
  workers: 1,
  projects: [
    { name: 'cookies as usual', use: { blockThirdPartyCookies: false } },
    { name: 'third-party cookies blocked', use: { blockThirdPartyCookies: true } },
  ],
  webServer: [
    {
      command: 'node tests/startForSites.js',
      cwd: '../server',
      env: {
        PORT: API_PORT,
        FAKE_INBOX_PORT: INBOX_PORT,
        FRONTEND_URL: WEB_URL,
        APP_URL: '',
        TRUST_PROXY: '0',
        // All tests come from one address, so the limits must be far away.
        LOGIN_LIMIT: '1000',
        REGISTER_LIMIT: '1000',
        OTP_RESEND_COOLDOWN_SECONDS: '1',
        OTP_EXPIRY_MINUTES: '5',
        OTP_MAX_ATTEMPTS: '5',
      },
      url: `${API_DIRECT}/api/health`,
      reuseExistingServer: false,
    },
    {
      command: 'node sites-tests/startSites.js',
      url: `https://127.0.0.1:${WEB_PORT}`,
      ignoreHTTPSErrors: true,
      reuseExistingServer: false,
    },
  ],
});
