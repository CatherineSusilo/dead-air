import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { migrate, defaultSave, recordRun, createStore, SAVE_KEY, SAVE_VERSION } from '../src/game/save.js';
import { LINES, DOOR_LINES, CALLER, UNLOCK_LINES, STAGE_LINES } from '../src/game/script.js';
import { BEARING_WORDS } from '../src/data/captions.js';

test('missing or broken saves become defaults', () => {
  assert.deepEqual(migrate(null), defaultSave());
  assert.deepEqual(migrate('junk'), defaultSave());
  const store = createStore({ getItem: () => '{not json', setItem: () => {} });
  assert.equal(store.data.version, SAVE_VERSION);
});

test('an old save is carried forward and bad fields are ignored', () => {
  const a = migrate({ version: 1, best: 4200, volume: 0.4 });
  assert.equal(a.version, SAVE_VERSION);
  assert.equal(a.bests.short.score, 4200);
  assert.equal(a.settings.master, 0.4);
  const b = migrate({ version: 2, settings: { music: 'loud', mono: true, extra: 1 } });
  assert.equal(b.settings.music, 0.9);
  assert.equal(b.settings.mono, true);
  assert.equal('extra' in b.settings, false);
});

test('endless and custom unlock after a win or three shifts', () => {
  const s = defaultSave();
  recordRun(s, { mode: 'short', score: 10, rank: 'F', seed: 'a', won: false });
  assert.equal(s.unlocks.endless, false);
  recordRun(s, { mode: 'short', score: 5, rank: 'F', seed: 'b', won: false });
  recordRun(s, { mode: 'short', score: 1, rank: 'F', seed: 'c', won: false });
  assert.equal(s.unlocks.custom, true);
  assert.equal(s.bests.short.seed, 'a');
  const w = defaultSave();
  assert.equal(recordRun(w, { mode: 'full', score: 9000, rank: 'B', seed: 'z', won: true }), true);
  assert.equal(w.unlocks.endless, true);
});

test('the save round-trips through storage', () => {
  const bag = {};
  const storage = { getItem: (k) => bag[k] ?? null, setItem: (k, v) => { bag[k] = v; } };
  const one = createStore(storage);
  one.data.settings.compass = true;
  one.write();
  assert.ok(bag[SAVE_KEY]);
  assert.equal(createStore(storage).data.settings.compass, true);
});

test('every referenced line exists', () => {
  for (const id of [...DOOR_LINES, ...Object.values(CALLER).flat(), ...Object.values(UNLOCK_LINES), ...Object.values(STAGE_LINES)]) {
    assert.ok(LINES[id]?.text, id);
  }
});

test('bearings read as directions', () => {
  assert.equal(BEARING_WORDS(-55), 'front-left');
  assert.equal(BEARING_WORDS(62), 'front-right');
  assert.equal(BEARING_WORDS(178), 'behind you');
  assert.equal(BEARING_WORDS(-8), 'ahead');
});

test('every recorded voice file has a line with the words it says', () => {
  const files = readdirSync(new URL('../public/voice/', import.meta.url)).filter((f) => f.endsWith('.mp3'));
  assert.ok(files.length >= 18);
  const gen = readFileSync(new URL('../scripts/gen-voice.mjs', import.meta.url), 'utf8');
  const plain = (s) => s.toLowerCase().replace(/\[[^\]]*\]|[^a-z]/g, '');
  const spoken = new Map([...gen.matchAll(/id: '([a-z0-9_]+)'[\s\S]*?\bt: (?:'((?:[^'\\]|\\.)*)'|"([^"]*)")/g)]
    .map((m) => [m[1], m[2] ?? m[3]]));
  for (const f of files) {
    const id = f.slice(0, -4);
    assert.ok(LINES[id], `public/voice/${f} has no line in LINES`);
    assert.equal(plain(LINES[id].text), plain(spoken.get(id)), `subtitle for ${id} differs from the recording script`);
  }
});
