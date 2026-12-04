# Audit of `main` (before the redesign)

`main` is a linear, scripted six-task shift: tune, locate, record, play back,
play the found tape, stay silent. About 3,000 lines of plain ES modules, Vite 5,
Three.js 0.169 and Web Audio. The `playback` branch is a separate game and is
left untouched.

| module | what it does | verdict |
|---|---|---|
| `index.html` | HUD, title and end screens, all CSS inline | replace; keep the CRT look |
| `src/main.js` | renderer, input, raycast hover, game loop, `window.__da`, `?trailer` | rewrite thin |
| `src/config.js` | palette, tuner band, signals, attention tiers, source bearings, event bus | keep palette, bearings and tiers; bus moves to `core/bus.js` |
| `src/game/director.js` | the whole script: tasks, scares, kill lunge, door. Timed with `sleep()`/`setTimeout`, mutates the scene directly | retire; lunge, window figure and scare layering move to `presentation/` |
| `src/game/script.js` | all voice text, line registry | keep, add Station Control, Visitor, Caller and Mimic lines |
| `src/audio/engine.js` | context, buses, convolver, noise and impulse generators, stereo panner | keep; panner replaced by HRTF |
| `src/audio/radio.js` | static bed and signal loops by dial distance | replace: the radio now carries the music and the Mimic; the clarity-from-distance idea is reused |
| `src/audio/voice.js` | formant synth voices, ElevenLabs line playback, speech queue, whisper | keep |
| `src/audio/files.js` | one-shot SFX files | keep |
| `src/audio/sfx.js` | synthesized knocks, footsteps, scrapes, stings, ambience | keep |
| `src/equipment/tuner.js` | dial value and visuals, emits attention | replace: the sim owns the dial, presentation draws it |
| `src/equipment/mic.js` | azimuth, emitters, aim factor | replace: the sim owns the azimuth |
| `src/equipment/recorder.js` | up to 6 tapes, replays scripted lines | rework into `sim/tapes.js` plus presentation |
| `src/scene/room.js` | 5×3×6 m studio, all procedural meshes | keep layout; add booth, deck, talkback, pipe run, VU lamp; merge static meshes |
| `src/scene/lighting.js` | fluorescents, desk lamp, flicker | keep; drop point-light shadows (draw calls) |
| `src/scene/textures.js` | nearest-filtered canvas textures, CRT screens | keep |
| `src/scene/dust.js` | motes | keep |
| `src/scene/handheld.js` | tuner unit raised to the face | keep; new band, no target tick (the station now drifts) |
| `src/postfx/horror.js` | 384×240 grid, grain, aberration, glitch | keep; drive from Fidelity, add flashing clamp |
| `src/ui/hud.js` | CRT typewriter, prompts, tape log, flashes | keep and extend |
| `src/trailer.js` | scripted capture driving the old director | rewrite against the sim |
| `scripts/gen-voice.mjs` | ElevenLabs voices and SFX | extend (dry-run, only, logging) |
| `public/voice`, `public/sfx` | 18 voice lines and 5 effects, ElevenLabs | keep and reuse |

## Facts that shaped the plan
- No tests, no deterministic RNG, gameplay timing tied to wall-clock promises.
- No `.env.local` on this machine, so no new paid generation can run here.
- Point-light shadows plus about 130 separate meshes put the old scene well over
  a 120 draw-call budget.
