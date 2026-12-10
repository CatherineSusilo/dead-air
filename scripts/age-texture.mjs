// Dad in his fifties from the forty-year-old's texture: the ginger hair goes
// salt-and-pepper, the black sweater becomes a brown cardigan, the jeans grey
// slacks, the skin a shade duller. Same model, older man.
//   node scripts/age-texture.mjs  -> public/models/people/father50.jpg
import { createRequire } from 'node:module';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const ROOT = new URL('..', import.meta.url).pathname;
const sharp = createRequire(`${ROOT}package.json`)('sharp');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(`${ROOT}public/models/people/father_young.glb`);
const png = Buffer.from(doc.getRoot().listTextures()[0].getImage());
const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });

const hsv = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx / 255];
};
let n = { hair: 0, sweater: 0, jeans: 0, skin: 0 };
for (let i = 0; i < data.length; i += 3) {
  const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  const [h, s, v] = hsv(r, g, b);
  const px = (i / 3) % info.width, py = Math.floor(i / 3 / info.width);
  const grain = ((px * 7 + py * 13) % 11) / 11;   // a fixed speckle, not noise that swims
  if (h >= 14 && h <= 42 && s > 0.38 && v > 0.22 && v < 0.82) {
    // ginger/brown hair -> salt and pepper: mostly grey, some dark strands left
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    const grey = grain > 0.62 ? l * 0.7 : Math.min(255, l * 1.18 + 24);
    data[i] = grey * 1.02; data[i + 1] = grey; data[i + 2] = grey * 0.97;
    n.hair++;
  } else if (v < 0.3 && s < 0.5 && h > 60 && h < 200) {
    // the near-black green sweater -> a worn brown wool cardigan
    const l = v * 255;
    data[i] = Math.min(255, l * 1.3 + 34); data[i + 1] = Math.min(255, l * 1.12 + 27); data[i + 2] = Math.min(255, l * 0.92 + 20);
    n.sweater++;
  } else if (h > 195 && h < 235 && s > 0.25) {
    // denim -> grey slacks
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    data[i] = l * 0.95 + 14; data[i + 1] = l * 0.95 + 12; data[i + 2] = l * 0.92 + 10;
    n.jeans++;
  } else if ((h < 14 || h > 340) && s > 0.2 && v > 0.55) {
    // skin: a little less pink, a little more tired
    data[i] = r * 0.94; data[i + 1] = g * 0.95; data[i + 2] = b * 0.96;
    n.skin++;
  }
}
await sharp(data, { raw: info }).jpeg({ quality: 88 }).toFile(`${ROOT}public/models/people/father50.jpg`);
console.log('father50.jpg', n);
