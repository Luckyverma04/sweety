// Starts the server with EMAIL_VERIFICATION on, but no email leaves this computer. Used by the browser
// tests, and to try the codes without a Brevo account. The emails are at http://localhost:4025: "/"
// shows the newest one, and "/?to=ann@example.com" lists those to one address as JSON. An address
// that starts with "down-" acts as if Brevo could not be reached.
import { createServer } from 'node:http';
import dotenv from 'dotenv';
import { fakeBrevo, getEmails, sentEmails } from './fakeBrevo.js';

dotenv.config({ quiet: true });
if (process.env.NODE_ENV === 'production') {
  throw new Error('The fake email server must never run in production.');
}

process.env.EMAIL_VERIFICATION = 'true';
process.env.BREVO_API_KEY = 'not-a-real-key';
process.env.BREVO_SENDER_EMAIL = 'sweety@example.com';
process.env.BREVO_SENDER_NAME = 'Sweety';
globalThis.fetch = async (url, options) => {
  if (JSON.parse(options.body).to[0].email.startsWith('down-')) throw new TypeError('fetch failed');
  return fakeBrevo(url, options);
};

createServer((request, response) => {
  const address = new URL(request.url, 'http://localhost').searchParams.get('to');
  const newest = sentEmails.at(-1)?.html ?? 'No email yet.';
  response.setHeader('Content-Type', address ? 'application/json' : 'text/html; charset=utf-8');
  response.end(address ? JSON.stringify(getEmails(address)) : newest);
}).listen(Number(process.env.FAKE_INBOX_PORT || 4025), '127.0.0.1');

// Last, because the server reads the settings above when it loads.
await import('../src/server.js');
