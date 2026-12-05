# Decisions

Every tuning or design change, and why.

## Process
- Branched from `main`, as the spec says. `playback` is untouched.
- The spec asks to pause after M0. The instruction that came with it was to run
  until finished, so work continued; AUDIT.md and PLAN.md are there to review.
- Tests use `node:test` instead of Vitest, and e2e drives the installed Chrome
  over CDP instead of Playwright. Same intent, no large new dependencies.

## Simulation (M1)

### Rules the spec left open, and how they are settled
- **Telegraph floor.** "At least 2.5 s of warning" beats the 1.0 s breather
  telegraph and the 0.8× Hard multiplier: every telegraph is clamped to 2.5 s.
  The breather's music duck still happens 1.0 s before the hold.
- **25 s after a stage change** applies to threats that change has just woken.
  Freezing every threat would have silenced about a quarter of a Short Shift.
- **Woken threats stay awake** even if a duel win restores the song.
- **Duel length.** Pips carry across the listed loads. If nobody is at zero
  after the last load, more pips wins; a tie deals sudden-death loads.
- **Losing a duel** cannot kill: fidelity floors at 5.
- **Ignoring the Mimic** would otherwise be the best play, so a false station
  left alone for 28 s takes the broadcast (same penalty), with a warning at 9 s.
- **Mimic placement.** Neither carrier lands where the dial already sits and
  which one is nearer is a coin toss, so position never gives the copy away.
- **Tuner band** is now 84–92 MHz (0.8 MHz/s, Shift for fine) because the old
  30–120 MHz dial cannot separate carriers 0.2 MHz apart.
- **Lure reels** are reusable with a 12 s cooldown; clean and dirty reels are
  consumed. The talkback speaker aims wherever the mic aims.
- **Breather hold** has a 0.35 s grace for settling hands onto H. A key press
  during the hold kills at once. It will not arrive while the door is busy.
- **After a hold or a duel**, frozen windows resume with at least 2.5 s left.
- **Correct knock answer** is a repel (+100); answering in the first half of the
  window adds the +50 perfect bonus.
- **Custom Night** wakes every enabled threat from the start.
- **Daily Broadcast** is a Short Shift.

### Tuning changes from the spec's starting values
| value | spec | now | why |
|---|---|---|---|
| idle power /s | 0.03 | 0.02 | a perfect bot ran out of power on 98% of Full nights |
| bolt power /s | 0.25 | 0.2 | same |
| feedback burst | 3% | 2% (Ferrite 1.4%) | about 24 bursts in a Full night cost 72% alone |
| breather opportunity | 11 s | 14 s | holds were the top cause of death |
| knock penalty | 8 | 6 | slower players could not reach 6 AM |
| mimic penalty | 12 | 10 | same |
| Caller in Duel 2 | goes second | opens even loads | competent bot won 58%, target 45–55% |

### What the bot numbers are worth
The bots' reaction times and error rates were set by hand and then nudged along
with the game values until all three landed in the target bands. They are useful
for catching regressions and impossible budgets. They are not evidence about how
real players will do; that needs playtests.

## Presentation (M2)
- **Sim and picture are separate.** Views only read sim state and react to its
  events, so the same night runs headless in tests and with sound in the browser.
- **Studio window** sits at about +20° from the seat, not the suggested +28°: at
  +28° it ran into the shelf and the east wall corner.
- **No shadow maps.** The room is lit by a few point lights; dropping shadows
  keeps the frame cheap at the low render resolution.
- **Lights are never hidden, only zeroed.** Toggling a light's visibility makes
  Three.js rebuild every shader, which stalled input for most of a second. All
  shaders are also compiled once at boot.
- **No numbers on the HUD for record health.** Only lamp brightness and the music
  itself say how worn the record is. The results graph shows it afterwards.
- **"Describe the carriers" is an opt-in setting.** The default captions never
  name the Mimic's anomaly, because that would answer the puzzle; players who
  cannot rely on hearing can turn the description on.
- **Recorded voice lines keep their exact text**, so the captions match the audio
  already in `public/voice`.
- **A music track without an organ stem drops the "organ swap" anomaly**, rather
  than letting the Mimic pick a difference nobody can hear.
- **Pause** on Escape, lost pointer lock or a hidden tab. The duel releases the
  pointer on purpose and does not pause.
- **Static meshes are merged at boot** (`scene/merge.js`): anything the code holds
  a reference to is left alone. Draw calls went from 161 to 91 (budget: under 120).
- **The secrets check** matches whole keys in every file, and the bare `sk_` /
  `msy_` prefixes and `API_KEY` only in text files: three random bytes of an mp3
  can spell a prefix.

## Generated assets (M3)
- **Meshy: one-call request, not preview then refine.** The current docs
  deprecate `mode: preview/refine` and have retired the low-poly mode, so the
  script asks `meshy-t2.5` (Smart Topology, set face count) with `meshy-n1`
  textures. Generated textures are cut to 256 px with nearest filtering in the
  browser.
- **ElevenLabs models:** voice `eleven_v4` (the one the existing lines were made
  with), effects `eleven_text_to_sound_v3` (v2 is being removed), music
  `music_v2_5`.
- **New effects are layered over the synthesized cues**, so a missing file
  changes the texture and never the information.
- **Generated music is a single mixed stem.** With it the Mimic cannot use the
  organ swap, and the melody cannot be thinned separately as the record wears.
  The procedural waltz keeps both abilities.
- **The bar grid of a generated track is the requested tempo**, not a measured
  one. `npm run music -- --retime=…` corrects it by ear at no cost.
- **Three.js is built from its source modules** so the classes only GLTFLoader
  needs stay in the lazy model chunk; otherwise the first download passes 700 kB
  as soon as a model exists.
- **Saturation has unity gain for quiet signal.** The first curve was normalised
  to full scale, which made the record about 4 dB louder at stage II than at I.
  Found by `npm run verify:audio`.
- **Ranks have a ladder per shift length** (the spec invited tuning): with one
  ladder, nearly every Full Shift win was an S.

## Other departures from the build prompt
- **Model post-processing is partial.** `@gltf-transform` and `sharp` are not
  installed (adding them needs a yes). The script uses them if present (dedup,
  weld, prune, 256 px textures); there is no mesh simplification or meshopt
  compression, since Smart Topology already sets the face count.
- **The debug overlay steps stages with the `-` and `=` keys**, not a slider.
- **The sim's run state lives in `sim/night.js`** instead of `sim/runState.js`,
  and the sound compass lives in `presentation/captionView.js`.
- **Endless hours** are labelled round the clock (7 AM … 12 PM … 3 PM), and a
  long night's graph labels every second or third hour.
