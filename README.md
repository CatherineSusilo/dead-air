# DEAD AIR: PLAYBACK

*SAVE HIM.*

A browser game about one night: the last one your father sleeps at home. You
have one recorder, one blank tape and seven hours. First person, one living
room, 8 PM to 3 AM, seven endings. Low-poly, PS1-era, built with Three.js and
the Web Audio API.

> **Audio is still placeholder.** Every sound is synthesized in the browser
> (voices are wordless murmurs with captions). The twelve hero objects, the
> figure at the door and the pictures in the room are made with Meshy; the
> furniture is still simple shapes. The lullaby melody and the memory-shelf text
> are drafts for the team to replace.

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
| `src/game/endings.js` | the seven endings and the near-miss scene |
| `src/game/panels.js` | needle tuning, Answer Keys, door taps, Splice Bench, pills, checklist |
| `src/story/` | dialogue, sound cues, lullaby notes, memory shelf |
| `src/scene/`, `src/postfx/` | the room, hero objects, memory eras, the PS1 pass |
| `src/audio/` | synthesized stand-ins and the file manifest |
| `scripts/` | cue sheet, and the steps that make Meshy output small enough to ship |

## Look

The reference is the PSX-horror look of *Mouthwashing*: chunky low-poly forms
with saturated, painted textures and photographic grain, strong coloured light,
and captions as a coloured italic name over a large line. It is a reference for
feel only; none of that game's art is in this repository.

The captions, object textures and wall pictures follow it. The furniture and
the lighting are still darker and flatter than the reference.

## ElevenLabs: the audio task (owned by a teammate)

No audio has been generated yet. The full list of voices, lines, sound effects
and prompts is in `docs/audio-cue-sheet.md`.

**Rules**

- Generate shipping audio on a **paid plan**: the free tier requires attribution
  and its music counts as non-commercial. Save the terms page the same day.
- **Voice Design only.** Nobody is cloned and nobody's microphone audio is sent
  to ElevenLabs. Keep all voices in one accent family.
- The cast is 9 designed voices. The free tier has fewer saved-voice slots.
- If Voice Design refuses a child, use a youthful adult voice with short lines,
  or have a teammate read them.
- Dad never gets garbled words, slurred comedy or aggression; use `[pause]`.
- Nothing is generated while the game runs. API keys go in `.env.local` only.

**What to make**

| what | amount | goes in |
|---|---|---|
| spoken lines (Eleven v4; Text to Dialogue for the two-person tapes) | 42 lines, about 2,300 characters | `public/audio/voice/<id>.mp3` |
| `name_syllable`: one vowel cut from the earliest take | 1 | `public/audio/voice/` |
| sound effects | 37, about 112 s | `public/audio/sfx/<id>.mp3` |
| lullaby arrangement (Eleven Music, stems), one mix per wear stage | 6 | `public/audio/music/lullaby_stage1` to `6` |

Record voices dry: the game adds the phone, monitor and through-the-wall
filtering. Do not generate the 17 kHz whine; it is code. Write the real 25-note
melody into `src/story/lullaby.js` before making music.

**Hooking files up.** List what you added in `public/audio/manifest.json`. A bare
id means `.mp3`; otherwise give the file name. Anything not listed keeps its
synthesized stand-in.

```json
{ "voice": ["isthatyou", "mine"], "sfx": ["needle"], "music": ["lullaby_stage1.opus"] }
```

Also keep a record of prompt, voice and date for each file (for example
`docs/audio-assets.json`) for the tool-award proof. Opus support depends on the
browser, so check Safari.

**No file slot yet:** the single hummed phrases, piano notes and music-box teeth
are played from the note list in `src/audio/song.js`. If the team picks recorded
humming, that needs a small code change. Captions do not use alignment files.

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
- The tape recorder's cassette window has no reels.
- Some memory textures also changed an object's base colour (the mug, the clock
  and the record player most), because the prompts did not name it.
- The rug's pattern warps at its lowest detail levels.
- The checklist and pill labels are still drawn by the game, which keeps their
  wording exact.
- The browser loads every detail level at start (the built site is about 4.8 MB),
  and load time on a real connection is untested.

## Adding real assets

Nothing is generated while the game runs; assets are committed files.

- Audio: see the ElevenLabs section above (`npm run cue-sheet` rewrites the sheet).
- Models and pictures: `docs/meshy-plan.md`, then `public/models/manifest.json`.
- API keys go in `.env.local`, never in `src/` or `public/`.

## Testing a late night

In the browser console, `__da.fork({ answers: 4, aids: true })` jumps to 1 AM
with that night behind you. Add `?fast` to the URL to shorten the waits.
