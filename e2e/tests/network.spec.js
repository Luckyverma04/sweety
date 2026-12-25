import { expect, heading, listReadings, saveButton, test, valueField } from './helpers.js';

const UNREACHABLE = 'Cannot reach the server. Please try again in a moment.';

test('says so when the server is away at the start, and can try again', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.abort());
  await page.goto('/login');
  await expect(page.getByRole('alert')).toHaveText(UNREACHABLE);

  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(heading(page, 'Log in')).toBeVisible();
});

test('waits for a server that is waking up', async ({ page }) => {
  let tries = 0;
  // The first answer is what a proxy sends when the server does not answer in time.
  await page.route('**/api/auth/me', (route) => {
    tries += 1;
    return tries === 1 ? route.fulfill({ status: 504, body: 'Gateway timeout' }) : route.continue();
  });

  await page.goto('/login');

  await expect(heading(page, 'Log in')).toBeVisible();
  expect(tries).toBe(2);
});

test('says so when readings cannot be loaded, and can try again', async ({ page, user }) => {
  await page.route('**/api/readings?**', (route) => route.abort());
  await page.goto('/dashboard');
  await expect(page.getByRole('alert')).toHaveText(UNREACHABLE);

  await page.unroute('**/api/readings?**');
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByRole('button', { name: 'Add After lunch' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('shows that it is loading while the answer is on its way', async ({ page, user }) => {
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/reports/**', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/reports/daily');
  await expect(page.getByText('Loading…')).toBeVisible();
  release();

  await expect(page.getByText('No readings for this period yet.')).toBeVisible();
  await expect(page.getByText('Loading…')).toHaveCount(0);
});

test('a failed save keeps the text, and can be sent again', async ({ page, user }) => {
  await page.goto('/readings');
  await page.getByRole('button', { name: 'Add After lunch' }).click();
  await valueField(page).fill('123');
  await page.route('**/api/readings', (route) => route.abort());
  await saveButton(page).click();

  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(UNREACHABLE);
  await expect(valueField(page)).toHaveValue('123');
  await page.unroute('**/api/readings');
  await saveButton(page).click();

  await expect(page.getByRole('status')).toContainText('Saved: After lunch');
  expect(await listReadings(page)).toMatchObject([{ value: 123 }]);
});

test('stops waiting for a server that does not answer', async ({ page, user }) => {
  await page.goto('/readings');
  await page.getByRole('button', { name: 'Add After lunch' }).click();
  await valueField(page).fill('123');
  // The request is never answered.
  await page.route('**/api/readings', () => {});
  await saveButton(page).click();
  await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();

  // The time limit of the client is 10 seconds.
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
    'The server took too long to answer. Please try again.',
    { timeout: 15_000 }
  );
  await expect(valueField(page)).toHaveValue('123');
  await expect(saveButton(page)).toBeEnabled();
});
