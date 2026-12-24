import {
  DEMO,
  createUser,
  expect,
  fillLogin,
  heading,
  logOut,
  newAccount,
  saveButton,
  test,
  valueField,
} from './helpers.js';

test('register, then log in', async ({ page }) => {
  const account = newAccount();
  await page.goto('/register');
  await page.getByLabel('Name').fill(account.name);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password (at least 8 characters)').fill(account.password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('status')).toContainText('Your account is ready. Please log in.');
  await fillLogin(page, account);

  await expect(heading(page, 'Hello, Test User')).toBeVisible();
  await expect(page).toHaveURL('/dashboard');
});

test('an email can be registered only once', async ({ page }) => {
  const account = await createUser(page);
  await page.context().clearCookies();
  await page.goto('/register');
  await page.getByLabel('Name').fill('Test User');
  await page.getByLabel('Email').fill(account.email.toUpperCase());
  await page.getByLabel('Password (at least 8 characters)').fill(account.password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByLabel('Email')).toHaveAccessibleDescription(
    'This email is already registered.'
  );
  await expect(page.getByLabel('Email')).toBeFocused();
});

test('the demo user can log in and has readings', async ({ page }) => {
  await page.goto('/login');
  await fillLogin(page, DEMO);

  await expect(heading(page, 'Hello, Demo User')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Readings of the day' })).toContainText('2 of 4');
  await expect(page.getByRole('table', { name: 'Recent readings in mg/dl' })).toBeVisible();
});

test('a wrong password and an unknown email are refused in the same words', async ({ page }) => {
  await page.goto('/login');
  for (const account of [{ ...DEMO, password: 'not-the-password' }, newAccount()]) {
    await fillLogin(page, account);
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
    await expect(page).toHaveURL('/login');
  }
});

test('after a log out, Back shows nothing private', async ({ page, user }) => {
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Readings' }).click();
  await expect(heading(page, 'Readings')).toBeVisible();

  await logOut(page);
  await expect(page.getByText('Please log in to continue.')).toBeHidden();
  await page.goBack();

  await expect(heading(page, 'Log in')).toBeVisible();
  await expect(page.getByText(user.name)).toHaveCount(0);
  await expect(page.getByText('Not recorded')).toHaveCount(0);
});

test('a log out cancels the login also for a copy of the cookie', async ({ page, user }) => {
  const [cookie] = await page.context().cookies();
  await page.goto('/dashboard');
  await expect(heading(page, `Hello, ${user.name}`)).toBeVisible();
  await logOut(page);

  await page.context().addCookies([cookie]);

  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
});

test('an expired login leads to Login, and back to the same page', async ({ page, user }) => {
  await page.goto(`/readings?date=${user.today}`);
  await page.getByRole('button', { name: 'Add After lunch' }).click();
  await valueField(page).fill('120');

  await page.context().clearCookies();
  await saveButton(page).click();

  await expect(page.getByRole('status')).toContainText('Please log in to continue.');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await fillLogin(page, user);
  await expect(page).toHaveURL(`/readings?date=${user.today}`);
  await expect(page.getByRole('button', { name: 'Add After lunch' })).toBeVisible();
});

test('a page that needs a login asks for it', async ({ page }) => {
  await page.goto('/reports/monthly');

  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('status')).toContainText('Please log in to continue.');
});
