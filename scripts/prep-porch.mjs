// The duet's porch scene: each prop ships twice, a ~300-triangle 256 px PSX
// version and the 4000-triangle 1024 px version the "clarity" cut swaps to.
// Dana is one rig carrying walk / idle / chat clips.
//   node scripts/prep-porch.mjs <dir with downloads>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { copyToDocument, dedup, prune, quantize, weld, unpartition } from '@gltf-transform/functions';
import sharp from 'sharp';

const dir = process.argv[2];
const out = new URL('../public/models/porch/', import.meta.url).pathname;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function prep(doc, px) {
  for (const m of doc.getRoot().listMaterials()) m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]);
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) p.setAttribute('TANGENT', null);
  await doc.transform(prune(), dedup(), weld());
  for (const t of doc.getRoot().listTextures()) {
    t.setImage(await sharp(Buffer.from(t.getImage())).resize(px, px, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer()).setMimeType('image/jpeg');
  }
  await doc.transform(prune());
}

for (const name of ['van_open', 'van_shut', 'house', 'tree', 'lamp', 'fence']) {
  for (const [suffix, src, px] of [['psx', name === 'van_open' ? name : `${name}_lo`, 128], ['hd', name, 1024]]) {   // the open van keeps its seats: the remesh lost the interior
    const doc = await io.read(`${dir}/${src}.glb`);
    await prep(doc, px);
    await io.write(`${out}${name}_${suffix}.glb`, doc);
    console.log(name, suffix);
  }
}

// Dana
const rig = await io.read(`${dir}/dana/rig.glb`);
const byName = new Map();
const visit = (n) => { byName.set(n.getName(), n); n.listChildren().forEach(visit); };
rig.getRoot().listScenes()[0].listChildren().forEach(visit);
for (const a of rig.getRoot().listAnimations()) a.dispose();
for (const [file, names] of [['walk', ['walk']], ['idle', ['idle', 'chat']]]) {
  const src = await io.read(`${dir}/dana/${file}.glb`);
  src.getRoot().listAnimations().forEach((a, i) => {
    const clip = copyToDocument(rig, src, [a]).get(a);
    clip.setName(names[i]);
    for (const ch of clip.listChannels()) { const real = byName.get(ch.getTargetNode()?.getName()); if (real) ch.setTargetNode(real); }
  });
}
await rig.transform(unpartition());
await prep(rig, 512);
await io.write(`${out}dana.glb`, rig);
console.log('dana');
