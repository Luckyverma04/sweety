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
