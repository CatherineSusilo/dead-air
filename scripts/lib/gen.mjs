// Shared plumbing for the asset generators.
//
//   --dry-run          say what would be made (and what it asks for); spend nothing
//   --only=a,b         just these ids
// Files that already exist are skipped: delete one to make it again.
// Keys come from .env.local and are only ever read here, in Node.

import { appendFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const LOG = join(ROOT, 'docs/ai-usage-log.md');

export function options(argv = process.argv.slice(2)) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z0-9-]+)(?:=(.*))?$/.exec(argv[i]);
    if (!m) continue;
    flags[m[1]] = m[2] ?? (m[1] === 'only' ? argv[++i] : true);
  }
  const only = typeof flags.only === 'string' ? new Set(flags.only.split(',').map((s) => s.trim()).filter(Boolean)) : null;
  return { flags, only, dryRun: !!flags['dry-run'] };
}

// the jobs still to do, after --only and what is already on disk
export function pending(jobs, { only }) {
  if (only) {
    const unknown = [...only].filter((id) => !jobs.some((j) => j.id === id));
    if (unknown.length) {
      console.error(`unknown id: ${unknown.join(', ')}\nknown: ${jobs.map((j) => j.id).join(', ')}`);
      process.exit(1);
    }
  }
  const todo = [];
  for (const j of jobs) {
    if (only && !only.has(j.id)) continue;
    if (existsSync(join(ROOT, j.file))) console.log(`skip   ${j.id} (${j.file} exists)`);
    else todo.push(j);
  }
  return todo;
}

export function requireKey(name) {
  if (process.env[name]) return process.env[name];
  console.log(`\n${name} is not set. Put it in .env.local (ignored by git) and run again.\nNothing was generated.`);
  process.exit(0);
}

export async function save(file, data) {
  const path = join(ROOT, file);
  mkdirSync(dirname(path), { recursive: true });
  if (Buffer.isBuffer(data) || typeof data === 'string') writeFileSync(path, data);
  else {
    // write beside the target first, so a dropped download is not mistaken for a finished file
    const { renameSync } = await import('node:fs');
    await pipeline(Readable.fromWeb(data), createWriteStream(`${path}.part`));
    renameSync(`${path}.part`, path);
  }
  return statSync(path).size;
}

const cell = (v) => String(v ?? '—').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

export function logUsage({ tool, model, prompt, taskId, file, usedIn }) {
  if (!existsSync(LOG)) throw new Error(`${relative(ROOT, LOG)} is missing`);
  const date = new Date().toISOString().slice(0, 10);
  const text = readFileSync(LOG, 'utf8');
  appendFileSync(LOG, `${text.endsWith('\n') ? '' : '\n'}| ${[date, tool, model, prompt, taskId, file, usedIn].map(cell).join(' | ')} |\n`);
}
