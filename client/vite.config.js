import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // For `npm test`. jsdom is a browser page without a screen.
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'] },
  server: {
    // The browser sees one address for the client and the API, so CORS is not needed.
    proxy: {
      // changeOrigin would hide the address in the browser from the server, which compares it with
      // the address of the page that sent the request.
      '/api': { target: 'http://localhost:4000', changeOrigin: false },
    },
  },
});
