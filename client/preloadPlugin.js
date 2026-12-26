// Asks for the first pictures of the page as early as its HTML, not only when the app has run.
// Only in a build: the names of the files are known then.

function findFile(bundle, source) {
  const file = Object.values(bundle).find((one) => one.originalFileNames?.includes(source));
  if (!file) throw new Error(`Not in the build: ${source}`);
  return `/${file.fileName}`;
}

const FONT =
  'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2';

export default function preload() {
  return {
    name: 'preload-first-pictures',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html, { bundle }) => [
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'font',
            type: 'font/woff2',
            href: findFile(bundle, FONT),
            crossorigin: true,
          },
          injectTo: 'head-prepend',
        },
        // Which picture is the first one differs by page, theme and screen, and only theme.js knows
        // the chosen theme this early. It reads the addresses here and asks for the one needed.
        {
          tag: 'meta',
          attrs: Object.fromEntries([
            ['name', 'first-pictures'],
            ...['day', 'night', 'day-phone', 'night-phone'].map((name) => [
              `data-${name}`,
              findFile(bundle, `src/art/hero-${name}.webp`),
            ]),
            ['data-readings', findFile(bundle, 'src/art/readings.webp')],
          ]),
          injectTo: 'head-prepend',
        },
      ],
    },
  };
}
