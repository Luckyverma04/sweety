import { readFile } from 'node:fs/promises';
import { makeCode, getStep } from '../../server/src/utils/totp.js';
import { E2E_OWNER } from '../../server/tests/e2eOwner.js';
import {
  fillLogin,
  greeting,
  heading,
  logOut,
  newAccount,
  saveButton,
  valueField,
} from '../tests/helpers.js';
import {
  API_DIRECT,
  API_URL,
  ELSEWHERE,
  FRAME_HOST,
  INBOX_PORT,
  UNPARTITIONED,
  WEB_PORT,
} from './addresses.js';
import { expect, test } from './fixtures.js';

const BLOCKED = 'Your browser blocked the login cookie of this site';

const button = (page, name) => page.getByRole('button', { name });

async function readCode(page, address) {
  const inbox = `http://127.0.0.1:${INBOX_PORT}/?to=${encodeURIComponent(address)}`;
  const read = async () => (await fetch(inbox)).json();
  await expect.poll(async () => (await read()).length).toBeGreaterThan(0);
  return (await read()).at(-1).text.match(/^\d{6}$/m)[0];
}

async function register(page, name) {
  const account = newAccount(name);
  await page.goto('/register');
  await page.getByLabel('Name').fill(account.name);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password (at least 8 characters)').fill(account.password);
  await button(page, 'Create account').click();
  await page.getByLabel('6-digit code').fill(await readCode(page, account.email));
  await button(page, 'Verify email').click();
  return account;
}

async function createAccount(page, name) {
  const account = await register(page, name);
  await expect(greeting(page, name)).toBeVisible();
  return account;
}

async function logIn(page, account) {
  await page.goto('/login');
  await fillLogin(page, account);
  await expect(greeting(page, account.name)).toBeVisible();
}

async function findCookie(page, name) {
  return (await page.context().cookies()).find((cookie) => cookie.name === name);
}

// Asks the API with a token that somebody kept, without a browser.
async function askWithToken(token) {
  const headers = { Cookie: `token=${token}` };
  return (await fetch(`${API_DIRECT}/api/auth/me`, { headers })).status;
}

async function expectLoginPage(page) {
  await expect(heading(page, 'Log in')).toBeVisible();
}

async function addReading(page, slot, value) {
  await button(page, `Add ${slot}`).click();
  await valueField(page).fill(value);
  await saveButton(page).click();
  await expect(page.getByRole('status')).toContainText(`Saved: ${slot}`);
}

const reading = (page, slot) => page.getByRole('listitem').filter({ hasText: slot });

// The answer of the API to one event of the browser.
const eventAnswer = (page, name) =>
  page.waitForResponse(
    (response) =>
      response.url() === `${API_URL}/api/events` &&
      response.request().method() === 'POST' &&
      response.request().postDataJSON().name === name
  );

test('the pages carry a policy that allows the API and no other address', async ({
  openBrowser,
}) => {
  const page = await openBrowser();
  await page.goto('/login');
  await expectLoginPage(page);

  const policy = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(policy).toContain(`connect-src 'self' ${API_URL};`);

  // The policy is at work: the same API under another name may not be asked.
  const directive = await page.evaluate(
    (address) =>
      new Promise((resolve) => {
        document.addEventListener('securitypolicyviolation', (event) =>
          resolve(event.effectiveDirective)
        );
        fetch(address).catch(() => {});
      }),
    ELSEWHERE
  );
  expect(directive).toBe('connect-src');
});

// A host that sends no headers cannot forbid frames, so another site can show the app. The cookie is
// kept for the site of the top page, so in such a frame nobody is logged in.
test('in a frame of another site nobody is logged in', async ({ openBrowser }) => {
  const page = await openBrowser();
  await createAccount(page, 'Fay');

  await page.goto(`https://${FRAME_HOST}:${WEB_PORT}/`);

  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.goto('/dashboard');
  await expect(greeting(page, 'Fay')).toBeVisible();
});

// The control for all the other tests: it shows that the blocking works, and why the cookie has to
// be Partitioned. The proxy takes the word out of the cookie of this one browser.
test('a login cookie without Partitioned is lost where third-party cookies are blocked', async ({
  openBrowser,
  blockThirdPartyCookies,
}) => {
  const page = await openBrowser();
  const account = await createAccount(page, 'Cora');
  const agent = `${await page.evaluate(() => navigator.userAgent)} ${UNPARTITIONED}`;
  const old = await openBrowser({ userAgent: agent });

  await old.goto('/login');
  await fillLogin(old, account);

  if (blockThirdPartyCookies) {
    await expect(old.getByRole('alert')).toContainText(BLOCKED);
    await expectLoginPage(old);
    expect(await findCookie(old, 'token')).toBeUndefined();
  } else {
    await expect(greeting(old, 'Cora')).toBeVisible();
    expect((await findCookie(old, 'token')).partitionKey).toBeUndefined();
  }
});

test('register, stay logged in, keep a diary, read reports and log out', async ({
  openBrowser,
}) => {
  const page = await openBrowser();
  await createAccount(page, 'Ann');

  const cookie = await findCookie(page, 'token');
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'None', path: '/' });
  expect(cookie.partitionKey).toBe('https://sweety-web.test');
  expect(await page.evaluate(() => [document.cookie, localStorage.getItem('token')])).toEqual([
    '',
    null,
  ]);
  await page.reload();
  await expect(greeting(page, 'Ann')).toBeVisible();

  // There is an owner, so the app asks. After a yes, events go to the other site too.
  // The browser asks first (preflight), because of the headers, and sends the cookie along. A 204
  // says that the API knew who it was and took the event.
  const counted = eventAnswer(page, 'page_viewed');
  await page.getByRole('region', { name: /May Sweety count/ }).getByRole('button', { name: 'Yes' }).click();
  await page.getByRole('link', { name: 'Readings' }).first().click();
  const answer = await counted;
  expect(answer.status()).toBe(204);
  expect(await answer.request().allHeaders()).toMatchObject({
    'content-type': 'application/json',
    'x-account-id': expect.any(String),
    cookie: expect.stringContaining('token='),
  });

  const formOpened = eventAnswer(page, 'reading_form_opened');
  await addReading(page, 'After lunch', '130');
  expect((await formOpened).status()).toBe(204);
  await button(page, 'Edit After lunch').click();
  await valueField(page).fill('145');
  await saveButton(page).click();
  await expect(reading(page, 'After lunch')).toContainText('145');
  await addReading(page, 'After dinner', '160');
  await button(page, 'Delete After dinner').click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Deleted: After dinner');

  for (const report of ['daily', 'month-to-date']) {
    await page.goto(`/reports/${report}`);
    await expect(page.locator('dt', { hasText: 'Highest' }).locator('+ dd')).toHaveText('145mg/dl');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      button(page, 'Save as CSV').click(),
    ]);
    expect(await readFile(await download.path(), 'utf8')).toContain('After lunch,145');
  }
  await page.goto('/reports/monthly');
  await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
  await expect(page.getByText('Loading…')).toHaveCount(0);

  const { value } = await findCookie(page, 'token');
  expect(await askWithToken(value)).toBe(200);
  await logOut(page);
  expect(await findCookie(page, 'token')).toBeUndefined();
  expect(await askWithToken(value)).toBe(401);
  await page.reload();
  await expectLoginPage(page);
});

// Changing the settings is a PUT to the other site, and the page asks again later, also there.
test('the bell works on the other site, also when the page asks again later', async ({
  openBrowser,
}) => {
  const page = await openBrowser();
  await page.clock.install();
  await createAccount(page, 'Bea');

  await page.goto('/settings#reminders');
  await page.getByRole('checkbox', { name: 'Remind me' }).check();
  await button(page, 'Save reminders').click();
  await expect(page.getByText('Your reminders were saved.')).toBeVisible();

  await button(page, /^Reminders/).click();
  const dialog = page.getByRole('dialog', { name: 'Reminders' });
  // Loaded, with whatever is due at the time of the day.
  await expect(dialog.getByRole('list').or(dialog.getByText('No reminders yet.'))).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();

  const asked = page.waitForResponse(`${API_URL}/api/auth/me`);
  await page.clock.fastForward('05:01');
  const answer = await asked;
  expect(answer.status()).toBe(200);
  expect(await answer.json()).toHaveProperty('unreadReminders');
});

test('a password reset ends the login on the other device', async ({ openBrowser }) => {
  const laptop = await openBrowser();
  const account = await createAccount(laptop, 'Ria');
  const { value } = await findCookie(laptop, 'token');

  const phone = await openBrowser();
  await phone.goto('/forgot-password');
  await phone.getByLabel('Email').fill(account.email);
  await button(phone, 'Send a code').click();
  await expect(heading(phone, 'New password')).toBeVisible();
  // The newest email, once the second one is there: the first was for the registration.
  const inbox = `http://127.0.0.1:${INBOX_PORT}/?to=${encodeURIComponent(account.email)}`;
  await expect.poll(async () => (await (await fetch(inbox)).json()).length).toBe(2);
  await phone.getByLabel('6-digit code').fill(await readCode(phone, account.email));
  await phone.getByLabel(/^New password/).fill('another-password');
  await button(phone, 'Change password').click();
  await expect(phone.getByRole('status')).toContainText('Your password was changed');

  expect(await askWithToken(value)).toBe(401);
  await laptop.reload();
  await expectLoginPage(laptop);
  await logIn(phone, { ...account, password: 'another-password' });
});

test('two people see only their own readings', async ({ openBrowser }) => {
  const first = await openBrowser();
  const second = await openBrowser();
  await createAccount(first, 'Uma');
  await createAccount(second, 'Vik');
  await first.goto('/readings');
  await addReading(first, 'After lunch', '111');
  await second.goto('/readings');
  await addReading(second, 'After lunch', '222');

  await first.reload();
  await second.reload();
  await expect(reading(first, 'After lunch')).toContainText('111');
  await expect(reading(second, 'After lunch')).toContainText('222');
  await logOut(first);
  await second.reload();
  await expect(reading(second, 'After lunch')).toContainText('222');
});

test('the owner opens the console with a code from the phone', async ({ openBrowser }, testInfo) => {
  const page = await openBrowser();
  await logIn(page, E2E_OWNER);
  await page.goto('/owner');
  await page.getByLabel('Password', { exact: true }).fill(E2E_OWNER.password);
  // Each code works once, and both projects use one within the same half minute: the second takes
  // the next one, which the server accepts too.
  const step = getStep() + testInfo.config.projects.findIndex(({ name }) => name === testInfo.project.name);
  await page.getByLabel('Code from your phone').fill(makeCode(Buffer.from(E2E_OWNER.key), step));
  await button(page, 'Open the Control Center').click();
  await expect(heading(page, 'Overview')).toBeVisible();

  expect(await findCookie(page, 'owner')).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: 'None',
    path: '/api/admin',
    partitionKey: 'https://sweety-web.test',
  });
  for (const [path, title] of [
    ['users', 'Users'],
    ['activity', 'Activity'],
    ['sessions', 'Sessions'],
    ['security', 'Security'],
    ['settings', 'Settings'],
  ]) {
    await page.goto(`/owner/${path}`);
    await expect(heading(page, title)).toBeVisible();
    await expect(page.getByText('Loading…')).toHaveCount(0);
  }
  // A change, with the code still fresh, and back again.
  await button(page, 'Switch off: New accounts').click();
  await page.getByRole('alertdialog').getByRole('button', { name: /Switch off/ }).click();
  await button(page, 'Switch on: New accounts').click();
  await page.getByRole('alertdialog').getByRole('button', { name: /Switch on/ }).click();
  await expect(button(page, 'Switch off: New accounts')).toBeVisible();

  await button(page, 'Lock').click();
  await expect(page.getByRole('dialog', { name: 'Confirm that it is you' })).toBeVisible();
  expect(await findCookie(page, 'owner')).toBeUndefined();
});
