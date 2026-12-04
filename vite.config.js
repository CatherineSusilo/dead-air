import { defineConfig } from 'vite';

export default defineConfig({
  base: './',   // so the build runs from any folder (itch.io and the like)
  server: { port: 5173, open: false },
  build: { target: 'es2020' },
});
