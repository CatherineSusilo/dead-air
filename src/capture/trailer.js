// A scripted tour, about seventy seconds, driving the real game: an autopilot
// keeps the night alive while the script walks it down the record.

const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

const LOOK = {
  desk: [0, 0], vent: [0.85, 0.18], pipes: [-0.95, 0.02], door: [0.34, 0.02],
  glass: [-0.24, 0.03], deck: [-0.2, -0.16],
};
const face = (da, name) => da.look(...LOOK[name]);

export async function runTrailer(da) {
  await da.start({ mode: 'short', seed: 'TRAILER' });
  const card = (text, s = 4) => da.session.captions.card(text, s);

  face(da, 'desk');
  card('YOU RUN THE LAST BROADCAST OF A DEAD STATION', 5);
  await sleep(7);

  face(da, 'vent'); da.spawn('crawler');
  card('WHILE THE WALTZ PLAYS, THEY DANCE', 4);
  await sleep(7);

  da.setStage(2); face(da, 'pipes'); da.spawn('knocker');
  await sleep(7);

  da.setStage(3); face(da, 'door'); da.spawn('visitor');
  card('THE RECORD IS WEARING OUT', 4);
  await sleep(11);

  face(da, 'desk'); da.spawn('mimic');
  await sleep(8);

  da.setStage(4);
  da.duel(); face(da, 'glass');
  await sleep(13);

  da.session.start({ mode: 'short', seed: 'TRAILER-B' });
  await sleep(0.3);
  da.setStage(5); face(da, 'desk');
  await sleep(5);
  da.spawn('breather');
  await sleep(9);

  da.setStage(6);
  card('KEEP IT PLAYING UNTIL 6 AM', 4);
  await sleep(5);
  da.session.setAutopilot(false);
  face(da, 'door');
  da.die('visitor');
  await sleep(5);
  da.look(null);
}
