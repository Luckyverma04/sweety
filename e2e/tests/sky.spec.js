import { createUser, expect, greeting, test } from './helpers.js';

// The words of the Dashboard lie on a picture: a sun, a moon, clouds and mountains. A rule of
// contrast checkers cannot see that, so the pixels behind the words are measured.

const HOURS = [6, 11, 15, 20];

// The server says the hour, so the answer to "who am I" is changed on its way.
async function fakeHour(page, hour) {
  await page.unroute('**/api/auth/me');
  await page.route('**/api/auth/me', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), hour } });
  });
}

async function openHero(page, name) {
  await page.goto('/dashboard');
  await expect(greeting(page, name)).toBeVisible();
  await expect(page.getByText('0 of 4')).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    const pictures = [...document.querySelectorAll('.sky-hero img')];
    await Promise.all(pictures.map((picture) => picture.decode()));
  });
}

// The part of the pixels behind the lines of an element that its words stand off by this much.
async function readable(page, element, atLeast) {
  const { color, boxes } = await element.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const boxes = [...range.getClientRects()]
      .filter((box) => box.width > 1)
      .map(({ x, y, width, height }) => ({ x, y, width, height }));
    const color = getComputedStyle(node).color;
    // Hidden words keep their place, and the picture behind them can be seen.
    node.style.color = 'transparent';
    return { color, boxes };
  });

  let good = 0;
  let all = 0;
  for (const box of boxes) {
    const shot = await page.screenshot({ clip: box });
    const counted = await page.evaluate(
      async ({ data, color, atLeast }) => {
        const bytes = Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0));
        const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(picture.width, picture.height);
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const light = ([r, g, b]) =>
          [r, g, b]
            .map((value) => value / 255)
            .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            .reduce((sum, v, index) => sum + v * [0.2126, 0.7152, 0.0722][index], 0);
        // The canvas turns any way of writing a colour into its 3 numbers.
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const ink = light(context.getImageData(0, 0, 1, 1).data);
        context.drawImage(picture, 0, 0);
        const pixels = context.getImageData(0, 0, picture.width, picture.height).data;
        let good = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const paper = light(pixels.subarray(i, i + 3));
          const contrast = (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05);
          if (contrast >= atLeast) good += 1;
        }
        return { good, all: pixels.length / 4 };
      },
      { data: shot.toString('base64'), color, atLeast }
    );
    good += counted.good;
    all += counted.all;
  }
  await element.evaluate((node) => node.style.removeProperty('color'));
  return good / all;
}

const dateLine = (page) => page.locator('.sky-hero > p');

for (const width of [320, 390, 820, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`the greeting and date can be read at ${width}px, ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      const { name } = await createUser(page);

      for (const hour of HOURS) {
        await fakeHour(page, hour);
        await openHero(page, name);
        const at = `at ${hour} o'clock`;
        expect(await readable(page, greeting(page, name), 3), `greeting ${at}`).toBeGreaterThanOrEqual(0.98);
        expect(await readable(page, dateLine(page), 4.5), `date ${at}`).toBeGreaterThanOrEqual(0.98);
      }
    });
  }
}

// Stops the change of the sky this many milliseconds after it has begun.
async function freezeSky(page, theme, time) {
  await page.evaluate(
    async ({ theme, time }) => {
      const root = document.documentElement;
      root.dataset.theme = theme;
      getComputedStyle(root).getPropertyValue('--sky');
      const change = root.getAnimations().find((one) => one.transitionProperty === '--sky');
      change.pause();
      change.currentTime = time;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    },
    { theme, time }
  );
}

for (const [from, to] of [
  ['light', 'dark'],
  ['dark', 'light'],
]) {
  test(`the panel can be read while the sky turns from ${from} to ${to}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: from, reducedMotion: 'no-preference' });
    const { name } = await createUser(page);
    const words = page.locator('.sky-hero .glass p');

    for (const time of [200, 400]) {
      await page.evaluate(() => delete document.documentElement.dataset.theme).catch(() => {});
      await openHero(page, name);
      await freezeSky(page, to, time);
      expect(await readable(page, words, 4.5), `after ${time} ms`).toBeGreaterThanOrEqual(0.98);
    }
  });
}
