# Meshy asset plan (not yet run: waiting for spend approval)

Balance when checked on 3 Dec 2026: 1,100 credits, resetting 14 Dec.
Log every task in `docs/assets.json` (prompt, tool, model, credits, task id,
file, screenshot). Download as soon as a task finishes; API outputs expire.
After any timeout, check the task list before creating again.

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

The photograph and the clock face are drawn in code (faces smooth with wear;
the hands stop at 9:47), so after step 1 check that those two models still
leave room for them, or keep the stand-ins.

## Getting a model into the game

1. Save the GLB files in `public/models/`.
2. Shrink textures: `npx @gltf-transform/cli resize in.glb out.glb --width 256 --height 256`
3. List them in `public/models/manifest.json`:

```json
{ "heroes": { "recorder": { "lods": ["recorder_0.glb", "recorder_1.glb"], "eras": { "a8": "recorder_a8.glb" }, "rotY": 0 } } }
```

`lods` runs from richest to poorest; the game steps down it as Wear rises.
Compare `du -sh dist` with the 732 KB placeholder build after each step.
Every object uses Smart Topology (`meshy-t2.5`).
