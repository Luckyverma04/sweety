import dotenv from 'dotenv';
import { Client } from 'pg';

dotenv.config({ quiet: true });

const required = ['DATABASE_URL', 'JWT_SECRET'];

const isTest = process.env.NODE_ENV === 'test';
const isProduction = process.env.NODE_ENV === 'production';

// Production must say which it wants, so that nobody runs without the codes by forgetting a line.
const emailSwitch = process.env.EMAIL_VERIFICATION || (isProduction ? '' : 'false');
if (emailSwitch !== 'true' && emailSwitch !== 'false') {
  throw new Error('EMAIL_VERIFICATION must be true or false. In production it cannot be left out.');
}
const isEmailOn = emailSwitch === 'true';
if (isEmailOn) {
  required.push('BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'BREVO_SENDER_NAME');
}

// Reads the name from the URL. It does not connect.
function getDatabaseName(url) {
  return new Client({ connectionString: url }).database;
}

// NODE_ENV is "test" only under Vitest, so the app itself can start without a test database.
if (isTest) {
  required.push('TEST_DATABASE_URL');
}

const missing = required.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(
    `Missing environment variables: ${missing.join(', ')}. ` +
      'Copy server/.env.example to server/.env and fill them in.'
  );
}

if (
  isTest &&
  getDatabaseName(process.env.TEST_DATABASE_URL) === getDatabaseName(process.env.DATABASE_URL)
) {
  throw new Error(
    'TEST_DATABASE_URL and DATABASE_URL must use different database names, ' +
      'because the tests empty the tables.'
  );
}

// The text in .env.example. The repo is public, so anyone could forge a login with it.
const EXAMPLE_JWT_SECRET = 'replace_with_a_long_random_text';
// Anyone with an account has a token, and can try to guess a short secret with it.
const MIN_SECRET_LENGTH = 32;

if (isProduction && process.env.JWT_SECRET === EXAMPLE_JWT_SECRET) {
  throw new Error(
    'JWT_SECRET is still the example from server/.env.example. Set your own long random text.'
  );
}

if (isProduction && process.env.JWT_SECRET.length < MIN_SECRET_LENGTH) {
  throw new Error(
    `JWT_SECRET must have at least ${MIN_SECRET_LENGTH} characters in production. ` +
      'server/.env.example shows how to make one.'
  );
}

// fetch quotes a header with such a character in its error message, and that message goes to the log.
if (isEmailOn && !/^[\x21-\x7e]+$/.test(process.env.BREVO_API_KEY)) {
  throw new Error('BREVO_API_KEY has a space, a line break or another character that no key has.');
}

// A limit that is not a number would never be reached, so a typing mistake must stop the server.
function readWholeNumber(name, standard, lowest = 0) {
  const value = Number(process.env[name] || standard);
  if (!Number.isInteger(value) || value < lowest) {
    throw new Error(`${name} must be a whole number from ${lowest}, or empty for ${standard}.`);
  }
  return value;
}

// APP_URL is the address that people open, only for a host that passes /api on to the server, such
// as Amplify. It must be nothing but the address, because it is compared with the Origin header as it
// is. API_URL is where this server answers, for links that lead straight to it.
function readOrigin(name) {
  if (!process.env[name]) return undefined;
  const url = URL.parse(process.env[name]);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error(`${name} must be an address such as https://sweety.example.com, or empty.`);
  }
  return url.origin;
}

// The secret of the address that makes reminders. Anyone can try to guess it, so it must be long.
function readReminderSecret() {
  const secret = process.env.REMINDER_SECRET;
  if (secret && !/^[\x21-\x7e]{32,}$/.test(secret)) {
    throw new Error(
      'REMINDER_SECRET must have at least 32 characters and no spaces, or be empty to switch the ' +
        'address off.'
    );
  }
  return secret || undefined;
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

// The pages of other addresses that may call this server with the login cookie, when the client and
// the API are hosted apart. Each is compared with the Origin header as it is, so it must be exact.
function readFrontendOrigins() {
  const addresses = (process.env.FRONTEND_URL || '').split(',').map((text) => text.trim());
  return addresses.filter(Boolean).map((address) => {
    const url = URL.parse(address);
    const isSafe =
      url &&
      !url.hostname.includes('*') &&
      (url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname)));
    if (!isSafe || url.href !== `${url.origin}/`) {
      throw new Error(
        'FRONTEND_URL must be addresses such as https://sweety.example.com, with nothing after ' +
          'them and commas between them, or empty. http is only for localhost.'
      );
    }
    return url.origin;
  });
}

const frontendOrigins = readFrontendOrigins();
const appOrigin = readOrigin('APP_URL');
const apiOrigin = readOrigin('API_URL');
const reminderSecret = readReminderSecret();

// With two addresses a reminder email needs the address of this server for its link: the client's
// host has no such page. Without one the emails would stay off, and with the client's the link would
// lead nowhere, and nobody would know why.
const linkOrigin = apiOrigin ?? appOrigin;
if (
  isEmailOn &&
  reminderSecret &&
  frontendOrigins.length > 0 &&
  (!linkOrigin || frontendOrigins.includes(linkOrigin))
) {
  throw new Error(
    'Reminder emails with FRONTEND_URL need API_URL set to the address of this server, such as ' +
      'https://sweety-4394.onrender.com, for the link that turns them off. Neither API_URL nor ' +
      'APP_URL may be an address of FRONTEND_URL.'
  );
}

export const config = {
  isProduction,
  // A database made by npm run demo:owner. The Control Center then says that its data is invented.
  isDemoData: Boolean(getDatabaseName(isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL)?.endsWith('_demo')),
  port: Number(process.env.PORT || 4000),
  databaseUrl: isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  loginLimit: readWholeNumber('LOGIN_LIMIT', 10),
  registerLimit: readWholeNumber('REGISTER_LIMIT', 20),
  proxyCount: readWholeNumber('TRUST_PROXY', 0),
  appOrigin,
  apiOrigin,
  reminderSecret,
  frontendOrigins,
  // Only an https page can be on another site. http is for localhost, where both are one site.
  isCrossSite: frontendOrigins.some((origin) => origin.startsWith('https:')),
  isDemoSeedAllowed: process.env.ALLOW_DEMO_SEED === 'true',
  // An address that the privacy page gives for questions. Empty: it names none.
  privacyContact: process.env.PRIVACY_CONTACT || undefined,
  isEmailOn,
  brevo: {
    apiKey: process.env.BREVO_API_KEY,
    senderEmail: process.env.BREVO_SENDER_EMAIL,
    senderName: process.env.BREVO_SENDER_NAME,
  },
  // With 0, no code would ever work, or two clicks would send two emails and only one code works.
  codeMinutes: readWholeNumber('OTP_EXPIRY_MINUTES', 5, 1),
  resendSeconds: readWholeNumber('OTP_RESEND_COOLDOWN_SECONDS', 60, 1),
  codeAttempts: readWholeNumber('OTP_MAX_ATTEMPTS', 5, 1),
};

// Where a link to this server leads, for an email: API_URL, or else APP_URL, which passes /api on.
// The link must not lead to the client's host, which has no such page.
export const getLinkOrigin = () => config.apiOrigin ?? config.appOrigin;
