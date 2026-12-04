# Meshy asset plan (run on 4 Dec 2026)

## What happened

810 credits of the 900 cap. Steps 0 to 4 ran as planned. The door figure cost
44. Step 6 shrank to seven pictures (21): J-cards, labels, battery card and the
clock drawing have no picture slot, and generated lettering would be wrong.
Two age-8 textures were re-rolled with their colours named (rug, cardigan, 20);
the superseded tasks are marked in `docs/assets.json`.

Balance when checked on 3 Dec 2026: 1,100 credits, resetting 14 Dec.
Log every task in `docs/assets.json` (prompt, tool, model, credits, task id,
file, screenshot). Download as soon as a task finishes; API outputs expire.
After any timeout, check the task list before creating again.

## Step 0 result (4 Dec 2026, 20 credits)

Screenshot through the real post-process: `docs/proof/recorder.jpg`.

- The shape and buttons read clearly at the in-game size.
- The model came out standing up although the prompt said lying flat, so the
  manifest lays it down (`rotX`).
- The cassette window has no visible reels.
- It looks muted in the room's dim light, short of the saturated reference.
- A 256 px file is about 157 KB at 4,000 triangles and 66 KB at 600. Twelve
  objects on a full ladder, plus eras, would add several MB to the 732 KB
  placeholder build.
- The ladder here has two real meshes, repeated to fill six steps.

## Order of spend

| step | what | tasks | credits | running total |
|---|---|---|---|---|
| 0 | proof: tape recorder (meshy-t2.5 preview + texture), one remesh, checked in the real post-process | 1 + 1 | 20 | 20 |
| 1 | the other 11 hero objects | 11 | 165 | 185 |
| 2 | remesh ladder, six shelf objects (1500, 600, 300, 150, 100) | 30 | 150 | 335 |
| 3 | remesh ladder, other six (the recorder's first remesh is done in step 0) | 29 | 145 | 480 |
| 4 | era retextures (age 8, 11, 14) for objects seen in memories | 24 | 240 | 720 |
| 5 | door silhouette: model, rig, motions (the handoff's estimate) | ~8 | 76 | 796 |
| 6 | era props as images (wallpaper, posters, sleeve, J-cards, labels, battery card, clock drawing) | 30 | 90 | 886 |

Proposed hard cap: **900**. That leaves only 14 credits of re-rolls inside the
cap, so a re-roll pushes work off the end of the list. The other 200 of the
balance stays untouched unless the cap is raised. The keepsake mend is already
done in code, so the handoff's 30 credits for it are not needed. If credits run
short, cut in the handoff's order: silhouette rig, remesh ladder beyond the
shelf six.

## Look reference

*Mouthwashing*-style PSX horror, as a reference for feel only. Add to every
texture prompt: "hand-painted PS1-era texture with photographic grain, saturated
warm colours, painted scuffs, no text or logos". Do not upload that game's
images to Meshy.

## Hero prompts (target 4,000 triangles, base at floor, front facing +Z)

| id | prompt |
|---|---|
| recorder | small handheld microcassette recorder, dark plastic, one red record button, worn corners, low-poly PS1 game prop |
| flatcap | old tweed flat cap, brown herringbone, soft and worn, low-poly PS1 game prop |
| mug | plain pale blue ceramic mug with a faint tea ring, low-poly PS1 game prop |
| cardigan | folded olive knitted cardigan with a worn-through elbow, low-poly PS1 game prop |
| photo | small wooden picture frame standing upright, blank cream photograph, low-poly PS1 game prop |
| whistle | simple tin whistle, dull silver with a green mouthpiece, low-poly PS1 game prop |
| aidcase | round flat hearing-aid tin with a felt lining, dark green, low-poly PS1 game prop |
| musicbox | open wooden wind-up music box with a metal comb and a small side key, low-poly PS1 game prop |
| recordplayer | vintage wooden record player with its lid up and a plain black disc, low-poly PS1 game prop |
| clock | old wooden mantel clock with a round cream dial, low-poly PS1 game prop |
| rug | flat worn red patterned rug with one curled corner, low-poly PS1 game prop |
| pills | seven-compartment weekly pill organiser, pale plastic, blank lids, low-poly PS1 game prop |

The record light, platter and arm, music-box comb, clock face and photograph
are drawn by the game and stay on top of the loaded model. After each model,
line them up with `signals: [x, y, z]` (an offset) in the manifest and check
them in a screenshot; if a model leaves no room, keep the stand-in.

## Getting a model into the game

Raw downloads go in `meshy_output/` (not committed).

1. Mesh: `node scripts/prep-model.mjs in.glb public/models/<id>_<triangles>.glb`
2. Era texture (same UVs): `node scripts/prep-model.mjs in.glb public/models/<id>_a8.jpg`
3. Pictures: `node scripts/prep-images.mjs` (sources in `meshy_output/img/`)
4. Door figure: animation files in `meshy_output/sil/`, then
   `scripts/bake-silhouette.html` (instructions inside)
5. List files in `public/models/manifest.json`:

```json
{ "figure": { "file": "figure.png", "frames": 12, "rows": ["sit", "rock", "stand", "reach", "close", "away"] },
  "images": { "paper_now": { "file": "img_paper_now.jpg" } },
  "heroes": { "recorder": { "lods": ["recorder_4000.glb", "recorder_600.glb"], "eras": { "a8": "recorder_a8.jpg" }, "rotX": -1.5708, "signals": [0.083, 0, -0.008] } } }
```

`lods` runs from richest to poorest; the game steps down it as Wear rises. An
era entry may be a colour map or a whole GLB. Also available per object: `rotY`,
`scale`, `stretch` and `signalScale`. The built site went from 732 KB with
stand-ins to about 4.8 MB (13 MB once the audio arrived); the browser loads
every detail level at start.
