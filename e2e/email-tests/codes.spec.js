import AxeBuilder from '@axe-core/playwright';
import { DEMO, expect, fillLogin, heading, newAccount, test } from '../tests/helpers.js';

const INBOX = `http://localhost:${process.env.E2E_INBOX_PORT || 4025}`;
const WRONG_CODE = 'This code is wrong or has expired. Check it, or send a new one.';
const NOT_SENT = 'The email could not be sent. Please try again in a few minutes.';

async function readEmails(page, address) {
  const response = await page.request.get(`${INBOX}/?to=${encodeURIComponent(address)}`);
  return response.json();
}

// The code in the newest email, once at least this many emails have arrived.
async function readCode(page, address, count = 1) {
  await expect
    .poll(async () => (await readEmails(page, address)).length)
    .toBeGreaterThanOrEqual(count);
  return (await readEmails(page, address)).at(-1).text.match(/^\d{6}$/m)[0];
}

const otherThan = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

const codeField = (page) => page.getByLabel('6-digit code');
const newPasswordField = (page) => page.getByLabel(/^New password/);
const button = (page, name) => page.getByRole('button', { name });
const resendButton = (page) => button(page, /^Send a new code/);

async function register(page, account) {
  await page.goto('/register');
  await page.getByLabel('Name').fill(account.name);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password (at least 8 characters)').fill(account.password);
  await button(page, 'Create account').click();
}

async function enterCode(page, code) {
  await codeField(page).fill(code);
  await button(page, 'Verify email').click();
}

async function createAccount(page) {
  const account = newAccount('Ann');
  await register(page, account);
  await enterCode(page, await readCode(page, account.email));
  await expect(heading(page, 'Hello, Ann')).toBeVisible();
  return account;
}

async function askForNewPassword(page, email) {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  // Login has an Email field too. Without this, the address can be typed into the page being left.
  await expect(heading(page, 'Forgot password?')).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await button(page, 'Send a code').click();
  await expect(heading(page, 'New password')).toBeVisible();
}

test('a new account needs the code from the email', async ({ page }) => {
  const account = newAccount('Ann');
  await register(page, account);
  await expect(heading(page, 'Check your email')).toBeVisible();
  await expect(codeField(page)).toBeFocused();
  const code = await readCode(page, account.email);

  await enterCode(page, otherThan(code));
  await expect(codeField(page)).toHaveAccessibleDescription(WRONG_CODE);
  await expect(codeField(page)).toBeFocused();
  expect(await page.context().cookies()).toEqual([]);

  await enterCode(page, ` ${code.slice(0, 3)} ${code.slice(3)}`);

  await expect(heading(page, 'Hello, Ann')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Hello, Ann')).toBeVisible();
});

test('a refresh keeps the code page, which then asks for the password', async ({ page }) => {
  const account = newAccount('Ann');
  await register(page, account);
  const code = await readCode(page, account.email);
  const kept = await page.evaluate(() =>
    JSON.stringify([history.state, { ...localStorage }, { ...sessionStorage }, location.href])
  );
  expect(kept).toContain(account.email);
  expect(kept).not.toContain(account.password);

  await page.reload();
  await page.getByLabel('Your password').fill(account.password);
  await enterCode(page, code);

  await expect(heading(page, 'Hello, Ann')).toBeVisible();
});

test('a new code can be sent only after the wait, and replaces the old one', async ({ page }) => {
  const account = newAccount('Ann');
  await register(page, account);
  const first = await readCode(page, account.email);

  await expect(resendButton(page)).toHaveText(/^Send a new code in \d s$/);
  await expect(resendButton(page)).toHaveAttribute('aria-disabled', 'true');
  // force: Playwright itself would wait until the button is no longer marked as disabled.
  await resendButton(page).click({ force: true });
  expect(await readEmails(page, account.email)).toHaveLength(1);

  await expect(resendButton(page)).toHaveText('Send a new code', { timeout: 10_000 });
  await resendButton(page).click();

  await expect(page.getByRole('status')).toContainText('Only the newest code works.');
  const second = await readCode(page, account.email, 2);
  if (second !== first) {
    await enterCode(page, first);
    await expect(codeField(page)).toHaveAccessibleDescription(WRONG_CODE);
  }
  await enterCode(page, second);
  await expect(heading(page, 'Hello, Ann')).toBeVisible();
});

test('logging in to an unfinished account leads to the code page', async ({ page, browser }) => {
  const account = newAccount('Ann');
  await register(page, account);
  await expect(heading(page, 'Check your email')).toBeVisible();
  const other = await (await browser.newContext()).newPage();

  await other.goto('/login');
  await fillLogin(other, account);

  await expect(heading(other, 'Check your email')).toBeVisible();
  expect(await other.context().cookies()).toEqual([]);
  // The newest email has the code that works, whether the log in was within the wait or after it.
  await enterCode(other, await readCode(other, account.email));
  await expect(heading(other, 'Hello, Ann')).toBeVisible();
});

test('a forgotten password is replaced, and every old login ends', async ({ page, browser }) => {
  const account = await createAccount(page);
  const other = await (await browser.newContext()).newPage();
  await askForNewPassword(other, account.email);
  const code = await readCode(other, account.email, 2);

  await codeField(other).fill(code);
  await newPasswordField(other).fill('a-newer-password');
  await button(other, 'Change password').click();

  await expect(other.getByRole('status')).toContainText('Your password was changed. Please log in.');
  await page.getByRole('link', { name: 'Readings' }).click();
  await expect(heading(page, 'Log in')).toBeVisible();

  await fillLogin(other, account);
  await expect(other.getByRole('alert')).toHaveText('Invalid email or password.');
  await fillLogin(other, { ...account, password: 'a-newer-password' });
  await expect(heading(other, 'Hello, Ann')).toBeVisible();
});

test('an address with an account and one without see the same pages', async ({ page, browser }) => {
  const account = await createAccount(page);
  const stranger = await (await browser.newContext()).newPage();
  const texts = [];
  for (const email of [account.email, newAccount().email]) {
    await askForNewPassword(stranger, email);
    const text = await stranger.getByRole('main').innerText();
    texts.push(text.replaceAll(email, 'X').replace(/in \d+ s/, 'in N s'));
  }

  expect(texts[1]).toBe(texts[0]);
});

test('when the email service is down, nobody gets in', async ({ page }) => {
  const account = newAccount('Ann');
  account.email = `down-${account.email}`;

  await register(page, account);
  await expect(page.getByRole('alert')).toHaveText(NOT_SENT);
  await expect(page).toHaveURL('/register');

  await page.goto('/login');
  await fillLogin(page, account);
  await expect(page.getByRole('alert')).toHaveText(NOT_SENT);
  expect(await page.context().cookies()).toEqual([]);
});

test('the demo user logs in without a code', async ({ page }) => {
  await page.goto('/login');
  await fillLogin(page, DEMO);

  await expect(heading(page, 'Hello, Demo User')).toBeVisible();
});

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function expectGoodPage(page, name) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target)}`);
  expect(found, name).toEqual([]);
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(extra, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(`axe on a phone, ${colorScheme}`, () => {
    test.use({ colorScheme, viewport: { width: 320, height: 700 } });

    test('every page with a code', async ({ page }) => {
      const account = newAccount('Ann');
      await register(page, account);
      await enterCode(page, '1');
      await expect(page.getByText('Please enter the 6 digits from the email.')).toBeVisible();
      await expectGoodPage(page, 'code page with an error');

      await page.goto('/forgot-password');
      await expect(heading(page, 'Forgot password?')).toBeVisible();
      await expectGoodPage(page, 'forgot password');

      await askForNewPassword(page, account.email);
      await button(page, 'Change password').click();
      await expect(page.getByText('Please enter the 6 digits from the email.')).toBeVisible();
      await expectGoodPage(page, 'new password with an error');
    });
  });
}
