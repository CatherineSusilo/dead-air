# LAST ON THE LIST

A first-person PSX-grunge puzzle-horror for the browser. Chroma Awards Season 2, Game Division,
Experimental & Open Format.

> Everything above you on the list is real. Something below you is climbing.

You clear the flats of a condemned tower block. Each flat has a handwritten inventory, and the order
of the list is the order the world is painted in. Anything above your own line is real. Anything
below cannot touch you. Sink a wardrobe and walk through it. Raise a lamp and see. But every change
lets one line climb, in handwriting that isn't yours. About 15 minutes.

Headphones recommended. Desktop browser (Chrome, Edge, Firefox), keyboard and mouse.

## Play

| | |
|---|---|
| WASD | move |
| mouse | look |
| Q | sink the thing you look at (or the selected line) |
| E | raise it |
| click | pick up / put down / put in the crate |
| hold Tab or right mouse | big clipboard; the wheel selects a line |
| Z | undo (not during a hunt) |
| R | restart the flat |
| Esc | menu |

The flats are open from the first launch (FLATS). Progress is saved in `localStorage` (`lotl.v1`);
the game works if storage is blocked.

## Develop

```
npm ci
npm run dev        # http://localhost:5173
npm run build      # static build, relative paths (works inside an itch.io embed)
npm test           # unit tests + the solver table (scripts/solve-all.mjs)
npm run e2e        # Playwright on Chromium with software WebGL
```

`three` is the only runtime dependency. Debug: add `?debug=1` (list, buffer, fps, draw calls),
`?flat=f1|f2|f3|f5|f4|f7|finale` to jump to a flat (after START), `?models=1` for the model
contact sheet (`&page=N`, `&only=<id>`).

### How it fits together

- `src/core/` the list rules, walkability, and the solver. Pure, no `three`. The solver is the
  source of the hint ladder and is checked against the design table on every `npm test`.
- `src/levels/` the seven flats as data: lines, zones, edges, lights, geometry, voices.
- `src/render/` the ordered renderer. A line below YOU is painted first, bottom to top, and anything
  real is painted over it: that is the whole mechanic.
- `src/audio/` every line has a voice and its place on the list decides how it sounds.
  `voiceParams` is the pure rule; everything is procedural, and files made with
  `scripts/gen-audio.mjs` (ElevenLabs, build time only) replace procedural sounds by id.
- `src/it/` the entity: no sound of its own, only the voices of what it has passed.

### Audio generation

`node scripts/gen-audio.mjs --dry-run` counts what a run would cost and sends nothing. A real run
reads `ELEVENLABS_API_KEY` from the environment (never commit it). See `scripts/audio-shots.json`.

## Credits

three.js (MIT). Handwriting, models and code by the team. Voices and sound effects generated with
ElevenLabs where `public/audio/manifest.json` lists them. See `docs/` for notes and screenshots.
