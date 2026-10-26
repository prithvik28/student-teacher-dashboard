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
  test: { environment: 'jsdom', setupFiles: './src/setupTests.js' },
});
