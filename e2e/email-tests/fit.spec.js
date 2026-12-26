import { expect, expectNoScrollingDown, heading, newAccount, test } from '../tests/helpers.js';

test('the page that asks for the code fits the window', async ({ page }) => {
  const account = newAccount();
  await page.goto('/register');
  await page.getByLabel('Name').fill(account.name);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password (at least 8 characters)').fill(account.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(heading(page, 'Check your email')).toBeVisible();
  await expectNoScrollingDown(page);
});

test('the pages for a forgotten password fit the window', async ({ page }) => {
  await page.goto('/forgot-password');
  await expect(heading(page, 'Forgot password?')).toBeVisible();
  await expectNoScrollingDown(page);

  await page.getByLabel('Email').fill(newAccount().email);
  await page.getByRole('button', { name: 'Send a code' }).click();
  await expect(heading(page, 'New password')).toBeVisible();
  await expectNoScrollingDown(page);
});
