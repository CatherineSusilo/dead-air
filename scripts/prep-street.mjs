// The porch scene's street: every prop ships as a 4000-triangle 1024 px
// version (the clarity cut) and a ~350-triangle 128 px PSX version, simplified
// here with meshoptimizer so no extra Meshy credits are spent on remeshes.
//   node scripts/prep-street.mjs <dir with <name>.glb> name [name ...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [dir, ...names] = process.argv.slice(2);
// a repaint for models whose leaves came out too yellow or too loud: sharp's hue/saturation/brightness
const GRADE = { tree_plane: { hue: 38, saturation: 1.15, brightness: 1.0 }, tree_red: { saturation: 0.65, brightness: 0.85 }, tree_round: { hue: 8 }, hedge: { brightness: 1.6, saturation: 1.2 } };
const out = new URL('../public/models/porch/', import.meta.url).pathname;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

for (const name of names) {
  for (const [suffix, px, ratio] of [['hd', 1024, 1], ['psx', 128, name === 'van_open' ? 1 : 0.09]]) {
    const doc = await io.read(`${dir}/${name}.glb`);
    for (const m of doc.getRoot().listMaterials()) m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]);
    for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) p.setAttribute('TANGENT', null);
    await doc.transform(prune(), dedup(), weld());
    if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.05, lockBorder: false }));
    for (const t of doc.getRoot().listTextures()) t.setImage(await sharp(Buffer.from(t.getImage())).resize(px, px, { fit: 'inside' }).modulate(GRADE[name] ?? {}).jpeg({ quality: 82 }).toBuffer()).setMimeType('image/jpeg');
    await doc.transform(prune());
    await io.write(`${out}${name}_${suffix}.glb`, doc);
    const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);
    console.log(name, suffix, Math.round(tris));
  }
}
