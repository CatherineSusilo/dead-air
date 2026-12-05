// Strips an animated Meshy GLB down to its node tree + animation clips: the
// meshes, skins, materials and textures are identical to the rig file, so the
// game only needs the motion. ~4 MB in, ~100 KB out.
//   node scripts/prep-anim.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('usage: prep-anim.mjs in.glb out.glb');

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const root = doc.getRoot();
for (const list of [root.listMeshes(), root.listSkins(), root.listMaterials(), root.listTextures(), root.listCameras()]) {
  for (const p of list) p.dispose();
}
await doc.transform(prune());
await io.write(output, doc);
