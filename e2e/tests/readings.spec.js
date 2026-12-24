import {
  addReading,
  createUser,
  daysBefore,
  expect,
  heading,
  listReadings,
  logInByApi,
  saveButton,
  test,
  valueField,
} from './helpers.js';

test('add, edit and delete a reading', async ({ page, user }) => {
  await page.goto('/readings');
  await page.getByRole('button', { name: 'Add After lunch' }).click();
  await valueField(page).fill('130');
  await saveButton(page).click();

  await expect(page.getByRole('status')).toContainText('Saved: After lunch');
  await expect(page.getByRole('button', { name: 'Edit After lunch' })).toBeFocused();

  await page.getByRole('button', { name: 'Edit After lunch' }).click();
  await expect(valueField(page)).toHaveValue('130');
  await valueField(page).fill('145');
  await saveButton(page).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'After lunch' })).toContainText('145');
  expect(await listReadings(page)).toMatchObject([{ date: user.today, value: 145 }]);

  await page.getByRole('button', { name: 'Delete After lunch' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Deleted: After lunch');
  await expect(page.getByRole('button', { name: 'Add After lunch' })).toBeFocused();
  expect(await listReadings(page)).toEqual([]);
});

test('move a reading to another slot and day', async ({ page, user }) => {
  const day = daysBefore(user.today, 3);
  await addReading(page, user.today, 'after_lunch', 130);
  await page.goto('/dashboard');

  await page.getByRole('button', { name: 'Edit After lunch' }).click();
  await page.getByLabel('Slot').selectOption('after_breakfast');
  await page.getByLabel('Date', { exact: true }).fill(day);
  await saveButton(page).click();

  await expect(page).toHaveURL(`/dashboard?date=${day}`);
  await expect(page.getByRole('button', { name: 'Edit After breakfast' })).toBeFocused();
  expect(await listReadings(page)).toMatchObject([
    { date: day, slot: 'after_breakfast', value: 130 },
  ]);
});

const BETWEEN = 'Value must be between 40 and 600 mg/dl.';

for (const [name, typed, message] of [
  ['an empty value', '', 'Please enter a glucose value.'],
  ['39', '39', BETWEEN],
  ['601', '601', BETWEEN],
  ['95.5', '95.5', 'Value must be a whole number between 40 and 600 mg/dl.'],
]) {
  test(`${name} is refused beside the field, and nothing is saved`, async ({ page, user }) => {
    await page.goto('/readings');
    await page.getByRole('button', { name: 'Add After lunch' }).click();
    await valueField(page).fill(typed);
    await saveButton(page).click();

    await expect(valueField(page)).toHaveAccessibleDescription(message);
    await expect(valueField(page)).toBeFocused();
    await expect(valueField(page)).toHaveValue(typed);
    expect(await listReadings(page)).toEqual([]);
  });
}

for (const value of [40, 600]) {
  test(`${value} is accepted`, async ({ page, user }) => {
    await page.goto('/readings');
    await page.getByRole('button', { name: 'Add After lunch' }).click();
    await valueField(page).fill(String(value));
    await saveButton(page).click();

    await expect(page.getByRole('listitem').filter({ hasText: 'After lunch' })).toContainText(
      `${value}mg/dl`
    );
    expect(await listReadings(page)).toMatchObject([{ value }]);
  });
}

test('a future date is refused', async ({ page, user }) => {
  const tomorrow = daysBefore(user.today, -1);
  await page.goto('/readings');
  await expect(page.getByRole('button', { name: 'Next day' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );

  await page.getByRole('button', { name: 'Add After lunch' }).click();
  await valueField(page).fill('120');
  await page.getByLabel('Date', { exact: true }).fill(tomorrow);
  await saveButton(page).click();
  await expect(page.getByLabel('Date', { exact: true })).toHaveAccessibleDescription(
    'Date cannot be in the future.'
  );
  expect(await listReadings(page)).toEqual([]);

  await page.goto(`/readings?date=${tomorrow}`);
  await expect(page.getByRole('alert')).toHaveText('Date cannot be in the future.');
});

test('a slot cannot be filled twice', async ({ page, user }) => {
  await addReading(page, user.today, 'after_lunch', 130);
  await page.goto('/readings');

  await page.getByRole('button', { name: 'Add After dinner' }).click();
  await valueField(page).fill('120');
  await page.getByLabel('Slot').selectOption('after_lunch');
  await saveButton(page).click();

  await expect(page.getByLabel('Slot')).toHaveAccessibleDescription(
    'You already have an After lunch reading for this date.'
  );
  await expect(page.getByLabel('Slot')).toBeFocused();
  expect(await listReadings(page)).toHaveLength(1);
});

test('two devices saving one slot at the same moment save one reading', async ({ browser }) => {
  const devices = await Promise.all(
    [1, 2].map(async () => (await browser.newContext()).newPage())
  );
  const account = await createUser(devices[0]);
  await logInByApi(devices[1], account);
  for (const [index, page] of devices.entries()) {
    await page.goto('/readings');
    await page.getByRole('button', { name: 'Add After lunch' }).click();
    await valueField(page).fill(String(120 + index));
  }

  await Promise.all(devices.map((page) => saveButton(page).click()));

  // One dialog closes and the other one says why it stays open.
  await expect
    .poll(async () => {
      const dialogs = await Promise.all(devices.map((page) => page.getByRole('dialog').count()));
      return dialogs.sort();
    })
    .toEqual([0, 1]);
  const refused = (await devices[0].getByRole('dialog').count()) ? devices[0] : devices[1];
  await expect(refused.getByLabel('Slot')).toHaveAccessibleDescription(
    'You already have an After lunch reading for this date.'
  );
  expect(await listReadings(devices[0])).toHaveLength(1);
  await Promise.all(devices.map((page) => page.context().close()));
});

test('the calendar opens a day, and shows how full it is', async ({ page, user }) => {
  await addReading(page, `2025-03-05`, 'after_lunch', 130);
  await page.goto('/readings?date=2025-03-10');

  const calendar = page.getByRole('region', { name: 'Calendar' });
  await calendar.getByRole('button', { name: '5 Mar 2025, 1 of 4 recorded' }).click();

  await expect(page).toHaveURL('/readings?date=2025-03-05');
  await expect(page.getByRole('button', { name: 'Edit After lunch' })).toBeVisible();
  await expect(heading(page, 'March 2025')).toBeVisible();
});
