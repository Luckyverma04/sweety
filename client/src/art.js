// The pictures in src/art, by name. A rendered picture (.avif or .webp) wins over the drawing
// (.svg), and a second file that ends in -night or -phone is used at night or on a phone.
const FILES = import.meta.glob('./art/*.{avif,webp,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function findArt(name) {
  for (const type of ['avif', 'webp', 'svg']) {
    const url = FILES[`./art/${name}.${type}`];
    if (url) return url;
  }
  return null;
}
