import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
for (const f of ['public/models/people/father_young.glb','public/models/people/father.glb']) {
  const doc = await io.read(f);
  const counts = new Map();
  const walk = (n, d=0) => { counts.set(n.getName(), (counts.get(n.getName())??0)+1); if(d<3) console.log(' '.repeat(d*2)+n.getName()); n.listChildren().forEach(c=>walk(c,d+1)); };
  console.log('===', f);
  doc.getRoot().listScenes()[0].listChildren().forEach(c=>walk(c));
  const dups = [...counts.entries()].filter(([k,v])=>v>1);
  console.log('dups:', dups.slice(0,10));
  console.log('skins:', doc.getRoot().listSkins().length, 'joints:', doc.getRoot().listSkins()[0]?.listJoints().length);
}
