import { config } from '../config.js';

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
// Shorter than the 10 seconds that the client waits, so the person sees our own message.
const TIME_LIMIT = 8000;

// Sends one email, and tries only once: after no answer, the first one may arrive all the same.
export async function sendEmail(address, { subject, html, text }) {
  const { apiKey, senderEmail, senderName } = config.brevo;
  const response = await fetch(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email: address }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
    // The key must never follow a redirect to another address.
    redirect: 'error',
    signal: AbortSignal.timeout(TIME_LIMIT),
  });
  if (!response.ok) {
    // Only Brevo's short code goes to the log. Its message can hold the address or the key.
    const { code = 'without a code' } = await response.json().catch(() => ({}));
    throw new Error(`Brevo answered ${response.status} ${code}`);
  }
}

export function logEmailError(error) {
  // When Brevo cannot be reached, fetch hides the reason in cause.
  console.error('An email was not sent:', error.message, error.cause?.code ?? '');
}
