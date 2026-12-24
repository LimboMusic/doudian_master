import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  appType: 'spa',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4180',
        changeOrigin: true,
      },
      '/assets': {
        target: 'http://127.0.0.1:4180',
        changeOrigin: true,
      },
      '/reports-raw': {
        target: 'http://127.0.0.1:4180',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
