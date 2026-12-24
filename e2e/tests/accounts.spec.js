import {
  addReading,
  api,
  createUser,
  expect,
  fillLogin,
  heading,
  listReadings,
  logInByApi,
  logOut,
  newAccount,
  saveButton,
  test,
  valueField,
} from './helpers.js';

test("one user cannot read, edit, delete or count another user's reading", async ({
  page,
  user,
  browser,
}) => {
  const reading = await addReading(page, '2025-03-10', 'after_lunch', 577);
  const other = await (await browser.newContext()).newPage();
  await createUser(other, 'Other User');

  expect(await listReadings(other)).toEqual([]);
  expect((await api(other, 'GET', '/api/readings?date=2025-03-10')).body.readings).toEqual([]);
  const change = { date: '2025-03-10', slot: 'after_lunch', value: 100 };
  expect((await api(other, 'PUT', `/api/readings/${reading.id}`, change)).status).toBe(404);
  expect((await api(other, 'DELETE', `/api/readings/${reading.id}`)).status).toBe(404);
  for (const type of ['daily', 'month-to-date', 'monthly']) {
    const date = type === 'monthly' ? '2025-04-10' : '2025-03-10';
    const { body } = await api(other, 'GET', `/api/reports/${type}?date=${date}`);
    expect(body.report).toMatchObject({ count: 0, highest: null, readings: [] });
  }

  await other.goto('/reports/daily?date=2025-03-10');
  await expect(other.getByText('No readings for this period yet.')).toBeVisible();
  await expect(other.getByText('577')).toHaveCount(0);
  expect(await listReadings(page)).toMatchObject([{ id: reading.id, value: 577 }]);
  await other.context().close();
});

test('another tab follows a change of account', async ({ page, user }) => {
  await addReading(page, user.today, 'after_lunch', 577);
  await page.goto('/dashboard');
  await expect(heading(page, 'Hello, Test User')).toBeVisible();
  const otherTab = await page.context().newPage();
  await otherTab.goto('/dashboard');

  await logOut(otherTab);
  await expect(heading(page, 'Log in')).toBeVisible();

  const second = newAccount('Other User');
  await api(otherTab, 'POST', '/api/auth/register', second);
  await fillLogin(otherTab, second);
  await expect(heading(page, 'Hello, Other User')).toBeVisible();
  await expect(page.getByText('577')).toHaveCount(0);
});

test('a save from a page of another account saves nothing', async ({ page, user }) => {
  await page.goto('/readings');
  await page.getByRole('button', { name: 'Add After lunch' }).click();
  await valueField(page).fill('120');

  // A login that the page is not told about, as when the message from the other tab is late.
  const second = await createUser(page, 'Other User');
  const answer = page.waitForResponse((response) => response.request().method() === 'POST');
  await saveButton(page).click();

  expect((await answer).status()).toBe(409);
  await expect(page.getByRole('button', { name: 'Account of Other User' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await listReadings(page)).toEqual([]);
  await logInByApi(page, user);
  expect((await api(page, 'GET', '/api/readings')).body.readings).toEqual([]);
  expect(second.id).not.toBe(user.id);
});

test('a log out, a login and a save at the same moment never save for the new account', async ({
  page,
  user,
}) => {
  const second = await createUser(page, 'Other User');
  await logInByApi(page, user);
  const otherTab = await page.context().newPage();
  await page.goto('/readings');
  await page.getByRole('button', { name: 'Add After lunch' }).click();
  await valueField(page).fill('120');
  await otherTab.goto('/dashboard');
  await otherTab.getByRole('button', { name: /Account of/ }).click();

  async function switchAccount() {
    await otherTab.getByRole('menuitem', { name: 'Log out' }).click();
    await fillLogin(otherTab, second);
    await expect(heading(otherTab, 'Hello, Other User')).toBeVisible();
  }
  // The save can lose the race: the page may already be loading again for the new account.
  await Promise.all([switchAccount(), saveButton(page).click({ timeout: 2000 }).catch(() => {})]);

  await expect(page.getByRole('button', { name: 'Account of Other User' })).toBeVisible();
  expect(await listReadings(page)).toEqual([]);
  await logInByApi(page, user);
  // Saved for the first account, or not at all.
  expect((await listReadings(page)).every((reading) => reading.value === 120)).toBe(true);
});
