# Playtest fixes plan (branch `playback-fixes`)

Source: a full playthrough on 2026-12-26 (title, opening, piano tutorial, door scenes,
fall tape, 1 AM fork, The Duet, Van ending). Headless browser, so audio was judged from
captions and code, not heard.

## Goals (from the team)
- Player feels **guilt, pain and some resentment toward the MC** for disrespecting Dad
  since their teens. Lesson: don't ignore your parents even when they are annoying.
- Dad is never a monster. The MC is the closest thing to one.
- **Easy to understand what to do** at every moment (always an on-screen objective).
- More **sound-based** play. Decay of objects is a feature.

## Decisions
- Care Round becomes **diagnose by ear** (no checklist, no 17-button verb list).
- Wear is **diegetic**: tape counter on the deck, hum loses notes per stage, shelf
  objects drop detail with a one-time caption. No numeric HUD.
- **Replay mechanic:** hearing him again is the gameplay. The first hum is free. Any
  repeat means pressing a decayable object (shelf item, recorder, music box, monitor).
  Each press costs Wear, drops that object's detail, and plays the hint at the current
  song stage (degraded). A skilled player listens once and never presses. A used-up
  object stays at its worst version (it does not break).
- Replay objects: music box, record player, recorder, monitor.
- Blame choice and closing line **change the ending text**, plus one gate: blaming
  "No one" cannot reach The Duet (new near-miss reason `blame`). No fourth ending.
- Add two more single-option "cannot be changed" beats (age 11 "Please, try again",
  age 14 "Close your bedroom door") so "Hush him" is not alone.
- Work happens on branch `playback-fixes` in worktree `../dead-air-fixes`. The other
  session's uncommitted edits on `playback` are not included, so expect merge conflicts
  in `night.js`, `main.js`, `style.css`.

## Phase 1: small fixes
1. Stale objectives (piano find-key, REC, duet); drop the "find a pencil" objective.
2. Duet stall: objective "Answer him on the piano" and key hint after 6s idle.
3. Leaked timers: scene-scoped `g.later()` cancelled at flashback end.
4. 720p overflow of the verb list; title bar overlap when "Return to the fork" shows.
5. Tune scene: persistent objective, direction hint, faster feedback captions.
6. Fall counter: large centered digit; "Count" is one step, not a second GO.
7. Text contradictions: Bin tape "in your pocket all night", "(Fictional labels.)",
   "you answer him — adult and warm" inside the age-8 memory, tape counter line.
8. Age-14 kitchen shows the living-room TV (hide it in that era).

## Phase 2: design
A. Care Round by ear: one trouble sound at a time on the monitor (TV hiss, radio murmur,
   harsh main-light buzz, street draught at the curtains), panned. Click the source to
   quiet it. Wrong click: small agitation, "That isn't it". Pills and the form stay as
   paperwork. `roundDone` = all sources quiet plus paperwork. Remove the fork's
   "Only one of them puts you next to him".
B. Wear: tape counter, hum degradation (already staged), first-decay captions.
C. Replay mechanic as above (piano phrases are heard once free; repeats via objects).
D. Blame and closing line: see Decisions.
E. Door knock gets audible ticks as the needle crosses the soft zone; splice bench
   clicks when a fragment locks.
F. Symbolism: whine/aids cause made clear (aids rattle in the drawer); one framing line
   at each memory start; the two extra "cannot be changed" beats.

## Verification
- `npm test` (update `test/state.test.js` for the new `blame` gate).
- `npm run build`.
- Replay the same route in the browser on the changed build, then a new route.

## Not done / needs the team
- Real audio for the new trouble sounds (synth stand-ins first).
- Wrong Name ending, phone route, gentle mode were not playtested.
