import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const required = ['DATABASE_URL', 'JWT_SECRET'];

// Vitest sets NODE_ENV to "test", so the app itself can start without a test database.
if (process.env.NODE_ENV === 'test') {
  required.push('TEST_DATABASE_URL');
}

const missing = required.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(
    `Missing environment variables: ${missing.join(', ')}. ` +
      'Copy server/.env.example to server/.env and fill them in.'
  );
}

export const config = {
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};
