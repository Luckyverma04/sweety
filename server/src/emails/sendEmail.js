import { config } from '../config.js';
import { noteEmail } from '../services/emailLog.js';

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
// Shorter than the 10 seconds that the client waits, so the person sees our own message.
const TIME_LIMIT = 8000;

function callBrevo(address, { subject, html, text, headers }) {
  const { apiKey, senderEmail, senderName } = config.brevo;
  return fetch(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email: address }],
      subject,
      htmlContent: html,
      textContent: text,
      // Left out of the JSON when an email has none.
      headers,
    }),
    // The key must never follow a redirect to another address.
    redirect: 'error',
    signal: AbortSignal.timeout(TIME_LIMIT),
  });
}

// Sends one email, and tries only once: after no answer, the first one may arrive all the same.
// What came of it is noted for the owner, without the address.
export async function sendEmail(address, message) {
  const start = performance.now();
  const note = (result, reason) =>
    noteEmail(message.purpose, result, reason, Math.round(performance.now() - start));

  const response = await callBrevo(address, message).catch((error) => {
    note('no_answer');
    throw error;
  });
  if (!response.ok) {
    // Only Brevo's short code goes to the log. Its message can hold the address or the key.
    const { code = 'without a code' } = await response.json().catch(() => ({}));
    note('refused', code);
    throw new Error(`Brevo answered ${response.status} ${code}`);
  }
  note('sent');
}

export function logEmailError(error) {
  // When Brevo cannot be reached, fetch hides the reason in cause.
  console.error('An email was not sent:', error.message, error.cause?.code ?? '');
}
