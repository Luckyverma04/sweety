// @vitest-environment node
import { build } from 'vite';
import { expect, test } from 'vitest';

// Builds the app as for hosting, in memory, and looks at what a visitor's browser would load.
test('no file of the console is in what every visitor loads', async () => {
  const { output } = await build({ logLevel: 'silent', build: { write: false } });
  const chunks = output.filter((file) => file.type === 'chunk');
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const loaded = new Set();
  const load = (chunk) => {
    if (loaded.has(chunk)) return;
    loaded.add(chunk);
    chunk.imports.forEach((name) => load(byName.get(name)));
  };
  load(chunks.find((chunk) => chunk.isEntry));

  const isOwnerFile = (id) => id.includes('/src/owner/');
  const atStart = [...loaded].flatMap((chunk) => Object.keys(chunk.modules));
  expect(atStart.filter(isOwnerFile)).toEqual([]);
  expect([...loaded].map((chunk) => chunk.code).join('')).not.toContain('Confirm that it is you');
  // The console is there, in files of its own.
  const rest = chunks.filter((chunk) => !loaded.has(chunk));
  expect(rest.flatMap((chunk) => Object.keys(chunk.modules)).some(isOwnerFile)).toBe(true);
}, 30_000);
