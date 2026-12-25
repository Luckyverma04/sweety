import { addReading, daysBefore, expect, test } from './helpers.js';

// `vite preview` sends the Content-Security-Policy of customHttp.yml, as the hosted page will.
test('nothing that the app does is blocked by its Content-Security-Policy', async ({
  page,
  user,
}) => {
  const blocked = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  page.on('pageerror', (error) => blocked.push(error.message));

  const response = await page.goto('/dashboard');
  expect(response.headers()['content-security-policy']).toContain("script-src 'self'");

  await addReading(page, user.today, 'after_lunch', 120);
  // A day in the month before, for the charts of the Monthly report.
  const lastMonth = daysBefore(user.today, Number(user.today.slice(8)));
  await addReading(page, lastMonth, 'after_lunch', 140);
  await page.reload();

  // A chart and its tip.
  await page.getByRole('application').hover({ position: { x: 100, y: 100 } });
  // Both menus, and the theme that theme.js sets before the page is drawn.
  await page.getByRole('button', { name: 'Theme' }).click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await page.getByRole('button', { name: /Account of/ }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  // A dialog.
  await page.getByRole('button', { name: 'Edit After lunch' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/readings');
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeVisible();
  await page.goto('/reports/monthly');
  await expect(page.getByRole('application').first()).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save as CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toContain('sweety-');

  await page.context().clearCookies();
  // Without a code on the way, the two code pages lead back to the start of their flow.
  for (const path of [
    '/login',
    '/register',
    '/verify-email',
    '/forgot-password',
    '/reset-password',
    '/nothing',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }

  expect(blocked).toEqual([]);
});
