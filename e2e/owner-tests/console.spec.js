import AxeBuilder from '@axe-core/playwright';
import { E2E_OWNER } from '../../server/tests/e2eOwner.js';
import {
  addReading,
  createUser,
  expect,
  heading,
  logInByApi,
  test,
} from '../tests/helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'];
const PAGES = [
  ['', 'Overview'],
  ['/users', 'Users'],
  ['/activity', 'Activity'],
  ['/sessions', 'Sessions'],
  ['/feedback', 'Feedback'],
  ['/website', 'Website'],
  ['/features', 'Features'],
  ['/emails', 'Emails'],
  ['/health', 'Health'],
  ['/performance', 'Performance'],
  ['/security', 'Security'],
  ['/security?tab=audit', 'Security'],
  ['/settings', 'Settings'],
  ['/privacy', 'Privacy'],
];

// Each recovery code works once, so every test that opens the console has its own.
const [SEES, EVERY_PAGE, KEYBOARD, MESSAGE, LONG_NAME, CHARTS] = E2E_OWNER.recoveryCodes;

async function expectAccessible(page, name) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target)}`);
  expect(found, name).toEqual([]);
}

const sideways = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

async function openConsole(page, code) {
  await logInByApi(page, E2E_OWNER);
  await page.goto('/owner');
  await page.getByLabel('Password', { exact: true }).fill(E2E_OWNER.password);
  await page.getByRole('button', { name: 'Use a recovery code' }).click();
  await page.getByLabel('Recovery code').fill(code);
  await page.getByRole('button', { name: 'Open the Control Center' }).click();
  await expect(heading(page, 'Overview')).toBeVisible();
}

// A user who said yes, used the app and sent a message.
async function makeActiveUser(page) {
  const user = await createUser(page, 'Asha Rao');
  await page.goto('/dashboard');
  const question = page.getByRole('region', { name: /May Sweety count/ });
  await question.getByRole('button', { name: 'Yes' }).click();
  await expect(question).toBeHidden();
  await addReading(page, user.today, 'after_lunch', 120);
  await page.getByRole('link', { name: 'Reports' }).first().click();
  await expect(heading(page, 'Reports')).toBeVisible();

  await page.getByRole('button', { name: /Account of/ }).click();
  await page.getByRole('menuitem', { name: 'Send feedback' }).click();
  await page.getByRole('textbox', { name: 'Message' }).fill('Hard to read at 9 in the evening');
  await expectAccessible(page, 'the feedback dialog');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Thank you. Your message was sent.')).toBeVisible();
  return user;
}

test('a user is asked, has no way into the console, and loads none of its files', async ({
  page,
}) => {
  const files = [];
  page.on('request', (request) => files.push(request.url()));
  await makeActiveUser(page);

  await page.goto('/owner/users');
  await expect(heading(page, 'Page not found')).toBeVisible();
  expect((await page.request.get('/api/admin/users')).status()).toBe(404);
  expect(files.filter((url) => url.includes('OwnerApp'))).toEqual([]);
});

test('the owner sees what was done, and no value from the diary', async ({ page }) => {
  const user = await makeActiveUser(page);
  await page.context().clearCookies();
  await openConsole(page, SEES);

  // What was done is written down every 10 seconds.
  await expect(async () => {
    await page.goto(`/owner/users/${user.id}`);
    await expect(page.getByText('Added a reading').first()).toBeVisible({ timeout: 2000 });
    // The message can be written down 10 seconds after the reading.
    await expect(page.getByText('Sent a message')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.locator('main')).not.toContainText('120');

  await page.getByRole('link', { name: 'Journey' }).click();
  await expect(page.getByRole('heading', { name: 'Summary' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Ways between pages' })).toBeVisible();
  // A visit opens with the keyboard.
  const visit = page.locator('main summary').first();
  await visit.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Confirmed', { exact: true }).first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText('120 mg');
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expectAccessible(page, `the journey at ${width} px`);
    expect(await sideways(page), `the journey at ${width} px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/owner/feedback');
  await expect(page.getByText('Hard to read at # in the evening').first()).toBeVisible();
});

test('a day with a failed login has a bar that can be seen, also among 90 days', async ({
  page,
}) => {
  const user = await createUser(page);
  await page.context().clearCookies();
  await page.request.post('/api/auth/login', { data: { ...user, password: 'wrong-password' } });
  await openConsole(page, CHARTS);

  const bar = page.locator('.recharts-bar-rectangle path').last();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    // What happened is written down every 10 seconds.
    await expect(async () => {
      await page.goto('/owner/security?days=90');
      await expect(bar).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
    expect((await bar.boundingBox()).width, `at ${width} px`).toBeGreaterThanOrEqual(2);
    await bar.hover({ force: true });
    await expect(page.locator('.recharts-default-tooltip')).toBeVisible();
    expect(await sideways(page), `the tooltip at ${width} px`).toBeLessThanOrEqual(0);
  }
});

test('every page and dialog is accessible and fits, in both themes and at 4 widths', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await createUser(page, 'A'.repeat(100));
  await page.context().clearCookies();
  await openConsole(page, EVERY_PAGE);

  for (const [colorScheme, width] of [
    ['light', 1440],
    ['dark', 768],
    ['light', 390],
    ['dark', 320],
    ['dark', 1440],
    ['light', 768],
    ['dark', 390],
    ['light', 320],
  ]) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    for (const [path, title] of PAGES) {
      const name = `${path || '/'} ${colorScheme} ${width}`;
      await page.goto(`/owner${path}`);
      await expect(heading(page, title), name).toBeVisible();
      await expect(page.getByText('Loading…')).toHaveCount(0);
      await expectAccessible(page, name);
      expect(await sideways(page), name).toBeLessThanOrEqual(0);
    }
  }

  await page.getByRole('button', { name: 'Menu' }).click();
  await expectAccessible(page, 'the menu');
  await page.keyboard.press('Escape');
  await page.goto('/owner/settings');
  await page.getByRole('button', { name: 'Switch off: New accounts' }).click();
  await expectAccessible(page, 'a confirm dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Lock' }).click();
  await expect(page.getByRole('dialog', { name: 'Confirm that it is you' })).toBeVisible();
  await expectAccessible(page, 'the login over the page');
});

async function tabTo(page, target) {
  for (let step = 0; step < 60; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test('with only the keyboard: open the console, disable an account, lock', async ({ page }) => {
  const user = await createUser(page, 'Kit Board');
  await page.context().clearCookies();
  await logInByApi(page, E2E_OWNER);
  await page.goto('/owner');

  await tabTo(page, page.getByLabel('Password', { exact: true }));
  await page.keyboard.type(E2E_OWNER.password);
  await tabTo(page, page.getByRole('button', { name: 'Use a recovery code' }));
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByLabel('Recovery code'));
  await page.keyboard.type(KEYBOARD);
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Overview')).toBeVisible();

  await tabTo(page, page.getByRole('link', { name: 'Users' }));
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('link', { name: 'Kit Board' }));
  await page.keyboard.press('Enter');
  const disable = page.getByRole('button', { name: 'Disable account' });
  await tabTo(page, disable);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(disable).toBeFocused();
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('alertdialog').getByRole('button', { name: 'Disable account' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Enable account' })).toBeVisible();

  await tabTo(page, page.getByRole('button', { name: 'Lock' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Confirm that it is you' })).toBeVisible();

  await page.context().clearCookies();
  const login = await page.request.post('/api/auth/login', { data: user });
  expect(login.status()).toBe(403);
});

test('with only the keyboard: the feedback dialog closes back to the menu button', async ({
  page,
}) => {
  await createUser(page);
  await page.goto('/dashboard');
  const account = page.getByRole('button', { name: /Account of/ });
  await tabTo(page, account);
  await page.keyboard.press('Enter');
  // The menu moves the focus a moment after the key, so each step is waited for before the next.
  const items = page.getByRole('menuitem');
  await expect(items.first()).toBeFocused();
  const index = (await items.allInnerTexts()).findIndex((text) => text.includes('Send feedback'));
  expect(index).toBeGreaterThanOrEqual(0);
  for (let step = 1; step <= index; step += 1) {
    await page.keyboard.press('ArrowDown');
    await expect(items.nth(step)).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Send feedback' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(account).toBeFocused();
});

test('the question, the privacy page and its dialog are accessible and fit', async ({ page }) => {
  test.setTimeout(120_000);
  await createUser(page);
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/dashboard', '/privacy']) {
        const name = `${path} ${colorScheme} ${width}`;
        await page.goto(path);
        await expect(page.getByRole('button', { name: 'Yes' }), name).toBeVisible();
        await expect(page.getByText('Loading…')).toHaveCount(0);
        await expectAccessible(page, name);
        expect(await sideways(page), name).toBeLessThanOrEqual(0);
      }
    }
  }
  await page.getByRole('button', { name: /Delete (my )?account/ }).click();
  await expectAccessible(page, 'the dialog to delete the account');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('with only the keyboard: say no, then delete the account', async ({ page }) => {
  const user = await createUser(page);
  await page.goto('/dashboard');
  await tabTo(page, page.getByRole('button', { name: 'No' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: /May Sweety count/ })).toBeHidden();

  await page.goto('/privacy');
  const remove = page.getByRole('button', { name: /Delete (my )?account/ });
  await tabTo(page, remove);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(remove).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('alertdialog');
  await tabTo(page, dialog.getByLabel('Your password', { exact: true }));
  await page.keyboard.type(user.password);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Your account and your diary have been deleted.')).toBeVisible();
});

test('a message of the owner reaches every page of a user', async ({ page }) => {
  await openConsole(page, MESSAGE);
  await page.goto('/owner/settings');
  await page.getByLabel(/A line under the header/).fill('Planned work on Sunday');
  await page.getByRole('button', { name: 'Save message' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  await page.context().clearCookies();
  await createUser(page);
  await page.goto('/dashboard');
  await expect(page.getByText('Planned work on Sunday')).toBeVisible();
});

test('a long name without spaces is whole in a dialog on a small phone', async ({ page }) => {
  const user = await createUser(page, 'W'.repeat(100));
  await page.context().clearCookies();
  await page.setViewportSize({ width: 320, height: 640 });
  await openConsole(page, LONG_NAME);
  await page.goto(`/owner/users/${user.id}`);
  await page.getByRole('button', { name: 'Disable account' }).click();

  const dialog = page.getByRole('alertdialog');
  const cut = await dialog.evaluate((box) => box.scrollWidth - box.clientWidth);

  expect(cut).toBeLessThanOrEqual(0);
});
