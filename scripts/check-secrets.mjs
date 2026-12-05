// Fails the build if anything in dist/ looks like it carries an API key.
//   node scripts/check-secrets.mjs [dir]

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = process.argv[2] || join(root, 'dist');
const TEXT = new Set(['.js', '.mjs', '.css', '.html', '.json', '.map', '.txt', '.md', '.svg']);

// anywhere, binaries included: a whole key, which random bytes will not spell
const ANYWHERE = [
  ['ElevenLabs-style key', /sk_[A-Za-z0-9]{16,}/],
  ['Meshy-style key', /msy_[A-Za-z0-9]{12,}/],
];
// in text files even the bare prefix is not allowed
const IN_TEXT = [
  ['"sk_" prefix', /(?<![A-Za-z])sk_/],
  ['"msy_" prefix', /(?<![A-Za-z])msy_/],
  ['"API_KEY"', /API_KEY/],
];

function secretValues() {
  const file = join(root, '.env.local');
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : [];
  const fromFile = lines
    .map((l) => /^\s*(?:export\s+)?[A-Z0-9_]*(?:KEY|SECRET|TOKEN)[A-Z0-9_]*\s*=\s*(.*?)\s*$/.exec(l)?.[1])
    .map((v) => v?.replace(/^(['"])(.*)\1$/, '$2'));
  const fromEnv = [process.env.ELEVENLABS_API_KEY, process.env.MESHY_API_KEY];
  return [...new Set([...fromFile, ...fromEnv])].filter((v) => v && v.length >= 8);
}

function* walk(d) {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

if (!existsSync(dir)) {
  console.error(`check-secrets: ${dir} does not exist; build first`);
  process.exit(1);
}

const values = secretValues();
const found = [];
let files = 0;
for (const file of walk(dir)) {
  files++;
  const body = readFileSync(file).toString('latin1');
  const rules = TEXT.has(extname(file)) ? [...ANYWHERE, ...IN_TEXT] : ANYWHERE;
  // the match itself is never printed
  for (const [label, re] of rules) if (re.test(body)) found.push(`${relative(root, file)}: ${label}`);
  values.forEach((v, i) => { if (body.includes(v)) found.push(`${relative(root, file)}: literal value of local key #${i + 1}`); });
}

if (found.length) {
  console.error(`check-secrets FAILED\n  ${found.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-secrets: ${files} files clean${values.length ? `, ${values.length} local key values checked` : ' (no .env.local here)'}`);
