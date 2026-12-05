# DEAD AIR: PLAYBACK

*SAVE HIM.*

A browser game about one night: the last one your father sleeps at home. You
have one recorder, one blank tape and seven hours. First person, one living
room, 8 PM to 3 AM, three endings. Low-poly, PS1-era, built with Three.js and
the Web Audio API.

> **Work in progress.** Voices, sound effects and lullaby mixes are made with
> ElevenLabs; the twelve hero objects, the figure at the door and the pictures
> in the room are made with Meshy. The furniture is still simple shapes, and the
> lullaby melody and memory-shelf text are drafts.

Content note: dementia, a parent's illness, grief and family conflict.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # the ending rules
npm run build        # static site in dist/, runs from any folder
```

## Playing

Headphones recommended. Click things in the room, or the matching buttons on
the right. Drag or use the arrow keys to look. Number keys pick choices; at the
piano, `A S D F G H J K L` are the keys. Settings: gentle mode, reduce motion,
large captions. Every sound has a written line on screen.

Reaching 1 AM saves a checkpoint, so "Return to the fork" on the title screen
replays the endings without replaying the evening.

## Layout

| path | what is there |
|---|---|
| `src/game/state.js` | save state, Wear, Agitation and the ending rules (pure, tested) |
| `src/game/night.js` | 8:04 PM to 12:58 AM: tasks one to five and the four memories |
| `src/game/free.js` | the fork: the deck, the door, the phone |
| `src/game/endings.js` | the three endings and the near-miss scene |
| `src/game/panels.js` | needle tuning, Answer Keys, door taps, Splice Bench, pills, checklist |
| `src/story/` | dialogue, sound cues, lullaby notes, memory shelf |
| `src/scene/`, `src/postfx/` | the room, hero objects, memory eras, the PS1 pass |
| `src/audio/` | synthesized stand-ins and the file manifest |
| `scripts/` | cue sheet, and the steps that make Meshy output small enough to ship |

## Look

PSX grunge: hard colour banding, crushed blacks, rust shadows, olive middles,
hot cream lamps and stained walls, after reference screenshots (one of them
*Mouthwashing*). They are references for feel only; none of their art is in this
repository. The picture pass is `src/postfx/horror.js` (400 lines high), the
stains are `grime()` in `src/scene/kit.js`. The age-eight and age-fourteen memories stay bright.
The furniture
is still much simpler than in the references.

## Audio (ElevenLabs, by a teammate)

In the repository: 43 voice files, 37 sound effects and 7 music files, listed in
`public/audio/manifest.json` with prompts in `docs/audio-log.json`. Anything not
listed keeps its synthesized stand-in. The cue sheet is
`docs/audio-cue-sheet.md`.

**Rules**

- Shipping audio comes from a **paid plan** (the free tier requires attribution
  and its music counts as non-commercial). Confirm this and save the terms page.
- **Voice Design only.** Nobody is cloned and nobody's microphone audio is sent
  to ElevenLabs.
- Dad never gets garbled words, slurred comedy or aggression.
- Nothing is generated while the game runs. API keys go in `.env.local` only.

**Hooking files up.** A bare id in the manifest means `.mp3`; otherwise give the
file name. Opus support depends on the browser, so check Safari.

## Meshy status

The planned run is done: 810 of the 900 approved credits. Every task, with its
prompt and id, is in `docs/assets.json`; screenshots are in `docs/proof/`.

- Twelve hero objects, each at six detail levels (about 4,000 down to 100
  triangles) that step down as Wear rises.
- Age 8, 11 and 14 textures for the eight objects seen in memories.
- The figure at the door: a rigged model with four motions, baked into a 27 KB
  sprite sheet so no rig ships.
- Seven pictures: family photograph, two wallpapers, a child's drawing, two
  posters and a record sleeve.

Known flaws:

- The game draws its own clock dial over the model's painted hands, and seven
  pill lids over a tray that came out with six compartments.
- The tape recorder's reels and red light are drawn by the game on the model.
- The record player model has its own fixed arm, so the game's moving arm is
  hidden while the model is loaded; only the disc turns.
- The old man appears only as the shape behind the glass. When the story opens
  his door the doorway is empty: the `father` slot in `src/scene/people.js` has
  no model yet.
- Some memory textures also changed an object's base colour (the mug, the clock
  and the record player most), because the prompts did not name it.
- The rug's pattern warps at its lowest detail levels.
- The checklist and pill labels are still drawn by the game, which keeps their
  wording exact.
- The browser loads every detail level at start (the built site is about 13 MB with audio),
  and load time on a real connection is untested.

## Adding real assets

Nothing is generated while the game runs; assets are committed files.

- Audio: see the Audio section above (`npm run cue-sheet` rewrites the sheet).
- Models and pictures: `docs/meshy-plan.md`, then `public/models/manifest.json`.
- Raw Meshy sources: `meshy_output/` (git-ignored, added by hand): the
  full-detail models `*_4000.glb`, the rigged old man and his motions in `sil/`
  and the source pictures in `img/`.
- API keys go in `.env.local`, never in `src/` or `public/`.

## Testing a late night

In the browser console, `__da.fork({ answers: 4, aids: true })` jumps to 1 AM
with that night behind you. Add `?fast` to the URL to shorten the waits.
