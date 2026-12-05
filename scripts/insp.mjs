import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
const doc = await io.read('public/models/people/father_young.glb');
const root = doc.getRoot();
for (const a of root.listAnimations()) {
  const names = new Set(a.listChannels().map(c=>c.getTargetNode()?.getName()));
  console.log(a.getName(), '->', [...names].slice(0,6).join(','));
}
const sceneNodes = new Set();
const walk = (n) => { sceneNodes.add(n.getName()); n.listChildren().forEach(walk); };
root.listScenes()[0].listChildren().forEach(walk);
const miss = [...new Set(root.listAnimations().flatMap(a=>a.listChannels().map(c=>c.getTargetNode()?.getName())))].filter(n=>!sceneNodes.has(n));
console.log('targets not in scene:', miss);
