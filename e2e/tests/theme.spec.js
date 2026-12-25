import { expect, greeting, heading, test } from './helpers.js';

// The other tests run without motion. These are about the change from day to night.
test.use({ contextOptions: { reducedMotion: 'no-preference' }, colorScheme: 'light' });

async function choose(page, name) {
  await page.getByRole('button', { name: 'Theme' }).click();
  await page.getByRole('menuitemradio', { name }).click();
}

// The number that places the sun and colours the valley: 0 is day, 1 is night.
function readSky(page) {
  return page
    .locator('.sky-frame')
    .evaluate((frame) => getComputedStyle(frame).getPropertyValue('--sky'));
}

// When the last part of the fade between the old and the new page ends, in milliseconds.
function readFadeEnd(page) {
  return page.evaluate(() => {
    const parts = document
      .getAnimations()
      .filter((animation) => animation.effect.pseudoElement?.startsWith('::view-transition'));
    return Math.max(0, ...parts.map((part) => part.effect.getComputedTiming().endTime));
  });
}

async function expectSecondChoiceToWork(page) {
  const button = await page.getByRole('button', { name: 'Theme' }).boundingBox();
  await choose(page, 'Dark');
  await expect.poll(() => readFadeEnd(page)).toBeGreaterThan(0);
  // No click reaches the page during the fade, so it has to be short.
  expect(await readFadeEnd(page)).toBeLessThanOrEqual(450);

  await page.waitForTimeout(600);
  // The bare mouse, because a locator would wait until the page takes the click.
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
  await page.getByRole('menuitemradio', { name: 'Light' }).click({ timeout: 2000 });

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => readSky(page)).toBe('0');
}

test('a second choice with the mouse, 600 ms after the first, is taken on Login', async ({
  page,
}) => {
  await page.goto('/login');
  await expect(heading(page, 'Log in')).toBeVisible();

  await expectSecondChoiceToWork(page);
});

test('a second choice with the mouse, 600 ms after the first, is taken on the Dashboard', async ({
  page,
  user,
}) => {
  await page.goto('/dashboard');
  await expect(greeting(page, user.name)).toBeVisible();

  await expectSecondChoiceToWork(page);
});
