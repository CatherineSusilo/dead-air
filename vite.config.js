import { defineConfig } from 'vite';
import { readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./public', import.meta.url));

// the list of shipped assets, so the game only asks for files that exist
function publicFiles(dir = root) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return publicFiles(path);
    return e.name.startsWith('.') ? [] : [relative(root, path).split('\\').join('/')];
  });
}

export default defineConfig({
  base: './',
  // Three from its source modules, so classes only the model loader needs stay in
  // the lazy chunk and the first download stays under 700 kB
  resolve: { alias: [{ find: /^three$/, replacement: 'three/src/Three.js' }] },
  define: { __PUBLIC_FILES__: JSON.stringify(publicFiles()) },
  server: { port: 5173, open: false },
  build: { target: 'es2022' },
});
