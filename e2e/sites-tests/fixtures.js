import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test as base } from '@playwright/test';
import { API_HOST, ELSEWHERE, FRAME_HOST, WEB_HOST, WEB_URL } from './addresses.js';

export { expect };

// The setting "Block third-party cookies" of Chromium, written into a new profile.
const BLOCK_THIRD_PARTY = 1;

// openBrowser() gives the page of a new person: a profile of its own, with the setting of the project.
// Every page reports what its Content-Security-Policy blocked, and every test expects nothing.
export const test = base.extend({
  blockThirdPartyCookies: [false, { option: true }],

  openBrowser: async ({ blockThirdPartyCookies }, use) => {
    const opened = [];
    const violations = [];
    await use(async (options) => {
      const profile = mkdtempSync(join(tmpdir(), 'sweety-profile-'));
      mkdirSync(join(profile, 'Default'));
      const cookieMode = blockThirdPartyCookies ? BLOCK_THIRD_PARTY : 0;
      writeFileSync(
        join(profile, 'Default', 'Preferences'),
        JSON.stringify({ profile: { cookie_controls_mode: cookieMode } })
      );
      const context = await chromium.launchPersistentContext(profile, {
        // The whole Chromium: the small headless one does not read the setting.
        channel: 'chromium',
        args: [
          '--host-resolver-rules=' +
            [WEB_HOST, API_HOST, FRAME_HOST].map((host) => `MAP ${host} 127.0.0.1`).join(', '),
        ],
        // Without a proxy of the computer: all these names are this computer.
        env: Object.fromEntries(
          Object.entries(process.env).filter(([name]) => !/_proxy$/i.test(name))
        ),
        baseURL: WEB_URL,
        ignoreHTTPSErrors: true,
        reducedMotion: 'reduce',
        ...options,
      });
      opened.push({ context, profile });
      const page = context.pages()[0] ?? (await context.newPage());
      page.on('console', (message) => {
        const text = message.text();
        // One test asks for this address on purpose, to see that it is blocked.
        if (text.includes('Content Security Policy') && !text.includes(ELSEWHERE)) {
          violations.push(text);
        }
      });
      page.on('pageerror', (error) => {
        // In a frame of another site, a browser that blocks third-party cookies keeps localStorage
        // from the app too. The frame test does this, and nobody uses the app in such a frame.
        if (!error.message.includes("read the 'localStorage' property")) {
          violations.push(error.message);
        }
      });
      return page;
    });
    for (const { context, profile } of opened) {
      await context.close();
      rmSync(profile, { recursive: true, force: true });
    }
    expect(violations, 'blocked by the Content-Security-Policy, or thrown').toEqual([]);
  },
});
