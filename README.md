# DEAD AIR: PLAYBACK

*SAVE HIM.*

A browser game about one night: the last one your father sleeps at home. You
have one recorder, one blank tape and seven hours. First person, one living
room, 8 PM to 3 AM, seven endings. Low-poly, PS1-era, built with Three.js and
the Web Audio API.

> **Placeholder build.** Every sound is synthesized in the browser (voices are
> wordless murmurs with captions) and every object is a stand-in shape. The
> lullaby melody and the memory-shelf text are drafts for the team to replace.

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

## Adding real assets

Nothing is generated while the game runs; assets are committed files.

- Audio: `docs/audio-cue-sheet.md` (`npm run cue-sheet`), then list each id in `public/audio/manifest.json`.
- Models: `docs/meshy-plan.md`, then `public/models/manifest.json`.
- API keys go in `.env.local`, never in `src/` or `public/`.
- ElevenLabs shipping audio is to be generated on a paid plan; nobody is cloned.

## Testing a late night

In the browser console, `__da.fork({ answers: 4, aids: true })` jumps to 1 AM
with that night behind you. Add `?fast` to the URL to shorten the waits.
