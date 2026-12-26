import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { addApiToPolicy, readApiOrigin, toMetaPolicy } from './apiOrigin.js';
import preloadFirstPictures from './preloadPlugin.js';

// The policy of the hosted page. `vite preview` sends it too, so the browser tests run with it.
function readPolicy() {
  const headers = readFileSync(new URL('../customHttp.yml', import.meta.url), 'utf8');
  return headers.match(/key: Content-Security-Policy\s+value: "(.+)"/)[1];
}

// A static host may send no headers, so a build for an API on another address carries the policy in
// the page too. Not in development, where Vite needs inline scripts.
function addPolicyToPage(policy) {
  return {
    name: 'policy-in-the-page',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: toMetaPolicy(policy) },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig(({ mode }) => {
  // From the environment or a .env file in this folder.
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  const apiOrigin = readApiOrigin(env.VITE_API_URL);
  const policy = addApiToPolicy(readPolicy(), apiOrigin);

  return {
    // The app gets the checked origin and not the text as typed. Unit tests set their own.
    ...(mode !== 'test' && {
      define: { 'import.meta.env.VITE_API_URL': JSON.stringify(apiOrigin) },
    }),
    plugins: [react(), tailwindcss(), preloadFirstPictures(), apiOrigin && addPolicyToPage(policy)],
    // Every picture and font is a file of its own: the policy of the hosted page refuses data: ones.
    build: { assetsInlineLimit: 0 },
    // For `npm test`. jsdom is a browser page without a screen. The tests choose the address of the
    // API themselves, whatever a .env file says.
    test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'], env: { VITE_API_URL: '' } },
    preview: { headers: { 'Content-Security-Policy': policy } },
    server: {
      // The browser sees one address for the client and the API, so CORS is not needed.
      proxy: {
        // changeOrigin would hide the address in the browser from the server, which compares it with
        // the address of the page that sent the request.
        // API_URL is for the browser tests, and for a computer where port 4000 is in use.
        '/api': { target: process.env.API_URL || 'http://localhost:4000', changeOrigin: false },
      },
    },
  };
});
