import AxeBuilder from '@axe-core/playwright';
import {
  DEMO,
  addReading,
  createUser,
  expect,
  greeting,
  heading,
  listReadings,
  logInByApi,
  saveButton,
  test,
  valueField,
} from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function expectNoViolations(page, name) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target)}`);
  expect(found, name).toEqual([]);
}

// Presses Tab until the element has the focus, as a person without a mouse would.
async function tabTo(page, target, key = 'Tab') {
  for (let step = 0; step < 40; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

test('with only the keyboard: log in, add a reading and delete it', async ({ page, user }) => {
  await page.context().clearCookies();
  await page.goto('/login');
  await tabTo(page, page.getByLabel('Email'));
  await page.keyboard.type(user.email);
  await tabTo(page, page.getByLabel('Password', { exact: true }));
  await page.keyboard.type(user.password);
  await page.keyboard.press('Enter');
  await expect(greeting(page, user.name)).toBeVisible();

  await tabTo(page, page.getByRole('button', { name: 'Add After lunch' }));
  await page.keyboard.press('Enter');
  await expect(valueField(page)).toBeFocused();
  await page.keyboard.type('140');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Edit After lunch' })).toBeFocused();

  await tabTo(page, page.getByRole('button', { name: 'Delete After lunch' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Delete After lunch' })).toBeFocused();

  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('button', { name: 'Delete', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Add After lunch' })).toBeFocused();
  expect(await listReadings(page)).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  async function expectNoSidewaysScrolling(page, name) {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(extra, name).toBeLessThanOrEqual(0);
  }

  test('no page scrolls sideways, and a reading can be added', async ({ page }) => {
    for (const path of ['/login', '/register']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoSidewaysScrolling(page, path);
    }
    await logInByApi(page, DEMO);
    for (const [path, ready] of [
      ['/dashboard', page.getByRole('application')],
      ['/readings', page.getByRole('region', { name: 'Calendar' })],
      ['/reports/daily', page.getByRole('table')],
      ['/reports/month-to-date', page.getByRole('table')],
      ['/reports/monthly', page.getByRole('application').first()],
    ]) {
      await page.goto(path);
      await expect(ready).toBeVisible();
      await expectNoSidewaysScrolling(page, path);
    }
  });

  test('the navigation is at the bottom, and a dialog fits', async ({ page, user }) => {
    await page.goto('/dashboard');
    const navigation = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
    expect(navigation.y + navigation.height).toBeCloseTo(844, 0);

    await page.getByRole('button', { name: 'Add After lunch' }).tap();
    const dialog = await page.getByRole('dialog').boundingBox();
    expect(dialog.x).toBeGreaterThanOrEqual(0);
    expect(dialog.x + dialog.width).toBeLessThanOrEqual(390);
    await valueField(page).fill('120');
    await saveButton(page).tap();
    await expect(page.getByRole('button', { name: 'Edit After lunch' })).toBeVisible();

    await page.getByRole('link', { name: 'Reports' }).first().tap();
    await expect(heading(page, 'Reports')).toBeVisible();
  });
});

test.describe('on the narrowest phone', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

  test('nothing covers the title of Login and Register', async ({ page }) => {
    for (const path of ['/login', '/register']) {
      await page.goto(path);
      const title = page.getByRole('heading', { level: 1 });
      await expect(title).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const theme = await page.getByRole('button', { name: 'Theme' }).boundingBox();
      // The lines of text, not the heading: its box can be wider than what it shows.
      const lines = await title.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return Array.from(range.getClientRects(), (line) => line.toJSON());
      });
      const covered = lines.filter(
        (line) =>
          line.right > theme.x &&
          line.left < theme.x + theme.width &&
          line.bottom > theme.y &&
          line.top < theme.y + theme.height
      );
      expect(covered, path).toEqual([]);
    }
  });

  test('the whole date fits in its field, beside the Today button', async ({ page, user }) => {
    for (const path of ['/dashboard', '/readings', '/reports/daily']) {
      await page.goto(`${path}?date=2020-01-01`);
      const today = page.getByRole('button', { name: 'Today' });
      await expect(today, path).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const field = page.locator('input[type="date"]').first();
      // How wide the field is, and how wide it would be with all the room it wants.
      const { width, needed } = await field.evaluate((input) => {
        const copy = input.cloneNode();
        copy.style.cssText = 'position: absolute; width: max-content';
        input.after(copy);
        const sizes = { width: input.offsetWidth, needed: copy.offsetWidth };
        copy.remove();
        return sizes;
      });
      expect(width, path).toBeGreaterThanOrEqual(needed);
      for (const control of [field, today]) {
        expect((await control.boundingBox()).height, path).toBe(44);
      }
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(extra, path).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('at 320 pixels, and with the longest name', () => {
  const LONGEST_NAME = 'Maximiliana '.repeat(9).trim().slice(0, 100);

  for (const width of [320, 1440]) {
    test(`a name of 100 characters stays clear of the moments at ${width} pixels`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await createUser(page, LONGEST_NAME);
      await page.goto('/dashboard');
      const title = greeting(page, LONGEST_NAME);
      await expect(title).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      // The lines of text: the box of the heading has free space for the arc.
      const lines = await title.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return Array.from(range.getClientRects(), (line) => line.toJSON());
      });
      for (const moment of await page.locator('.sky-moment').all()) {
        const box = await moment.boundingBox();
        const covered = lines.filter(
          (line) =>
            line.right > box.x &&
            line.left < box.x + box.width &&
            line.bottom > box.y &&
            line.top < box.y + box.height
        );
        expect(covered).toEqual([]);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
    });
  }

  test('no page scrolls sideways, and none asks another address for anything', async ({
    page,
    user,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const elsewhere = [];
    page.on('request', (request) => {
      const { protocol, hostname } = new URL(request.url());
      if (protocol.startsWith('http') && hostname !== 'localhost') elsewhere.push(request.url());
    });
    await addReading(page, user.today, 'after_lunch', 600);

    for (const path of [
      '/dashboard',
      '/readings',
      '/reports/daily',
      '/reports/month-to-date',
      '/reports/monthly',
      '/nothing',
      '/login',
      '/register',
      '/forgot-password',
    ]) {
      // A logged-in user is sent on from the last 3 pages.
      if (path === '/login') await page.context().clearCookies();
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(extra, path).toBeLessThanOrEqual(0);
    }
    expect(elsewhere).toEqual([]);
  });
});

// The page colour of each theme, from index.css.
const PAGE_COLOUR = { light: 'rgb(247, 244, 234)', dark: 'rgb(11, 17, 48)' };

function pageColour(page) {
  // It is on the root: the world behind the app lies between it and the body.
  return page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
}

async function chooseTheme(page, label) {
  await page.getByRole('button', { name: 'Theme' }).click();
  await page.getByRole('menuitemradio', { name: label }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
}

test('the theme follows the device until one is chosen, and the choice stays', async ({
  page,
  user,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/dashboard');
  expect(await pageColour(page)).toBe(PAGE_COLOUR.light);
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await pageColour(page)).toBe(PAGE_COLOUR.dark);

  await chooseTheme(page, 'Light');
  expect(await pageColour(page)).toBe(PAGE_COLOUR.light);
  await page.reload();
  await expect(greeting(page, user.name)).toBeVisible();
  expect(await pageColour(page)).toBe(PAGE_COLOUR.light);

  await chooseTheme(page, 'Same as device');
  expect(await pageColour(page)).toBe(PAGE_COLOUR.dark);
  // The sky is night too: 1 is night.
  await expect(page.locator('.sky-frame')).toHaveCSS('--sky', '1');
});

for (const colorScheme of ['light', 'dark']) {
  test.describe(`axe, ${colorScheme}`, () => {
    test.use({ colorScheme });

    test('every page', async ({ page }) => {
      for (const path of ['/login', '/register', '/nothing']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expectNoViolations(page, path);
      }
      await logInByApi(page, DEMO);
      for (const [path, ready] of [
        ['/dashboard', page.getByRole('application')],
        ['/readings', page.getByRole('region', { name: 'Calendar' })],
        ['/reports/daily', page.getByRole('table')],
        ['/reports/month-to-date', page.getByRole('table')],
        ['/reports/monthly', page.getByRole('application').first()],
        ['/reports/daily?date=2020-01-01', page.getByText('No readings for this period yet.')],
      ]) {
        await page.goto(path);
        await expect(ready).toBeVisible();
        await expectNoViolations(page, path);
      }
    });

    test('every dialog and menu', async ({ page, user }) => {
      await addReading(page, user.today, 'after_lunch', 130);
      await page.goto('/readings');

      await page.getByRole('button', { name: 'Add After dinner' }).click();
      await saveButton(page).click();
      await expect(page.getByText('Please enter a glucose value.')).toBeVisible();
      await expectNoViolations(page, 'add dialog with an error');
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Edit After lunch' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoViolations(page, 'edit dialog');
      await saveButton(page).click();
      await expect(page.getByRole('status')).toContainText('Saved');
      await expectNoViolations(page, 'message after saving');

      await page.getByRole('button', { name: 'Delete After lunch' }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await expectNoViolations(page, 'delete dialog');
      await page.keyboard.press('Escape');

      for (const name of ['Theme', `Account of ${user.name}`]) {
        await page.getByRole('button', { name }).click();
        await expect(page.getByRole('menu')).toBeVisible();
        await expectNoViolations(page, name);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('menu')).toHaveCount(0);
      }
    });
  });
}

test('nothing on the Dashboard jumps when the readings arrive', async ({ page }) => {
  await page.setViewportSize({ width: 1350, height: 940 });
  await logInByApi(page, DEMO);
  // Adds up how far things that are on the screen move, as Core Web Vitals does.
  await page.addInitScript(() => {
    window.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.shift += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/readings?**', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/dashboard');
  await expect(greeting(page, 'Demo User')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  release();
  await expect(page.getByRole('application')).toBeVisible();
  // The browser reports a shift after it has drawn the next picture.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  );

  // This browser draws no scrollbar, so it counts less than a real one. Without a jump it is
  // close to 0.
  expect(await page.evaluate(() => window.shift)).toBeLessThan(0.01);
});

for (const [path, request, ready] of [
  ['/dashboard', '**/api/readings?**', (page) => page.getByRole('application')],
  ['/readings', '**/api/readings?**', (page) => page.getByRole('region', { name: 'Calendar' })],
  ['/reports/monthly', '**/api/reports/**', (page) => page.getByRole('application').first()],
]) {
  test(`${path} shows the shape of what is coming while it loads`, async ({ page }) => {
    await logInByApi(page, DEMO);
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(request, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(path);
    // The grey boxes are hidden from screen readers, which hear one text instead.
    const shape = page.locator('main [aria-hidden="true"].animate-late');

    await expect(shape.first()).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Loading…' })).toHaveCount(1);
    await expectNoViolations(page, path);
    release();

    await expect(ready(page)).toBeVisible();
    await expect(shape).toHaveCount(0);
    await expect(page.getByText('Loading…')).toHaveCount(0);
  });
}

// On the narrowest phone a line under a title or a slot's name can need two lines, so their room is
// kept. The second address is a day without readings.
for (const path of ['/readings', '/reports/daily', '/readings?date=2020-01-01']) {
  test(`nothing on ${path} jumps on the narrowest phone when the answers arrive`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await logInByApi(page, DEMO);
    await page.addInitScript(() => {
      window.shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.shift += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(/\/api\/(readings|reports)/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(path);
    await expect(page.getByText('Loading…')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    release();
    await expect(page.getByText('Loading…')).toHaveCount(0);
    await expect(page.getByText(/recorded$|^Selected date:/).first()).toBeVisible();
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    );

    expect(await page.evaluate(() => window.shift)).toBeLessThan(0.01);
  });
}

// Below this width the words stand over the water, and the moon on it would hide them.
test('the sun and moon have no reflection on a narrower Dashboard', async ({ page, user }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('/dashboard');
  await expect(greeting(page, user.name)).toBeVisible();

  for (const glints of await page.locator('.sky-hero .sky-glints').all()) {
    await expect(glints).toBeHidden();
  }
});
