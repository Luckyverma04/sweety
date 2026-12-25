import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { api, expect, heading, test } from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function expectNoViolations(page, name) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target)}`);
  expect(found, name).toEqual([]);
}

const expectNoSidewaysScrolling = async (page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

for (const scheme of ['light', 'dark']) {
  test(`the reminder settings and the list are accessible and fit, ${scheme}`, async ({ page, user }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Set a reminder' }).click();
    await expect(heading(page, 'Reminders')).toBeInViewport();
    await page.getByRole('checkbox', { name: 'Remind me' }).check();
    await page.getByLabel('Time for After lunch').selectOption('14:30');
    await page.getByRole('button', { name: 'Save reminders' }).click();
    await expect(page.getByText('Your reminders were saved.')).toBeVisible();
    await expectNoSidewaysScrolling(page);
    await expectNoViolations(page, `settings of ${user.name}`);

    const { body } = await api(page, 'GET', '/api/reminders/settings');
    expect(body.settings.slots.after_lunch).toEqual({ isOn: true, time: '14:30' });

    await page.getByRole('button', { name: /^Reminders/ }).click();
    await expect(page.getByRole('dialog', { name: 'Reminders' })).toBeVisible();
    await expectNoSidewaysScrolling(page);
    await expectNoViolations(page, 'the list');
  });
}

test('with only the keyboard: open the list and close it', async ({ page, user }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: /^Reminders/ })).toBeVisible();
  const bell = page.getByRole('button', { name: /^Reminders/ });
  await bell.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Reminders' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bell).toBeFocused();
  expect(user.id).toBeGreaterThan(0);
});

test('Settings in the list leads to the section, also from the section itself', async ({
  page,
  user,
}) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto('/settings#reminders');
  const section = page.locator('#reminders');
  await expect(section).toBeFocused();
  for (let visit = 0; visit < 2; visit += 1) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: /^Reminders/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Reminders' });
    await dialog.getByRole('link', { name: 'Settings' }).click();
    await expect(dialog).toBeHidden();
    await expect(section).toBeFocused();
    await expect(heading(page, 'Reminders')).toBeInViewport();
  }
  expect(user.id).toBeGreaterThan(0);
});

test('the focus is not taken from a person who has gone on', async ({ page, user }) => {
  await fillList(page, user);
  const dialog = await openList(page);
  await expect(dialog.getByRole('listitem')).toHaveCount(20);
  // The new list arrives only after the person has gone to another button.
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/reminders?page=1', async (route) => {
    await held;
    await route.continue();
  });
  const first = dialog.getByRole('listitem').first();
  await first.getByRole('button', { name: /^In 1 hour/ }).focus();
  await page.keyboard.press('Enter');
  const close = dialog.getByRole('button', { name: 'Close' });
  await close.focus();
  release();

  await expect(first).toContainText('Again at');
  await expect(close).toBeFocused();
});

test('when nothing is left to do, the focus goes to the title of the list', async ({
  page,
  user,
}) => {
  await fillList(page, user);
  const dialog = await openList(page);
  await dialog.getByRole('button', { name: 'Older' }).click();
  const buttons = dialog.getByRole('button', { name: /^Dismiss/ });
  await expect(buttons).toHaveCount(8);
  for (let left = 8; left > 0; left -= 1) {
    await buttons.first().focus();
    await page.keyboard.press('Enter');
    await expect(buttons).toHaveCount(left - 1);
  }
  await expect(dialog.getByText('Reminders', { exact: true })).toBeFocused();
});

// 28 reminders of the last 7 days, so there are 2 pages. No slot is on, so no run adds any.
async function fillList(page, user) {
  const slot = { isOn: false, time: '07:00' };
  const slots = {
    morning_fasting: slot,
    after_breakfast: slot,
    after_lunch: slot,
    after_dinner: slot,
  };
  const settings = { isOn: true, byEmail: false, timeZone: null, slots };
  expect((await api(page, 'PUT', '/api/reminders/settings', settings)).status).toBe(200);
  execFileSync('node', ['tests/addRemindersForTests.js', String(user.id), user.today], {
    cwd: '../server',
    env: { ...process.env, NODE_ENV: 'test' },
  });
}

async function openList(page) {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /^Reminders/ }).click();
  return page.getByRole('dialog', { name: 'Reminders' });
}

test('a full list: turn the pages with the keyboard, and act on reminders', async ({
  page,
  user,
}) => {
  await fillList(page, user);
  const dialog = await openList(page);
  const items = dialog.getByRole('listitem');
  const newer = dialog.getByRole('button', { name: 'Newer' });
  const older = dialog.getByRole('button', { name: 'Older' });
  await expect(items).toHaveCount(20);

  await older.focus();
  await page.keyboard.press('Enter');
  await expect(items).toHaveCount(8);
  await expect(older).toBeFocused();
  await expect(older).toHaveAttribute('aria-disabled', 'true');
  await newer.focus();
  await page.keyboard.press('Enter');
  await expect(items).toHaveCount(20);
  await expect(newer).toBeFocused();

  // With the keyboard, so that the place of the focus shows where the person goes on.
  async function press(item, name) {
    await item.getByRole('button', { name }).focus();
    await page.keyboard.press('Enter');
  }
  const openDay = (item) => item.getByRole('link', { name: /^Open day/ });
  const [first, second, third] = [items.nth(0), items.nth(1), items.nth(2)];
  await press(first, /^In 1 hour/);
  await expect(first).toContainText('Again at');
  await expect(openDay(first)).toBeFocused();
  await press(second, /^Mark read/);
  await expect(second).toContainText('Read');
  await expect(openDay(second)).toBeFocused();
  // A dismissed reminder has no buttons, so the next one is next.
  await press(third, /^Dismiss/);
  await expect(third).toContainText('Dismissed');
  await expect(openDay(items.nth(3))).toBeFocused();
  await items.nth(3).getByRole('link', { name: /^Open day/ }).click();
  await expect(page).toHaveURL(/\/readings\?date=/);
  await expect(page.getByRole('button', { name: 'Reminders, 24 unread' })).toBeVisible();
});
