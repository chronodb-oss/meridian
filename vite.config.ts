import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/ui/',
  plugins: [react(), tailwindcss()],
  server: {
    // `npm start` serves the API; see README.md.
    proxy: { '/ui/api': { target: 'http://127.0.0.1:3000', changeOrigin: true } },
  },
});
