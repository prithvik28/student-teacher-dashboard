import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // During development, send /api requests to the Express server.
    // This keeps the browser talking to ONE address (localhost:5173), which also keeps cookies simple later.
    proxy: { '/api': 'http://localhost:5000' },
  },
  build: {
    rollupOptions: {
      output: {
        // React + the router change rarely, so they get their own long-lived file that browsers keep cached
        // between releases. Chart code (Recharts) is left to Vite, which loads it only on pages that draw charts.
        manualChunks(id) {
          if (/node_modules[\/](react|react-dom|react-router|scheduler)[\/]/.test(id)) return 'react';
          return undefined;
        },
      },
    },
  },
  test: { environment: 'jsdom', setupFiles: './src/setupTests.js' },
});
