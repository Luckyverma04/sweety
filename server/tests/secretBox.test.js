import { expect, test } from 'vitest';
import { seal, unseal } from '../src/utils/secretBox.js';

test('gives back what was sealed, and never writes it in the sealed text', () => {
  const sealed = seal(Buffer.from('a secret key'));

  expect(unseal(sealed).toString()).toBe('a secret key');
  expect(Buffer.from(sealed, 'base64').toString()).not.toContain('secret');
  expect(seal(Buffer.from('a secret key'))).not.toBe(sealed);
});

test('refuses a sealed text that was changed or cut short', () => {
  const bytes = Buffer.from(seal(Buffer.from('a secret key')), 'base64');
  const changed = Buffer.from(bytes);
  changed[changed.length - 1] ^= 1;

  expect(() => unseal(changed.toString('base64'))).toThrow();
  expect(() => unseal(bytes.subarray(0, 20).toString('base64'))).toThrow();
});
