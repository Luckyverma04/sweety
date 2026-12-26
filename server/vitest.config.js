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
      APP_URL: '',
      REMINDER_SECRET: '',
      API_URL: '',
      FRONTEND_URL: '',
      // Forced too, so a real key in server/.env is never used. The tests that need emails switch
      // them on themselves, and answer for Brevo.
      EMAIL_VERIFICATION: 'false',
      BREVO_API_KEY: 'test-key',
      BREVO_SENDER_EMAIL: 'sweety@example.com',
      BREVO_SENDER_NAME: 'Sweety',
      OTP_EXPIRY_MINUTES: '5',
      OTP_RESEND_COOLDOWN_SECONDS: '60',
      OTP_MAX_ATTEMPTS: '5',
    },
    // All test files share one database.
    fileParallelism: false,
    setupFiles: ['./tests/setup.js'],
  },
});
