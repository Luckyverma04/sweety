import { readFile } from 'node:fs/promises';
import { addReading, expect, heading, test } from './helpers.js';

const LABELS = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

// Fixed days in the past, so the reports are the same on every day this runs. In date order.
const READINGS = [
  ['2025-02-10', 'morning_fasting', 88],
  ['2025-02-10', 'after_dinner', 171],
  ['2025-02-28', 'after_lunch', 144],
  ['2025-03-01', 'morning_fasting', 101],
  ['2025-03-01', 'after_breakfast', 100],
  ['2025-03-03', 'after_lunch', 100],
  ['2025-03-10', 'morning_fasting', 100],
  ['2025-03-10', 'after_dinner', 203],
  ['2025-03-11', 'after_lunch', 599],
];

// The numbers, worked out here and not by the app. The average has 1 decimal, and a half goes up.
function calculate(from, to) {
  const values = READINGS.filter(([date]) => date >= from && date <= to).map(([, , value]) => value);
  const sum = values.reduce((total, value) => total + value, 0);
  return {
    Highest: `${Math.max(...values)}mg/dl`,
    Lowest: `${Math.min(...values)}mg/dl`,
    Average: `${(Math.floor((sum * 20 + values.length) / (2 * values.length)) / 10).toFixed(1)}mg/dl`,
    Readings: String(values.length),
  };
}

async function addAll(page, readings) {
  for (const [date, slot, value] of readings) await addReading(page, date, slot, value);
}

const number = (page, label) => page.locator('dt', { hasText: label }).locator('+ dd');

async function expectNumbers(page, numbers) {
  for (const [label, text] of Object.entries(numbers)) {
    await expect(number(page, label)).toHaveText(text);
  }
}

test('the daily, month-to-date and monthly numbers are right', async ({ page, user }) => {
  await addAll(page, READINGS);
  await page.goto('/reports/daily?date=2025-03-10');

  await expect(heading(page, '10 Mar 2025')).toBeVisible();
  await expectNumbers(page, calculate('2025-03-10', '2025-03-10'));

  await page.getByRole('link', { name: 'Month-to-date' }).click();
  await expect(heading(page, '1 Mar 2025 – 10 Mar 2025')).toBeVisible();
  await expectNumbers(page, calculate('2025-03-01', '2025-03-10'));

  await page.getByRole('link', { name: 'Monthly', exact: true }).click();
  await expect(heading(page, '1 Feb 2025 – 28 Feb 2025')).toBeVisible();
  await expectNumbers(page, calculate('2025-02-01', '2025-02-28'));
});

test('an average that ends in a half goes up, and keeps 1 decimal', async ({ page, user }) => {
  await addAll(
    page,
    [101, 100, 100, 100].map((value, index) => ['2025-03-10', Object.keys(LABELS)[index], value])
  );
  await page.goto('/reports/daily?date=2025-03-10');
  await expect(number(page, 'Average')).toHaveText('100.3mg/dl');

  await addReading(page, '2025-03-09', 'after_lunch', 110);
  await page.goto('/reports/daily?date=2025-03-09');
  await expect(number(page, 'Average')).toHaveText('110.0mg/dl');
});

test('in January the monthly report is December of the year before', async ({ page, user }) => {
  await addAll(page, [
    ['2025-12-01', 'after_lunch', 90],
    ['2025-12-31', 'after_lunch', 190],
    ['2026-01-01', 'after_lunch', 300],
  ]);
  await page.goto('/reports/monthly?date=2026-01-15');

  await expect(heading(page, '1 Dec 2025 – 31 Dec 2025')).toBeVisible();
  await expectNumbers(page, { Highest: '190mg/dl', Lowest: '90mg/dl', Readings: '2' });
});

for (const type of ['daily', 'month-to-date', 'monthly']) {
  test(`an empty ${type} report says so and shows no numbers`, async ({ page, user }) => {
    await page.goto(`/reports/${type}?date=2025-03-10`);

    await expect(page.getByText('No readings for this period yet.')).toBeVisible();
    await expect(page.locator('dt')).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save as CSV' })).toHaveCount(0);
  });
}

test('a day without a reading is a gap in the chart, never 0', async ({ page, user }) => {
  await addAll(page, [
    ['2025-03-01', 'after_lunch', 110],
    ['2025-03-02', 'after_lunch', 120],
    ['2025-03-04', 'after_lunch', 130],
    ['2025-03-05', 'after_lunch', 140],
  ]);
  await page.goto('/reports/month-to-date?date=2025-03-05');
  // A chart is drawn only near the screen.
  await page.locator('figure', { hasText: 'After lunch' }).scrollIntoViewIfNeeded();
  const chart = page.getByRole('application', { name: /^Chart of the After lunch readings/ });

  // A dot for each reading, and a line in 2 pieces around 3 March.
  await expect(chart.locator('.recharts-line-dot')).toHaveCount(4);
  const path = await chart.locator('.recharts-line-curve').getAttribute('d');
  expect(path.match(/M/g)).toHaveLength(2);

  // The middle of the chart is 3 March.
  await chart.hover({ position: { x: (await chart.boundingBox()).width / 2 + 16, y: 60 } });
  await expect(page.getByRole('status').filter({ hasText: '3 Mar' })).toContainText('No reading');

  const row = page.getByRole('row', { name: /1 Mar 2025/ });
  await expect(row.getByRole('cell').filter({ hasText: 'No reading' })).toHaveCount(3);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true });

  test('the last chart is drawn only once the person scrolls to it', async ({ page, user }) => {
    await addAll(page, READINGS);
    await page.goto('/reports/monthly?date=2025-03-10');
    const figure = (label) => page.locator('figure', { hasText: label });
    // The charts by time of day come after the numbers, so none is near at the start. Here the
    // first one ends at the bottom of the screen, and the last one is far below.
    await expect(figure('Morning (fasting)').getByRole('application')).toHaveCount(0);
    await figure('Morning (fasting)').evaluate((chart) => chart.scrollIntoView({ block: 'end' }));

    await expect(figure('Morning (fasting)').getByRole('application')).toBeVisible();
    await expect(figure('After dinner').getByRole('application')).toHaveCount(0);
    // Its text is there all the same, for a screen reader.
    await expect(figure('After dinner')).toContainText('Chart of the After dinner readings');

    await figure('After dinner').scrollIntoViewIfNeeded();

    await expect(figure('After dinner').getByRole('application')).toBeVisible();
  });
});

test('Save as CSV gives the readings of the report', async ({ page, user }) => {
  await addAll(page, READINGS);
  await page.goto('/reports/month-to-date?date=2025-03-03');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save as CSV' }).click(),
  ]);

  expect(download.suggestedFilename()).toBe('sweety-2025-03-01-to-2025-03-03.csv');
  // The newest day first, and each day in the order of its slots.
  expect(await readFile(await download.path(), 'utf8')).toBe(
    [
      'Date,Slot,Value (mg/dl)',
      '2025-03-03,After lunch,100',
      '2025-03-01,Morning (fasting),101',
      '2025-03-01,After breakfast,100',
    ].join('\r\n')
  );
});

// A table of a whole month kept on one page would leave most of the first page empty.
test('a printed monthly report starts its table on the first page', async ({ page, user }) => {
  await addAll(
    page,
    Array.from({ length: 30 }, (unused, day) => [
      `2025-06-${String(day + 1).padStart(2, '0')}`,
      'after_lunch',
      120,
    ])
  );
  await page.goto('/reports/monthly?date=2025-07-01');
  await expect(page.getByRole('table')).toBeVisible();

  const pdf = await page.pdf({ format: 'A4' });

  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
});
