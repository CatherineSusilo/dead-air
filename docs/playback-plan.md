# PLAYBACK build plan

Working notes for turning the radio-horror demo into PLAYBACK. Update the
checkboxes as work lands.

## Sources of truth
1. The team handoff (3 Dec 2026). Wins on any conflict.
2. "PLAYBACK, the story" page: dialogue, branches, sound cues.
3. The PLAYBACK design doc could not be read. Anything only in it (full cue
   sheet, shelf glimpse text, the team's lullaby melody) is stubbed and listed
   under "Placeholders to replace".

## Standing rules (from the handoff)
- He is never a monster. The fall is heard, never shown. No claim that aids
  prevent dementia or that the song calms agitation (care does).
- No jump scares. Horror never fires on his lines or symptoms.
- Nothing is generated at runtime. Assets are committed files. No cloned voices.
- API keys stay out of the client.

## Milestones
- [x] M1 spine: state + ending rules (tested), living room, captions, T1-T6, fork, endings, fork checkpoint, `__da` presets
- [x] M2 core: Answer Keys, flashback eras, song stages from Wear, whine, dead-air room tone
- [x] M3 mechanics: needle tuning, answering machine, Splice Bench, landline, fall + blame ledger, door taps, music box, Care Round, memory shelf
- [x] M4 endings: NOTHING, ARCHIVE, WRONG NAME, DUET, VAN EARLY, EDIT, BATTERY, near misses
- [x] M5 polish: eight horror elements, gentle mode, reduce motion, captions, credits
- [x] M6 verify: every ending in a real browser, build size
- [ ] M7 assets
  - [x] Meshy proof: tape recorder at two detail levels, logged in `assets.json`
  - [ ] Meshy bulk run: waiting for a look at the proof (`docs/meshy-plan.md`)
  - [ ] ElevenLabs voices, SFX and music: a teammate's task (README)

## Wear budget (tuned so every gate is reachable)
Needle drop +3, recording +6, first tape play +3, replay +7, music box winding
+4, arming the deck at the fork +14, extra fragment +8. A careful run reaches
the fork near 18; a replay-heavy run near 45.

## Placeholders to replace
- Lullaby melody (`src/story/lullaby.js`): the team writes the real one.
- Memory-shelf glimpse text (`src/story/shelf.js`): drafted, needs team review.
- All voice, SFX and music: synthesized in code until files exist (`docs/audio-cue-sheet.md`).
- All 3D objects except the tape recorder: primitive meshes until Meshy files exist (`docs/meshy-plan.md`).
- Dementia support line in credits: team to choose and check.
- Door silhouette: a painted two-frame shape on the glass (the handoff's fallback).
- Closing credits roll: not built; the endings finish on their cards.

## Tuning numbers that are ours, not the handoff's
- Agitation after 1 AM: +1 every 6 s while nothing is being read, until the Care
  Round is done. Played at human pace (5-8 s per pick) the DUET path peaks at
  about 40, well clear of both VAN triggers.
- Fork clock: about 1 game minute per 6 real seconds, holding at 2:55.
