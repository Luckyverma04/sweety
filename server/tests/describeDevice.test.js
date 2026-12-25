import { expect, test } from 'vitest';
import { describeDevice } from '../src/utils/describeDevice.js';

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

test.each([
  ['chrome', 'windows', 'computer', `(Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/130.0 Safari/537.36`],
  ['edge', 'windows', 'computer', `(Windows NT 10.0) ${WEBKIT} Chrome/130.0 Safari/537.36 Edg/130.0`],
  ['firefox', 'linux', 'computer', '(X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0'],
  ['safari', 'macos', 'computer', `(Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/18.0 Safari/605.1`],
  ['safari', 'ios', 'phone', `(iPhone; CPU iPhone OS 18_0 like Mac OS X) ${WEBKIT} Version/18.0 Mobile/15E148 Safari/604.1`],
  ['chrome', 'ios', 'tablet', `(iPad; CPU OS 18_0 like Mac OS X) ${WEBKIT} CriOS/130.0 Mobile/15E148 Safari/604.1`],
  ['chrome', 'android', 'phone', `(Linux; Android 14; Pixel 8) ${WEBKIT} Chrome/130.0 Mobile Safari/537.36`],
  ['samsung', 'android', 'tablet', `(Linux; Android 14; SM-X700) ${WEBKIT} SamsungBrowser/27.0 Chrome/125.0 Safari/537.36`],
  ['other', 'other', 'computer', 'curl/8.5.0'],
])('names %s on %s, a %s', (browser, system, device, userAgent) => {
  expect(describeDevice(`Mozilla/5.0 ${userAgent}`)).toEqual({ browser, system, device });
});

test('knows nothing about a request without the header', () => {
  expect(describeDevice(undefined)).toEqual({ browser: 'other', system: 'other', device: 'computer' });
});
