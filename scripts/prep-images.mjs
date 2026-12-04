// Crops the Meshy text-to-image pictures to the artwork itself and shrinks them
// to what the game shows. Sources go in meshy_output/img/.
//   node scripts/prep-images.mjs
import sharp from 'sharp';

// name: [left, top, width, height] as fractions of the source, then output size
const PICTURES = {
  photo: [[0.19, 0.205, 0.62, 0.585], [96, 72]],
  paper_now: [[0.07, 0, 0.86, 1], [256, 256]],
  paper_a8: [[0, 0, 1, 1], [256, 256]],
  drawing: [[0.02, 0.02, 0.96, 0.96], [128, 96]],
  poster1: [[0.13, 0.125, 0.745, 0.735], [96, 128]],
  poster2: [[0.03, 0.02, 0.93, 0.96], [96, 128]],
  sleeve: [[0.15, 0.165, 0.7, 0.67], [128, 128]],
};

for (const [name, [[x, y, w, h], [outW, outH]]] of Object.entries(PICTURES)) {
  const src = sharp(`meshy_output/img/${name}.png`);
  const m = await src.metadata();
  await src
    .extract({ left: Math.round(x * m.width), top: Math.round(y * m.height), width: Math.round(w * m.width), height: Math.round(h * m.height) })
    .resize(outW, outH, { fit: 'cover' })
    .jpeg({ quality: 86 })
    .toFile(`public/models/img_${name}.jpg`);
}
