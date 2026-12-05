// rebuild father_young.glb: adult_rig.glb + father's clips, retargeted to scene bones
import { NodeIO } from '@gltf-transform/core';
import { copyToDocument, unpartition } from '@gltf-transform/functions';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);
const target = await io.read('public/models/people/adult_rig.glb');
const tRoot = target.getRoot();
const byName = new Map();
const walk = (n) => { byName.set(n.getName(), n); n.listChildren().forEach(walk); };
tRoot.listScenes()[0].listChildren().forEach(walk);
const src = await io.read('public/models/people/father.glb');
for (const a of src.getRoot().listAnimations()) {
  const map = copyToDocument(target, src, [a]);
  const clip = map.get(a);
  let remapped = 0;
  for (const ch of clip.listChannels()) {
    const tn = ch.getTargetNode();
    const real = tn && byName.get(tn.getName());
    if (real && real !== tn) { ch.setTargetNode(real); remapped++; }
  }
  console.log('merged', clip.getName(), 'retargeted', remapped, 'of', clip.listChannels().length);
}
await target.transform(unpartition());
await io.write('public/models/people/father_young.glb', target);
console.log('wrote father_young.glb');
