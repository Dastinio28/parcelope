import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/',
  build: {
    target: 'es2020',
    assetsInlineLimit: 0, // aucun data: inline dans le CSS/JS (CSP)
    modulePreload: { polyfill: false }, // le polyfill injecte un script en ligne
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        legal: resolve(import.meta.dirname, 'mentions-legales.html'),
      },
    },
  },
  server: { port: 5310, strictPort: true },
  preview: { port: 5311, strictPort: true },
});
