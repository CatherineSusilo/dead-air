# TODO: Meshy models (not started, do not begin without a human saying "start Meshy")

- Reason to do it: the Meshy awards need Meshy to be used in a significant way. Without it we do not tag Meshy and do not compete for them.
- Decide by 30 Dec. Finished models must be in by feature lock on 2 Jan. The game ships without them if not.
- Credits are limited, so generate in this order and stop when they run out: wardrobe (900 tris), kettle (400), suitcase (500), armchair (900), stepladder (500), hatbox (300), sewing tin (300), fridge (600), pram (1,000).
- Prompt pattern: "Low-poly 1990s British council-flat <object>, worn and slightly dirty, simple blocky forms, flat-colour hand-painted texture, PlayStation 1 era game asset, under 1000 triangles, no text, no logos, neutral lighting."
- Pipeline: a human generates and downloads GLBs to `public/models/<id>.glb`. Reduce to the triangle target, re-texture to our palette at 64 px with NearestFilter, and apply `psxify`. Add a GLTFLoader path behind `getModel(id)`, keeping the code-built model as the fallback.
- Log each asset in `public/models/manifest.json`: id, prompt, date, task id, plan, credits, raw and final triangles, screenshot, licence. This is the award proof.
- Test one model inside the real renderer before generating the rest. If it looks worse than the code-built one, keep ours.
- Credit line if the free plan is used: "Model created with Meshy – CC BY 4.0 License".
- IT, the clipboard and your hands stay code-built.
