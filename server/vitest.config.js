import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Forced, so a NODE_ENV set in the terminal cannot point the tests at the real database.
    // The limits are far away, because all tests log in from one address. rateLimit.test.js sets its own.
    env: {
      NODE_ENV: 'test',
      APP_TIMEZONE: 'Asia/Kolkata',
      LOGIN_LIMIT: '1000',
      REGISTER_LIMIT: '1000',
      TRUST_PROXY: '0',
    },
    // All test files share one database.
    fileParallelism: false,
    setupFiles: ['./tests/setup.js'],
  },
});
