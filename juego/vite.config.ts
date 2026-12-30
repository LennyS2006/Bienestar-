import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    // WebView de Android 8 en adelante
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
  },
  server: { host: true },
});
