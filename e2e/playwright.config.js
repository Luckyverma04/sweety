import { defineConfig } from '@playwright/test';

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './tests',
  // Every test makes its own user, so they can run in any order and at the same time.
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    // The API accepts changes only from its own page, and the two ports below are fixed: the client
    // sends /api to port 4000 (client/vite.config.js).
    baseURL: 'http://localhost:5173',
    // No motion, so nothing is clicked or measured halfway through it.
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'on-first-retry',
  },
  webServer: [
    {
      // NODE_ENV=test makes the server use TEST_DATABASE_URL, never the real data.
      command: 'node db/setup.js && node db/seed.js && node src/server.js',
      cwd: '../server',
      // All tests come from one address, so the limits must be far away.
      env: { NODE_ENV: 'test', PORT: '4000', LOGIN_LIMIT: '1000', REGISTER_LIMIT: '1000' },
      url: 'http://localhost:4000/api/health',
      // A server that is already running may hold real data.
      reuseExistingServer: false,
    },
    {
      command: 'npm run build && npx vite preview --port 5173 --strictPort',
      cwd: '../client',
      url: 'http://localhost:5173',
      reuseExistingServer: false,
    },
  ],
});
