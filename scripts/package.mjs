// Zips the built game for the submission's download link.
//   npm run package   → dead-air-last-set.zip
// The zip holds the web build; it needs to be served (npx vite preview, or any
// static server), because browsers will not load modules from a file:// page.

import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}dist`;
const zip = `${root}dead-air-last-set.zip`;

if (!existsSync(`${dist}/index.html`)) throw new Error('build first');
writeFileSync(`${dist}/HOW-TO-RUN.txt`, `DEAD AIR: THE LAST SET

This folder is a web build. Browsers will not run it straight from disk.
Serve it with any static web server, for example:

    npx serve .
    python3 -m http.server 8000

then open the address it prints. Headphones recommended.
`);
rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-q', '-X', zip, '.'], { cwd: dist, stdio: 'inherit' });
console.log(`${zip} (${(statSync(zip).size / 1e6).toFixed(2)} MB)`);
