# Decisions

Every tuning or design change, and why.

## Process
- Branched from `main`, as the spec says. `playback` is untouched.
- The spec asks to pause after M0. The instruction that came with it was to run
  until finished, so work continued; AUDIT.md and PLAN.md are there to review.
- Tests use `node:test` instead of Vitest, and e2e drives the installed Chrome
  over CDP instead of Playwright. Same intent, no large new dependencies.
