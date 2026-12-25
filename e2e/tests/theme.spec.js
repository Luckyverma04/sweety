import {
  expect,
  greeting,
  heading,
  saveButton,
  test,
  valueField,
} from './helpers.js';

// The other tests run without motion. These are about the change from day to night.
test.use({ contextOptions: { reducedMotion: 'no-preference' }, colorScheme: 'light' });

async function choose(page, name) {
  await page.getByRole('button', { name: 'Theme' }).click();
  await page.getByRole('menuitemradio', { name }).click();
}

// The colour of the words over the sky.
function readTextColour(page) {
  return page.locator('.sky-frame').evaluate((frame) => getComputedStyle(frame).color);
}

// The pictures that a theme change fades, by their view-transition-name.
function readFadedParts(page) {
  return page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => animation.effect.pseudoElement ?? '')
      .join(' ')
  );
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

test('the sky arrives at night and at day, and the words turn with it', async ({ page }) => {
  await page.goto('/login');
  await expect(heading(page, 'Log in')).toBeVisible();
  const byDay = await readTextColour(page);

  await choose(page, 'Dark');
  // It takes its time: the sun is still going down.
  expect(Number(await readSky(page))).toBeLessThan(1);
  await expect.poll(() => readSky(page), { timeout: 6000 }).toBe('1');
  expect(await readTextColour(page)).not.toBe(byDay);

  await choose(page, 'Light');
  await expect.poll(() => readSky(page), { timeout: 6000 }).toBe('0');
  expect(await readTextColour(page)).toBe(byDay);
});

test('a chosen night is there from the first picture after a reload', async ({ page }) => {
  await page.goto('/login');
  await choose(page, 'Dark');
  await page.reload();
  await expect(heading(page, 'Log in')).toBeVisible();

  // Read once: a sunset after the reload would still be on its way.
  expect(await readSky(page)).toBe('1');
});

test('with reduced motion the sky changes at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/login');

  await choose(page, 'Dark');

  expect(await readSky(page)).toBe('1');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the header, the bar and the message stay above the sky during a change', async ({
    page,
    user,
  }) => {
    await page.goto('/dashboard');
    await expect(greeting(page, user.name)).toBeVisible();
    await page.getByRole('button', { name: 'Add After lunch' }).click();
    await valueField(page).fill('120');
    await saveButton(page).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();

    await choose(page, 'Dark');

    // Each is faded as a picture of its own, which is drawn above the live sky.
    for (const name of ['header', 'bar', 'toast']) {
      await expect.poll(() => readFadedParts(page)).toContain(`(${name})`);
    }
  });
});
