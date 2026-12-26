import { defineConfig } from 'vite';

export default defineConfig({
  base: './',   // so the build runs from any folder (itch.io and the like)
  // NO_HMR=1 for playtests: a dropped connection makes the dev client reload the page
  server: { port: 5173, open: false, hmr: process.env.NO_HMR ? false : undefined },
  build: { target: 'es2020' },
});
