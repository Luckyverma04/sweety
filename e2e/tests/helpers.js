import { randomUUID } from 'node:crypto';
import { expect, test as base } from '@playwright/test';

export { expect };

export const DEMO = { name: 'Demo User', email: 'demo@example.com', password: 'demo-password' };

export function newAccount(name = 'Test User') {
  return { name, email: `${randomUUID()}@example.com`, password: 'test-password' };
}

// Calls the API with the cookie of the page, to prepare a test or to look at what was saved.
export async function api(page, method, path, data) {
  const response = await page.request.fetch(path, { method, data });
  const body = response.status() === 204 ? null : await response.json();
  return { status: response.status(), body };
}

export async function logInByApi(page, { email, password }) {
  expect((await api(page, 'POST', '/api/auth/login', { email, password })).status).toBe(200);
}

// A new account, registered and logged in, so no test sees the data of another one.
export async function createUser(page, name) {
  const account = newAccount(name);
  expect((await api(page, 'POST', '/api/auth/register', account)).status).toBe(201);
  await logInByApi(page, account);
  const { body } = await api(page, 'GET', '/api/auth/me');
  return { ...account, id: body.user.id, today: body.today };
}

export async function addReading(page, date, slot, value) {
  const { status, body } = await api(page, 'POST', '/api/readings', { date, slot, value });
  expect(status).toBe(201);
  return body.reading;
}

export async function listReadings(page) {
  return (await api(page, 'GET', '/api/readings')).body.readings;
}

export function daysBefore(date, count) {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() - count);
  return day.toISOString().slice(0, 10);
}

export async function fillLogin(page, { email, password }) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

export async function logOut(page) {
  await page.getByRole('button', { name: /Account of/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
}

export function heading(page, name) {
  return page.getByRole('heading', { name, exact: true });
}

// The title of the Dashboard greets by the hour of the server, so any of the 3 greetings is right.
export function greeting(page, name) {
  const literal = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.getByRole('heading', {
    name: new RegExp(`^Good (morning|afternoon|evening), ${literal}$`),
  });
}

export const valueField = (page) => page.getByLabel('Glucose value (40 to 600)');
export const saveButton = (page) => page.getByRole('button', { name: 'Save reading' });

// `user` is a new account that is already logged in on `page`.
export const test = base.extend({
  user: async ({ page }, use) => {
    await use(await createUser(page));
  },
});

// Windows of common laptops and phones. The pages before the login fit each of them.
export const SCREEN_SIZES = [
  [1920, 950],
  [1536, 730],
  [1440, 780],
  [1366, 640],
  [1280, 600],
  [390, 844],
  [390, 664],
  [360, 640],
];

// Looks at the open page in a window of each size: nothing is below its bottom edge.
export async function expectNoScrollingDown(page) {
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of SCREEN_SIZES) {
    await page.setViewportSize({ width, height });
    const extra = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await expect.poll(extra, `${page.url()} at ${width}x${height}`).toBeLessThanOrEqual(0);
  }
}
