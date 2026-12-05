// Turns the state of the night into the room: dials, reels, lamps, the door,
// the grille, the glass, and how badly the picture is breaking up.

import * as THREE from 'three';
import { EV } from '../core/bus.js';
import { TUNER } from '../data/balance.js';
import { THREATS } from '../data/threats.js';
import { angleDiff } from '../sim/inputs.js';

const VENT = THREATS.crawler.bearing;

export function createSceneView({ camera, refs, studio, interactables, hotspots, lighting, postfx, handheld, dust, scene, settings }) {
  const ray = new THREE.Raycaster();
  ray.far = 5;
  const center = new THREE.Vector2(0, 0);
  const targets = [...Object.values(interactables), studio.pipes];
  const homeVent = refs.vent.position.clone();
  const homeDoor = refs.dpanel.position.x;
  const homeWheel = refs.wheel.rotation.z;

  const fx = { glitch: 0, shake: 0, ventT: 0, doorT: 0, rattle: 0, useT: 0, sighting: 0, sightingIn: 40, cue: [], insert: 0, duel: false };
  let t = 0;

  function typeOf(o) {
    while (o) { if (o.userData.type) return o.userData.type; o = o.parent; }
    return null;
  }

  function resetFigure() {
    const f = refs.figure;
    f.visible = false;
    f.scale.setScalar(1);
    f.position.set(0, 0, 0);
    f.rotation.set(0, 0, 0);
    f.userData.glow.userData.strength = 1.1;
    for (const m of f.userData.body) m.visible = true;
  }

  let warm = 0; // how lit the booth is
  function reset() {
    Object.assign(fx, { glitch: 0, shake: 0, ventT: 0, doorT: 0, rattle: 0, useT: 0, sighting: 0, sightingIn: 40, cue: [], insert: 0, duel: false });
    resetFigure();
    lighting.reset();
    refs.vent.position.copy(homeVent);
    refs.dpanel.position.x = homeDoor;
    refs.wheel.rotation.z = homeWheel;
    studio.caller.visible = false;
    studio.boothLight.intensity = 0;
    warm = 0;
    studio.boothWall.color.setHex(0x07090b);
    studio.workLight.intensity = 0;
    for (const s of studio.slots) s.visible = false;
    handheld.group.visible = true;
    handheld.show(false);
  }

  // eyes in the booth: never the body, never for long
  function sighting() {
    const f = refs.figure;
    for (const m of f.userData.body) m.visible = false;
    f.position.set(refs.window.x + 0.12, -0.1, -3.55);
    f.visible = true;
    fx.sighting = 1.4;
  }

  function on(e) {
    switch (e.type) {
      case EV.CUE:
        if (e.id === 'crawl') fx.ventT = e.pos === 3 ? 3.5 : 0.35;
        if (e.id === 'crawlerHit') { fx.glitch = 0.7; fx.shake = 0.4; }
        if (e.id === 'knock') fx.cue = e.beats.map((b) => t + 0.05 + b);
        if (e.id === 'step' && e.step >= 4) fx.doorT = 0.2;
        if (e.id === 'mimicHit') fx.glitch = 0.8;
        break;
      case EV.TELEGRAPH:
        if (e.kind === 'handle') fx.rattle = e.lead;
        break;
      case EV.DAMAGE: fx.glitch = Math.max(fx.glitch, 0.55); break;
      case EV.REPEL: if (e.threat === 'crawler') fx.ventT = 0.2; break;
      case EV.ACTION:
        fx.useT = 2.5;
        if (e.action === 'burst') fx.ventT = e.aimed ? 0.5 : fx.ventT;
        break;
      case EV.POWER_OUT: lighting.kill(); lighting.redAlert(false); break;
      case EV.DUEL_START: fx.duel = true; break;
      case EV.DUEL_END: fx.duel = false; studio.caller.visible = false; break;
      case EV.DUEL:
        if (e.kind === 'shot') {
          fx.insert = 0.6;
          if (e.live) { fx.glitch = e.target === 'player' ? 1 : 0.5; if (e.target === 'player') fx.shake = 0.5; }
        }
        break;
      case EV.WIN: lighting.revive(); break;
    }
  }

  function duelDeck(night) {
    const d = night.duel;
    if (!d) { for (const s of studio.slots) s.visible = false; return; }
    const reveal = d.s.phase === 'reveal';
    studio.slots.forEach((slot, i) => {
      const count = reveal ? d.s.loaded.total : d.s.deck.length;
      slot.visible = i < count;
      if (!slot.visible) return;
      // the mix is shown face up, then the reels go back unmarked
      const color = reveal ? (i < d.s.loaded.live ? 0xd0392a : 0xd8d2b8) : d.s.deck[i]?.knownBy.player ? (d.s.deck[i].live ? 0xd0392a : 0xd8d2b8) : 0x6a6248;
      slot.userData.label.material.color.setHex(color);
    });
  }

  function update(dt, night, { paused = false } = {}) {
    t += dt;
    const s = night?.s;
    const set = settings();
    lighting.setCalm(set.reducedFlashing);
    fx.glitch = Math.max(0, fx.glitch - dt * 1.4);
    fx.shake = Math.max(0, fx.shake - dt * 1.2);

    if (s && !paused) {
      const wear = 1 - s.fidelity / 100;
      postfx.setDamage(set.reducedFlashing ? wear * 0.5 : wear);
      const idle = Math.max(0, wear - 0.35) * 0.16;
      const g = Math.min(1, fx.glitch + idle);
      postfx.setGlitch(set.reducedFlashing ? Math.min(g, 0.08) : g);

      lighting.setDarkness(Math.min(0.75, (s.stage - 1) * 0.08 + wear * 0.2 + (fx.duel ? 0.35 : 0) + (night.threats.breather.holding() ? 0.45 : 0)));
      lighting.setStress(s.stage >= 4 ? 0.25 + (s.stage - 4) * 0.15 : s.noise > 68 ? 0.2 : 0);
      if (!s.powerOut) lighting.revive();

      // receiver and mic follow the sim
      const f = (s.freq - TUNER.min) / (TUNER.max - TUNER.min);
      refs.dial.rotation.y = f * Math.PI * 12;
      refs.fineKnob.rotation.y = s.freq * 22;
      refs.needle.position.x = 0.14 + (f - 0.5) * 0.28;
      refs.micPivot.rotation.y = Math.PI - (s.azimuth * Math.PI) / 180;

      const tape = night.tapes.s;
      const spin = tape.rec ? 5 : tape.playing > 0 ? 7 : 0.15;
      refs.reelL.rotation.y += spin * dt;
      refs.reelR.rotation.y += spin * dt;
      refs.recLed.material.color.setHex(tape.rec ? (Math.sin(t * 9) > -0.4 || set.reducedFlashing ? 0xff3020 : 0x5a1810) : 0x220505);

      // grille
      fx.ventT = Math.max(0, fx.ventT - dt);
      const atGrille = night.threats.crawler.atFinal();
      const rattle = atGrille || fx.ventT > 0 ? 1 : 0;
      refs.vent.position.set(homeVent.x + rattle * Math.random() * 0.02, homeVent.y + rattle * (Math.random() - 0.5) * 0.014, homeVent.z);

      // door
      const v = night.threats.visitor.s;
      fx.rattle = Math.max(0, fx.rattle - dt);
      fx.doorT = Math.max(0, fx.doorT - dt);
      const shaking = v.phase === 'rattle' || fx.rattle > 0 || fx.doorT > 0;
      refs.dpanel.position.x = homeDoor + (shaking ? (Math.random() - 0.5) * 0.016 : 0);
      const wheelTo = homeWheel + (s.bolted ? -2.2 : 0) + (shaking && !s.bolted ? Math.sin(t * 28) * 0.18 : 0);
      refs.wheel.rotation.z += (wheelTo - refs.wheel.rotation.z) * Math.min(1, dt * 14);
      const near = v.step >= 4;
      studio.strip.visible = !s.powerOut || v.step >= 5;
      studio.feet.forEach((m, i) => {
        m.visible = near;
        m.position.x = -1.5 + (i ? 0.13 : -0.13) + (v.step === 4 ? Math.sin(t * 1.3 + i) * 0.12 : 0);
      });
      lighting.redAlert(v.step >= 5 && !s.powerOut);

      // VU lamp breathes with the record and dims as it wears
      const glow = s.powerOut ? 0.04 : Math.max(0.04, s.fidelity / 100);
      const bounce = 0.85 + 0.15 * Math.sin(t * Math.PI * 1.5);
      studio.vuGlass.material.color.setRGB(glow * bounce, glow * 0.6 * bounce, glow * 0.18 * bounce);
      studio.vuLight.intensity = 1.1 * glow * bounce;
      studio.workLight.intensity = s.lamp ? 7 : 0;

      // cue light
      studio.cueGlass.visible = night.hasMod('cueLight');
      const lit = fx.cue.some((at) => t >= at && t < at + 0.16);
      studio.cueGlass.material.color.setHex(lit ? 0xff4030 : 0x2a0806);

      // the booth
      if (fx.duel && night.duel) {
        studio.caller.visible = true;
        studio.boothLight.intensity += (2.4 - studio.boothLight.intensity) * Math.min(1, dt * 2);
        warm = Math.min(1, warm + dt * 0.8);
        studio.caller.rotation.y = -0.12 + Math.sin(t * 0.6) * 0.07;
        studio.caller.position.y = 1.2 + Math.sin(t * 1.1) * 0.006;
        const turn = night.duel.s.turn === 'caller' && night.duel.s.phase === 'turn';
        studio.head.rotation.z = Math.sin(t * 0.43) * 0.12 + (turn ? 0.16 : 0);
        fx.insert = Math.max(0, fx.insert - dt);
        studio.handR.position.z = 0.2 + Math.sin(Math.min(1, fx.insert / 0.6) * Math.PI) * 0.14;
      } else {
        studio.boothLight.intensity = Math.max(0, studio.boothLight.intensity - dt * 4);
        warm = Math.max(0, warm - dt * 2);
        if (fx.sighting > 0 && (fx.sighting -= dt) <= 0) resetFigure();
        else if (s.stage >= 3 && s.phase === 'shift' && (fx.sightingIn -= dt) <= 0) {
          fx.sightingIn = 30 + Math.random() * 40;
          sighting();
        }
      }
      studio.boothWall.color.setRGB(0.027 + 0.2 * warm, 0.035 + 0.11 * warm, 0.043 + 0.035 * warm);
      duelDeck(night);

      // handheld console readouts
      fx.useT = Math.max(0, fx.useT - dt);
      const working = s.held.tune || s.held.rotate || s.held.feedback || tape.rec || night.threats.mimic.s.active;
      if (working) fx.useT = Math.max(fx.useT, 1.4);
      handheld.show(fx.useT > 0 && s.phase === 'shift');
      handheld.setFreq(s.freq);
      handheld.setSignal(Math.max(night.clarity(night.trueFreq()), night.clarity(night.mimicFreq())));
      // the mic meter rises when it points at something moving in the duct
      const heard = night.threats.crawler.s.pos > 0 && angleDiff(s.azimuth, VENT) <= night.aimWindow();
      handheld.setMic(s.azimuth, heard ? night.threats.crawler.s.pos / 3 : 0.05);
      handheld.setRec(tape.rec ? 'REC' : tape.playing > 0 ? 'PLAY' : 'IDLE', tape.rec ? `${Math.ceil(8 - tape.rec.t)}s` : '');
    }

    const clarity = night ? night.clarity(night.trueFreq()) : 0;
    refs.crtScreens[0].setMode(clarity > 0.6 ? 'sine' : 'noise');
    for (const c of refs.crtScreens) c.update();
    const fig = refs.figure, eyes = fig.userData.glow;
    eyes.intensity = fig.visible ? eyes.userData.strength : 0;
    if (fig.visible) eyes.position.set(fig.position.x, fig.position.y + 1.72, fig.position.z).add({ x: Math.sin(fig.rotation.y) * 0.15, y: 0, z: Math.cos(fig.rotation.y) * 0.15 });
    lighting.update(dt);
    dust.update(t);
    handheld.update(dt, t);
    postfx.setTime(t);
  }

  let vertexSnap = false;
  function setVertexSnap(on) {
    if (on === vertexSnap) return;
    vertexSnap = on;
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) {
        if (m.isShaderMaterial) continue;
        m.onBeforeCompile = on ? (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\n  gl_Position.xy = floor(gl_Position.xy / gl_Position.w * vec2(192.0, 120.0)) / vec2(192.0, 120.0) * gl_Position.w;');
        } : () => {};
        m.customProgramCacheKey = () => (on ? 'snap' : 'plain');
        m.needsUpdate = true;
      }
    });
  }

  return {
    on, update, reset, setVertexSnap,
    get shake() { return fx.shake; },
    set shake(v) { fx.shake = v; },
    glitch(v) { fx.glitch = Math.max(fx.glitch, v); },
    // what is under the crosshair
    pick() {
      ray.setFromCamera(center, camera);
      const hit = ray.intersectObjects(targets, true)[0];
      return hit ? typeOf(hit.object) : null;
    },
    highlight(type) {
      for (const [id, mats] of Object.entries(hotspots)) {
        const k = id === type ? 0.14 + Math.sin(t * 7) * 0.07 : 0;
        for (const m of mats) m.emissive.setRGB(k * 0.55, k, k * 0.5);
      }
    },
  };
}
