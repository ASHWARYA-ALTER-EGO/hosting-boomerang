import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const api = process.env.API_PROXY ?? 'http://127.0.0.1:4555';

// In development the page calls its own origin and Vite forwards API calls to the server.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: Object.fromEntries(['/api', '/in', '/catch', '/health'].map((path) => [path, api])),
  },
});
