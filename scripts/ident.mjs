import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
const doc = await io.read('public/models/people/father_young.glb');
const root = doc.getRoot();
const sceneNodes = new Set();
const walk = (n) => { sceneNodes.add(n); n.listChildren().forEach(walk); };
root.listScenes()[0].listChildren().forEach(walk);
const anim = root.listAnimations().find(a=>a.getName()==='rock');
const orphans = anim.listChannels().map(c=>c.getTargetNode()).filter(n=>n && !sceneNodes.has(n));
console.log('orphan targets:', orphans.length, 'of', anim.listChannels().length);
// where do skin joints live?
const skin = root.listSkins()[0];
const joints = new Set(skin.listJoints());
const animTargets = new Set(anim.listChannels().map(c=>c.getTargetNode()).filter(Boolean));
console.log('joints targeted by rock:', [...animTargets].filter(n=>joints.has(n)).length, 'of', joints.size);
// also check parents chain of a target
const t = [...animTargets][0];
let p = t, chain=[];
while(p){ chain.unshift(p.getName()); p = p.getParentNode?.(); }
console.log('chain:', chain.join(' > '));
