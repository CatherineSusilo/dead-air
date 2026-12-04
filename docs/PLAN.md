# Plan: DEAD AIR: THE LAST SET

Branch `redesign/last-set`, cut from `main`. The design spec is the build prompt
dated December 2026; numbers live in `src/data/`.

## Shape
```
core/          rng, bus, fsm, fixed-step loop            (no browser APIs)
data/          every tunable                             (no logic beyond lookups)
sim/           the whole game, deterministic             (no browser APIs)
sim/threats/   crawler, knocker, visitor, mimic, breather
sim/duel/      "Last Request" and the Caller AI
sim/bots.js    novice, competent, oracle
game/          session state machine
presentation/  audio, scene, captions, jumpscares        (subscribes to sim events)
audio/music/   procedural waltz, bar looper, degrader
audio/worklets tape processor
ui/            menus, settings, results, compass, duel, tape rack
```

## Phases
| phase | files | accept |
|---|---|---|
| M0 | core/, tests, docs | build and tests pass, game unchanged |
| M1 | data/, sim/, scripts/simulate.mjs, game/session, presentation/ | shift playable to 6 AM or death; fairness tests; BALANCE.md |
| M2 | audio/music, worklet, audio/spatial | stages measurably differ in an offline render; looper deterministic |
| M3 | sim/duel, duel UI, tape rack, booth scene, gen scripts | duel tests; duel win rates in band |
| M4 | ui/, onboarding, accessibility, results, save, e2e | title→game→results with no console errors |
| M5 | balance, capture, README, CREDITS, deploy, check-secrets | build clean, package zips |

Pushing, deploying and any paid generation wait for an explicit yes.
