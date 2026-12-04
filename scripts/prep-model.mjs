// Gets a Meshy GLB ready to ship. The game only reads the colour map, so the
// other maps go; the colour map becomes a 256 px JPEG and the vertices are
// quantized.
//   node scripts/prep-model.mjs in.glb public/models/out.glb
//   node scripts/prep-model.mjs in.glb public/models/out.jpg   (colour map only)
import { writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';
import sharp from 'sharp';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('usage: prep-model.mjs in.glb out.(glb|jpg)');

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const jpeg = (bytes) => sharp(Buffer.from(bytes)).resize(256, 256, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer();

for (const m of doc.getRoot().listMaterials()) {
  m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
  m.setEmissiveFactor([0, 0, 0]);
}

if (output.endsWith('.jpg')) {
  const tex = doc.getRoot().listMaterials()[0]?.getBaseColorTexture();
  if (!tex) throw new Error(`${input} has no colour map`);
  writeFileSync(output, await jpeg(tex.getImage()));
} else {
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) prim.setAttribute('TANGENT', null);
  }
  await doc.transform(prune(), dedup(), weld());
  for (const t of doc.getRoot().listTextures()) t.setImage(await jpeg(t.getImage())).setMimeType('image/jpeg');
  await doc.transform(quantize(), prune());
  await io.write(output, doc);
}
