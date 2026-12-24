import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // The browser sees one address for the client and the API, so CORS is not needed.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
