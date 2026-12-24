import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Forced, so a NODE_ENV set in the terminal cannot point the tests at the real database.
    env: { NODE_ENV: 'test', APP_TIMEZONE: 'Asia/Kolkata' },
    // All test files share one database.
    fileParallelism: false,
    setupFiles: ['./tests/setup.js'],
  },
});
