import { expect, expectNoScrollingDown, fillLogin, heading, test } from './helpers.js';

for (const colorScheme of ['light', 'dark']) {
  test(`Login, Register and Forgot password fit the window, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const path of ['/login', '/register', '/forgot-password']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoScrollingDown(page);
    }
  });
}

test('a tall window keeps the large picture above the form', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 950 });
  await page.goto('/login');
  await expect(heading(page, 'Log in')).toBeVisible();
  expect((await page.locator('[data-scene="login"]').boundingBox()).height).toBe(192);
});

test('after a wrong password the message shows, and everything can be reached', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 640 });
  await page.goto('/login');
  await fillLogin(page, { email: 'nobody@example.com', password: 'wrong-password' });

  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  for (const control of [
    page.getByRole('button', { name: 'Theme' }),
    page.getByLabel('Email'),
    page.getByLabel('Password', { exact: true }),
    page.getByRole('button', { name: 'Log in' }),
    page.getByRole('link', { name: 'Privacy' }),
  ]) {
    await control.scrollIntoViewIfNeeded();
    await expect(control).toBeInViewport({ ratio: 1 });
  }
});

// As with a zoom of 200%, or a phone on its side.
test('a very small window scrolls, down to the last link', async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 320 });
  await page.goto('/register');
  const last = page.getByRole('link', { name: 'What Sweety stores about you' });
  await expect(last).toBeVisible();
  // The wheel, as a person scrolls: a script can also scroll a box that hides what does not fit.
  await page.mouse.move(500, 200);
  await page.mouse.wheel(0, 3000);
  await expect(last).toBeInViewport({ ratio: 1 });
});

test.describe('on a small phone', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });

  test('the closer form keeps fields and buttons large enough for a finger', async ({ page }) => {
    await page.goto('/register');
    await expect(heading(page, 'Create your account')).toBeVisible();
    for (const field of await page.locator('form input').all()) {
      expect((await field.boundingBox()).height).toBeGreaterThanOrEqual(44);
      const size = await field.evaluate((input) => parseFloat(getComputedStyle(input).fontSize));
      expect(size).toBeGreaterThanOrEqual(16);
    }
    for (const name of ['Show password', 'Create account', 'Theme']) {
      const box = await page.getByRole('button', { name }).boundingBox();
      expect(box.height, name).toBeGreaterThanOrEqual(44);
    }
  });
});
