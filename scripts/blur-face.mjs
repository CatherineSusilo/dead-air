// Smears the face in a character GLB's colour map: finds the head's
// forward-facing verts (top band of the model, normals pointing at the
// camera-facing side), splats a mask over their UV texels, and inside that
// mask stretches the texture vertically so the features run like a wet
// photograph. The atlas stays untouched everywhere else.
//   node scripts/blur-face.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import sharp from 'sharp';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('usage: blur-face.mjs in.glb out.glb');

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
// quantized accessors store per-primitive bboxes — raw arrays aren't
// comparable across prims until dequantized into real model-space values
await doc.transform(dequantize());

let minY = Infinity, maxY = -Infinity;
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    const a = pos.getArray();
    for (let i = 1; i < a.length; i += 3) { if (a[i] < minY) minY = a[i]; if (a[i] > maxY) maxY = a[i]; }
  }
const h = maxY - minY;
const headY = maxY - h * 0.32;   // head band — big-headed models keep the face low

// Meshy's unwrap scatters facial features into tiny islands ringed by
// vert UVs — vertex-point discs miss the island interiors, so mask whole
// triangles: every tri with all 3 verts in the head band gets its UV
// triangle painted into the mask.
const tris = [];
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
    if (!pos || !uv) continue;
    const p = pos.getArray(), t = uv.getArray();
    const n = idx ? idx.getCount() : pos.getCount();
    const at = (i) => idx ? idx.getScalar(i) : i;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = at(i), b = at(i + 1), c = at(i + 2);
      if (p[a * 3 + 1] < headY || p[b * 3 + 1] < headY || p[c * 3 + 1] < headY) continue;
      tris.push([t[a * 2], t[a * 2 + 1], t[b * 2], t[b * 2 + 1], t[c * 2], t[c * 2 + 1]]);
    }
  }
if (!tris.length) throw new Error('no head tris found');
console.log(`${tris.length} head tris`);

for (const tex of doc.getRoot().listTextures()) {
  const img = sharp(Buffer.from(tex.getImage()));
  const meta = await img.metadata();
  const W = meta.width, H = meta.height;
  // the mask: each head tri painted as a UV-space polygon, grown a touch
  // so neighbouring islands bleed into the smear too
  const polys = tris.map((t) => `<polygon points="${(t[0] * W).toFixed(1)},${(t[1] * H).toFixed(1)} ${(t[2] * W).toFixed(1)},${(t[3] * H).toFixed(1)} ${(t[4] * W).toFixed(1)},${(t[5] * H).toFixed(1)}" fill="white" stroke="white" stroke-width="6"/>`).join('');
  const mask = await sharp(Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="black"/>${polys}</svg>`))
    .blur(6).threshold(24).toBuffer();
  // the smear: blur first to kill facial features (horizontal strokes
  // survive a vertical drag alone), then drag downward like wet paint
  const smearBuf = await img
    .blur(18)
    .resize(W, 3, { kernel: 'nearest' })
    .resize(W, H, { kernel: 'nearest' })
    .blur(3)
    .removeAlpha()
    .raw().toBuffer();
  const origBuf = await img.removeAlpha().raw().toBuffer();
  const maskBuf = await sharp(mask).toColourspace('b-w').raw().toBuffer();
  const out = Buffer.alloc(origBuf.length);
  for (let i = 0, p = 0; i < maskBuf.length; i++, p += 3) {
    const a = maskBuf[i] / 255;
    out[p] = origBuf[p] + (smearBuf[p] - origBuf[p]) * a;
    out[p + 1] = origBuf[p + 1] + (smearBuf[p + 1] - origBuf[p + 1]) * a;
    out[p + 2] = origBuf[p + 2] + (smearBuf[p + 2] - origBuf[p + 2]) * a;
  }
  const result = await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
  tex.setImage(result).setMimeType('image/png');
}
await io.write(output, doc);
console.log('wrote', output);
