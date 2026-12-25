import { defineConfig } from '@playwright/test';

const isCI = Boolean(process.env.CI);
// Changeable, for a computer where the usual ports are in use.
const API_PORT = process.env.E2E_API_PORT || '4000';
const WEB_PORT = process.env.E2E_WEB_PORT || '5173';
const API_URL = `http://localhost:${API_PORT}`;
const WEB_URL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: './tests',
  // Every test makes its own user, so they can run in any order and at the same time.
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    // The API accepts changes only from its own page: the client passes /api on to the API.
    baseURL: WEB_URL,
    // No motion, so nothing is clicked or measured halfway through it.
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'on-first-retry',
  },
  webServer: [
    {
      // NODE_ENV=test makes the server use TEST_DATABASE_URL, never the real data.
      command:
        'node db/setup.js && node tests/removeOwnerForTests.js && node db/seed.js && node src/server.js',
      cwd: '../server',
      // All tests come from one address, so the limits must be far away.
      // Emails are off here, also when server/.env turns them on: no test may reach Brevo.
      env: {
        NODE_ENV: 'test',
        PORT: API_PORT,
        LOGIN_LIMIT: '1000',
        REGISTER_LIMIT: '1000',
        EMAIL_VERIFICATION: 'false',
        APP_URL: '',
        REMINDER_SECRET: '',
        API_URL: '',
        FRONTEND_URL: '',
      },
      url: `${API_URL}/api/health`,
      // A server that is already running may hold real data.
      reuseExistingServer: false,
    },
    {
      command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort`,
      cwd: '../client',
      env: { API_URL, VITE_API_URL: '' },
      url: WEB_URL,
      reuseExistingServer: false,
    },
  ],
});
