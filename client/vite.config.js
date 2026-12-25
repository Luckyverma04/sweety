import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The policy of the hosted page. `vite preview` sends it too, so the browser tests run with it.
function readPolicy() {
  const headers = readFileSync(new URL('../customHttp.yml', import.meta.url), 'utf8');
  return headers.match(/key: Content-Security-Policy\s+value: "(.+)"/)[1];
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Every picture and font is a file of its own: the policy of the hosted page refuses data: ones.
  build: { assetsInlineLimit: 0 },
  // For `npm test`. jsdom is a browser page without a screen.
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'] },
  preview: { headers: { 'Content-Security-Policy': readPolicy() } },
  server: {
    // The browser sees one address for the client and the API, so CORS is not needed.
    proxy: {
      // changeOrigin would hide the address in the browser from the server, which compares it with
      // the address of the page that sent the request.
      // API_URL is for the browser tests, and for a computer where port 4000 is in use.
      '/api': { target: process.env.API_URL || 'http://localhost:4000', changeOrigin: false },
    },
  },
});
