# DEAD AIR: THE LAST SET

You run the last broadcast of a dead station. While the waltz plays, the things
in the static dance instead of hunt. The record is wearing out.
**Keep it playing until 6 AM.**

A browser horror game played mostly by ear: a run-based night shift in one room,
five things that can each be heard, a record that degrades through six stages,
and a duel over a tape deck. Low-poly, analog, no gore.

**Headphones recommended.** Everything that hunts you can be heard, and from
which side.

## Run it

Node 22.9 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

## How to play, in sixty seconds

The record's health is the lamp, bottom left, and the sound of the music. Your
battery runs everything you defend yourself with. Listen, work out which thing
is moving, and answer it. A new one joins as the night goes on.

| what you hear | from | what to do |
|---|---|---|
| scraping, then a grille rattling | the vent, left | aim the mic at it (`Q`/`E`) and hold `T` |
| knocks on metal | the pipes, right | knock back the same count (`K`). A knock through a radio is a fake: stay silent |
| footsteps, a voice, then the handle | the door | hold `Space` until it leaves |
| your song, with one thing wrong | the receiver | tune to the true station (`A`/`D`) and lock it (`F`) |
| breathing at your neck | behind you | hold `H` and touch nothing |

At 2 AM and 4 AM something behind the glass asks for the song. **Last Request**
is a turn-based duel: tapes are LIVE or BLANK, you monitor one into your own
ears or transmit it through the glass, and items bend the odds. Win and you keep
one Studio Mod for the rest of the night. Losing hurts the record but never ends
the run.

Tapes: `R` records eight seconds of what is on air, `P` plays the selected reel
(rack on `Tab`). A clean take of the music, made while the record is still at
stage I or II, repairs a little of it. A take with a threat on it is a lure: aim
the mic at the vent or the door and play it to push that thing back. A spoiled
take only makes noise.

## Controls

| input | action |
|---|---|
| mouse | look; click and drag the receiver, mic or door |
| `A` / `D` | tune the receiver (`Shift`: fine) |
| `F` | lock a station / interact |
| `Q` / `E` | turn the microphone |
| `T` (hold) | microphone feedback |
| `K` | knock back |
| `Space` (hold) | bolt the door |
| `H` (hold) | hold your breath |
| `R` / `P` | record / play a tape |
| `Tab`, then `1`–`7` | tape rack |
| `L` | work lamp |
| `M` / `X`, `1`–`4` | duel: monitor / transmit, items |
| `Esc` | pause |

## Modes

| mode | |
|---|---|
| Short Shift | about 11 minutes. Recommended first |
| Full Shift | about 23 minutes |
| Daily Broadcast | the same seeded Short Shift for everyone that day |
| Endless "Dead Air" | no 6 AM; unlocks after a win or three shifts |
| Custom Night | set every threat yourself; same unlock |

Difficulty: Gentle, Normal, Hard. Every night has a seed, shown on screen and on
the results page; type it on the title screen (or use `?seed=`) to replay it.
The results page, the **Broadcast Log**, graphs the record's health against the
clock and says what ended the night.

## Accessibility

- Subtitles for every spoken line, and directional captions for sounds
- A sound compass; mono audio mode (which turns the compass on)
- Optional captions that describe what is wrong with the false station
- Jumpscares: full, reduced (no shake, quieter) or off (fade to black)
- Reduced flashing (slow flicker, no strobe, calmer picture)
- Toggle instead of hold for `T`, `Space` and `H`
- Difficulty, separate volume sliders, optional vertex wobble

## Microphone privacy

The real-microphone option is **off by default**. If you turn it on in Settings,
the browser asks for permission and the game measures **loudness only**, inside
the page, after a five second calibration. **Nothing is recorded, saved or sent
anywhere.** Refuse or leave it off and nothing changes: you hold `H`.

The only thing the game stores is in your browser's local storage: settings,
best scores and unlocks.

## Content note

Horror themes, sudden loud sounds, flickering light, and themes of memory loss.
No gore or graphic violence. Settings can soften all of the sudden things.

## Build, test, ship

```bash
npm run build         # build into dist/, then scan it for API keys
npm run preview
npm test              # unit tests (node:test)
npm run sim           # 500 seeded nights per bot; --quick for a smoke run
npm run e2e           # plays the built game in a locally installed Google Chrome
npm run verify:audio  # offline render of the six record stages
npm run package       # build and zip: dead-air-last-set.zip
```

**GitHub Pages:** `.github/workflows/pages.yml` publishes on pushes to `main`
(set Pages to "GitHub Actions" in the repository settings). **Netlify:**
`netlify.toml` is ready. The build uses relative paths, so any static host works.

## Asset pipeline

Keys go in `.env.local` (ignored by git) as `ELEVENLABS_API_KEY` and
`MESHY_API_KEY`. Only the Node scripts read them. Each script takes `--dry-run`
and `--only=a,b`, skips files that exist, and appends to
`docs/ai-usage-log.md`. **Running without `--dry-run` spends credits.**

| command | makes | model |
|---|---|---|
| `npm run voice` | `public/voice/*.mp3` | `eleven_v4` |
| `npm run sfx` | `public/sfx/*.mp3` | `eleven_text_to_sound_v3` |
| `npm run music` | `public/audio/music/` three waltzes and a foxtrot | `music_v2_5` |
| `npm run meshy` | `public/models/*.glb` | `meshy-t2.5`, textures `meshy-n1` |

The game checks at build time which files exist. Anything missing is covered by
code: synthesized voices, synthesized effects, the procedural waltz, and
built-in geometry. After generating music, check the bar grid by ear and correct
it with `npm run music -- --retime=waltz1 --bpm=… --offset=…`.

## AI tools used

Share of the assets **in this build**, counted by item:

| asset | ElevenLabs | Meshy | built in code |
|---|---|---|---|
| spoken lines (51) | 18 (35%) | — | 33 (65%) synthesized in the browser |
| sound effects | 5 recorded files | — | everything else |
| music (1 record) | 0% | — | 100% |
| 3D models and textures | — | 0% | 100% |

All code in the redesign was written with Claude Code. Running the generators
changes these numbers; recount from `docs/ai-usage-log.md` before submitting,
and tag a sponsor tool only for what is really in the build.

ElevenLabs: voice lines for Station Control, a stranger and "the thing", and five
impact sounds. Meshy: none yet. The script is ready for the Caller, three cassette
labels, tape recorder, microphone, vent grille, tape rack, VU lamp, talkback speaker and
pipe valve.

## Licensing note

**Generate with a paid ElevenLabs plan, and check the plan behind every file
before publishing or entering a prize contest.** As read on 2026-12-04 from the
ElevenLabs pricing page and the Eleven Music terms (dated 9 October 2026): a
commercial licence is listed from the Starter plan up; the Music API is for paid
subscribers; the music terms limit the lower tiers to individual use, so a team
may need a higher tier; and some tiers restrict streaming distribution. Read the
current terms yourself.

**The plan used for the 23 files already in this repository is not recorded**
(the old generator script chose its voices as "safe on free plan"). If they were
made on a free plan, regenerate them on a paid one: delete the files and run the
scripts. Check Meshy's terms for your plan too.

## Under the hood

- `src/sim/` is the whole game with no browser code: deterministic, seeded,
  stepped at 60 Hz, tested and played by bots in Node
- `src/presentation/` turns its events into sound, light, captions and scares
- `src/audio/music/` renders the waltz, loops it on bar lines and wears it down
- Three.js and the Web Audio API; no other runtime dependencies in the game

Design decisions and tuning: `docs/DECISIONS.md`. Balance: `docs/BALANCE.md`.

## Debug and capture

`?debug=1` (or the backquote key) shows the numbers, with shortcuts to skip
hours, start a duel, win or die. `?seed=`, `?mode=short|full|daily`, `?stage=1-6`
and `?bot=novice|competent|oracle` set up a night. `?capture=1` records a fixed
seed to a downloadable WebM; `?trailer` plays and records a scripted tour of
about eighty seconds. `window.__da` exposes the session for automation.

## Before submitting

From the Chroma Awards FAQ and the Experimental & Open Format page as read on
2026-12-04 (check the submission portal, which was not read):

- [ ] a public, embeddable web link (not unlisted or password protected)
- [ ] a download link that includes a **gameplay video**; record it with
  `?trailer` or `?capture=1` in a normal desktop browser, with sound
- [ ] a thumbnail
- [ ] tool tags for sponsor tools actually used, with proof
  (`docs/ai-usage-log.md`)
- [ ] team and roles filled in in `CREDITS.md`
- [ ] the plan behind every generated file confirmed (see the licensing note)

The FAQ gives the closing time as **7 January 2027, 11:45 pm Pacific**.

## What has not been checked

Unit tests, bot simulations and a headless Chrome run cover logic, flow,
settings, modes and console errors. **Nobody has listened to the audio or
playtested the game yet.** Still open:

- anything that needs ears: clicks at splices, whether the six stages and the
  false station's anomalies can be told apart, the mix, the scares
- whether a first-time player understands the goal within 90 seconds
- balance with people (the numbers come from scripted bots)
- Firefox, Edge, slower graphics hardware, and a Lighthouse run
- Esc and pointer lock in a real browser window, and the real microphone option
