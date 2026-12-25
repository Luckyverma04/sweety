// Stands in for Brevo, so that no test needs a real key or sends an email. Use it in place of fetch.
export const sentEmails = [];

export async function fakeBrevo(url, { body }) {
  const { to, subject, htmlContent, textContent } = JSON.parse(body);
  sentEmails.push({ address: to[0].email, subject, html: htmlContent, text: textContent });
  return Response.json({ messageId: '<1@example.com>' }, { status: 201 });
}

export function getEmails(address) {
  return sentEmails.filter((email) => email.address === address);
}

// The code in the newest email to this address.
export function getCode(address) {
  return getEmails(address).at(-1)?.text.match(/^\d{6}$/m)?.[0];
}
