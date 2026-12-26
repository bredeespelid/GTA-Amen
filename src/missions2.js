// Oppdrag 7–12: veien fram mot julekonserten. Legges til i listen fra missions.js.
import * as THREE from 'three';
import { G, clamp, wrap, dist, pick, rand, damp, dampAngle } from './util.js';
import { tap } from './input.js';
import { PLACES, groundH, collide, doors } from './world.js';
import { LOOKS, randomLook, bless, adopt, removePerson } from './people.js';
import { removeCar, splash } from './cars.js';
import { shots } from './player.js';
import { popup, toast, big, bigOff, objective, prompt, bubble } from './hud.js';
import { sfx } from './audio.js';
import { puff } from './gfx.js';
import { rooms, enterRoom } from './interior.js';
import { cut, MONSEN } from './cutscene.js';
import { SCENES, drums } from './scenes.js';
import { HYMNS, LEVELS, startOrgan, organ } from './organ.js';
import { nyttDyr, dyrKlar } from './dyr.js';
import { MISSIONS, Fail, say, mark, unmark, go, wait, npc, car, key, setTime, setHour, onEnd, at, again, mem } from './missions.js';

const J = 'Jonas', L = 'Lydia', B = 'Biskop Bodil', M = 'Magnus', N = 'Noa';
const bodilPos = { x: -34, z: -13.6 }, NOA = { name: N, skin: 0xc98d62, hair: 0xe9e4da, beard: 0xe9e4da, shirt: 0x7a5a36, jacket: 0x2d5a4a, pants: 0x4a3a2a, lue: 0x1f3557, wide: 1.12 };
export const ROBE = { shirt: 0xf6f3ea, robe: true, gloves: undefined, pants: 0xf6f3ea, stole: 0x8fd8e8, jacket: undefined, skirt: undefined, vest: false, apron: undefined, silver: false, ruff: false, lue: undefined, scarf: undefined, bag: undefined, band: undefined, sleeve: undefined };
const fireKey = () => (G.touch ? 'Hold «Velsign»' : 'Hold venstre museknapp');

// ---------- Ting som bygges av enkle former og ryddes bort når oppdraget er over ----------
const SHAPE = { ball: new THREE.SphereGeometry(0.5, 14, 10), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14), cone: new THREE.ConeGeometry(0.5, 1, 14) }, mats = new Map();
const matOf = (c, glow) => { const k = c + (glow ? 'g' : ''); if (!mats.has(k)) mats.set(k, glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.8) }) : new THREE.MeshLambertMaterial({ color: c })); return mats.get(k); };
export const part = (g, s, c, x, y, z, sx, sy, sz, o = {}) => { const m = new THREE.Mesh(SHAPE[s], matOf(c, o.glow)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); m.castShadow = !o.glow; g.add(m); return m; };
export function thing(build) { const g = new THREE.Group(); g.rotation.order = 'YXZ'; build(g); G.scene.add(g); onEnd(() => G.scene.remove(g)); return g; }
const starShape = (g, s = 1) => { for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; part(g, 'cone', 0xffd23f, Math.sin(a) * 0.62 * s, Math.cos(a) * 0.62 * s, 0, 0.62 * s, 1.1 * s, 0.3 * s, { rz: -a, glow: true }); } part(g, 'ball', 0xffe89a, 0, 0, 0, 0.8 * s, 0.8 * s, 0.42 * s, { glow: true }); };
// Kjører fn hvert bilde ved siden av noe annet, også under samtaler.
export function* along(gen, fn) { while (true) { fn(); const r = gen.next(); if (r.done) return r.value; yield; } }
const spraying = (q) => { if (!G.spraying) return false; const p = G.player, d = dist(q, p); return d < 14 && Math.abs(wrap(Math.atan2(q.x - p.x, q.z - p.z) - G.cam.yaw)) < 0.2 + 0.7 / Math.max(d, 1); };
export const confetti = (x, y, z, n = 60) => { for (let i = 0; i < n; i++) puff(x, y, z, { color: pick([0xff5db1, 0xffc04d, 0x4fd8c4, 0xa98bff, 0x7cf57c]), vy: rand(2, 9), spread: 11, g: 6, life: 1.8, size: 0.24, size1: 0.16 }); };

// ---------- 7: Dåp på Solstranda ----------
function* baptism() {
  npc(LOOKS.bodil, bodilPos);
  if (at(0)) yield* cut(SCENES.planen);
  if (at(1)) yield* go(PLACES.beach, 'Kjør til Solstranda', { r: 10 });
  const S = [['Gunvor (91)', 'Jeg har ventet siden 1947. Bare trykk til!', { hair: 0xe9e4da, hs: 'bun', glasses: true }], ['Konfirmant Kevin', 'Er det kaldt? Det ser kaldt ut!', { hair: 0xe8cf8a, hs: 'short' }], ['Paraply-Per', 'Jeg er klar. Jeg tok bare med paraply. I tilfelle.', { hair: 0x7a4a26, beard: 0x7a4a26 }], ['Tvillingen To', 'Begge samtidig, takk!', { hair: 0x3a2618, hs: 'curly' }], ['Tvillingen Tre', 'Ellers blir det krangel om hvem som er eldst!', { hair: 0x3a2618, hs: 'curly' }]]
    .map(([name, line, look], i) => Object.assign(npc({ ...randomLook(), beard: undefined, glasses: false, ...ROBE, ...look }, { x: 142 + i * 4, z: 313 }, Math.PI), { name, line, pct: 0 }));
  const bodil = npc(LOOKS.bodil, { x: 147, z: 309 }, Math.PI);
  if (at(2)) { yield* go({ x: 150, z: 306 }, 'Gå ned til biskop Bodil på stranda', { r: 5, foot: true });
  yield* say([B, 'Regelen er enkel: Alt skal bli vått. Ansiktet også.'], [L, 'Hvor mye vann er det i kanonen?'], [B, 'Den fyller seg selv. Står du i fjorden, går det fortere.']); }
  G.weapon = 2; setTime(240); let n = 0; const brolly = thing((g) => { part(g, 'cyl', 0x444444, 0, 0, 0, 0.05, 1.5, 0.05); part(g, 'cone', 0xd8336f, 0, 0.75, 0, 2.3, 0.6, 2.3); }); brolly.visible = false;
  const per = S[2], hold = () => { brolly.visible = per.pct < 100 && !per.lost; brolly.position.set(per.x + Math.sin(per.h) * 0.55, per.y + 1.25, per.z + Math.cos(per.h) * 0.55); brolly.rotation.set(1.05, per.h, 0); };
  const wet = (q, k, dt) => { q.wet = 0; if (!spraying(q)) return; q.pct = Math.min(100, q.pct + dt * k); if (Math.random() < dt * 14) puff(q.x, q.y + rand(0.6, 1.8), q.z, { color: 0xdff4ff, vy: 2, spread: 4, g: 9, life: 0.5, size: 0.2 }); };
  const dunk = (q) => { splash(q.x, q.z); bless(q); q.halo = true; q.goal = { x: q.x, z: 312 }; q.goalSpeed = 3; };
  for (const [i, group] of [[S[0]], [S[1]], [S[2]], [S[3], S[4]]].entries()) {
    if (!at(3 + i)) { for (const q of group) { Object.assign(q, { pct: 100, done: true, halo: true, z: 312 }); n++; } continue; } if (again(3 + i)) setTime(60 + (4 - i) * 50);
    const spot = group[0] === per ? 320 : 324; group.forEach((q, i) => { q.home = { x: 150 + (group.length > 1 ? i * 7 - 3.5 : 0), z: spot }; q.goal = q.home; q.goalSpeed = 5; q.goalR = 0.8; });
    let t = 0, turn = 0, dir = 1; const m = mark(group[0], { r: 0, quiet: true, color: '#8fe3ff' }); bubble(group[0], group[0].line); if (group[1]) bubble(group[1], group[1].line);
    while (group.some((q) => q.pct < 100)) {
      hold(); const dt = G.dt, q = group.find((p) => p.pct < 100); t += dt; m.x = q.x; m.z = q.z; G.target = m;
      if (q === S[1] && t > 2.5 && (turn -= dt) < 0) { turn = rand(1.2, 2.2); dir = -dir; q.goal = { x: 150 + dir * rand(4, 9), z: rand(322, 325) }; q.goalSpeed = 3.6; if (Math.random() < 0.4) bubble(q, pick(['Vent litt!', 'Én, to … nei!', 'Kan vi ta det i morgen?'])); }
      if (q === per && t > 2.5) { // Paraplyen dekker framsiden. Kom fra siden eller bakfra.
        q.goal = null; q.face = false; q.h += clamp(wrap(Math.atan2(G.player.x - q.x, G.player.z - q.z) - q.h), -0.75 * dt, 0.75 * dt); const front = !q.lost && Math.abs(wrap(Math.atan2(G.player.x - q.x, G.player.z - q.z) - q.h)) < 1; if (front) { q.wet = 0; if (spraying(q) && !(q.say > 0)) { q.say = 3; bubble(q, 'Paraplyen virker! Prøv fra siden!'); } } else wet(q, 70, dt); q.say -= dt;
        if (t > 32 && !q.lost) { q.lost = true; popup('Vinden tok paraplyen. Vinden er på lag.', '#8fe3ff'); }
      } else for (const p of group) if (p.pct < 100) wet(p, 62, dt);
      for (const p of group) if (p.pct >= 100 && !p.done) { p.done = true; dunk(p); n++; popup(`${p.name} er døpt!`, '#8fe3ff'); }
      if (G.player.y < -0.4 && !G.spraying) G.water100 = Math.min(100, G.water100 + dt * 22);
      objective(`${fireKey()} og døp ${q.name}: ${Math.round(q.pct)} % våt (${n}/5)${q === per && !q.lost ? '. Gå rundt paraplyen' : ''}`); yield;
    }
    brolly.visible = false; unmark(m); yield* wait(1.4);
  }
  setTime(null); objective(''); at(7); const mm = npc(LOOKS.mammon, { x: 160, z: 309 }); mm.goal = { x: 152, z: 312 }; mm.goalSpeed = 3; mm.goalR = 1;
  yield* say([L, 'Fem av fem! Da er vi ferdige.'], [M, 'Vent.'], [J, 'Magnus?'], [M, 'Det var ikke for en venn.'], [J, 'Hva da?'], [M, 'Fjorden. Meldingen. Jeg vil begynne på nytt. Men diskré. Og ikke på dressen.'], [B, 'Alt, Magnus. Det er liksom regelen.']);
  setTime(120); mm.goal = { x: 150, z: 323 }; mm.pct = 0; const lines = ['Det der var bare ankelen.', 'Greit. Lommeboka også. Den kan svømme.', 'ALT! Ta alt!']; const mk = mark(mm, { r: 0, color: '#ffd23f' });
  for (let k = 0; k < 3; k++) { mm.pct = 0; while (mm.pct < 100) { mk.x = mm.x; mk.z = mm.z; G.target = mk; wet(mm, 58, G.dt); if (G.player.y < -0.4 && !G.spraying) G.water100 = Math.min(100, G.water100 + G.dt * 22); objective(`${fireKey()} og døp Magnus. Gullet er vannavstøtende: runde ${k + 1}/3, ${Math.round(mm.pct)} %`); yield; } bubble(mm, lines[k]); splash(mm.x, mm.z); if (k < 2) yield* wait(1); }
  unmark(mk); setTime(null); objective(''); sfx('amen'); dunk(mm); mm.look = MONSEN; confetti(mm.x, 1, mm.z); bodil.goal = { x: 147, z: 312 }; yield* wait(2.4);
  setHour(15.5); yield* cut(SCENES.torr);
}

// ---------- 8: Sauene ----------
const PEN = { x: 19, z: -50 }, HAGE = { x: 36, z: -36 };
const gammelSau = (wool) => () => { const g = new THREE.Group(); part(g, 'ball', wool, 0, 0.72, 0, 0.78, 0.7, 1.12); for (const [a, b, c] of [[0.2, 0.92, 0.2], [-0.2, 0.92, -0.1], [0.12, 0.95, -0.32], [-0.14, 0.93, 0.34], [0.3, 0.7, -0.05], [-0.3, 0.7, 0.1], [0, 0.78, -0.5]]) part(g, 'ball', wool, a, b, c, 0.42, 0.4, 0.42); part(g, 'ball', 0x3a322e, 0, 0.98, 0.66, 0.3, 0.32, 0.46); part(g, 'ball', wool, 0, 1.14, 0.54, 0.32, 0.22, 0.28); for (const s of [-1, 1]) { part(g, 'ball', 0x3a322e, s * 0.21, 1.04, 0.56, 0.24, 0.09, 0.12, { rz: -s * 0.4 }); part(g, 'ball', 0xffffff, s * 0.1, 1.04, 0.83, 0.08, 0.08, 0.05); part(g, 'ball', 0x111111, s * 0.1, 1.04, 0.86, 0.04, 0.05, 0.03); for (const f of [-1, 1]) part(g, 'cyl', 0x3a322e, s * 0.2, 0.22, f * 0.32, 0.11, 0.46, 0.11); }  return g; };
function sheep(x, z, tint, horn) {
  const o = { x, z, y: groundH(x, z), h: rand(0, 6), v: 0, t: 0, hop: 0, say: rand(1, 6) }, d = nyttDyr('sau', { skala: horn ? 1.2 : rand(1.08, 1.16), tint, horn, gammel: gammelSau(tint ? 0x4a4038 : 0xf4f0e6) }); o.g = d.g; o.d = d; thing((g) => g.add(d.g)); d.g.rotation.order = 'YXZ';
  o.draw = () => { d.v = o.v; d.hvile = !!o.baaret; d.g.position.set(o.x, o.y + (o.baaret || 0) + Math.max(0, Math.sin(o.hop * Math.PI)) * 1.3, o.z); d.g.rotation.set(o.hop > 0 ? -Math.cos(o.hop * Math.PI) * -0.35 : 0, o.h, 0); }; o.draw();
  return o;
}
function herd(s) {
  const dt = G.dt, p = G.player, dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1, px = PEN.x - s.x, pz = PEN.z - s.z, pd = Math.hypot(px, pz) || 1; let vx = 0, vz = 0, sp = 0; s.t -= dt; s.hop = Math.max(0, s.hop - dt * 1.6);
  if ((s.say -= dt) < 0) { s.say = rand(5, 12); if (d < 25) bubble(s, pick(['Bæ.', 'Bæææ!', 'Bæ?'])); }
  if (s.in) { if (s.t < 0) { s.t = rand(1, 4); s.dir = Math.random() < 0.5 ? null : rand(0, 6.28); } if (pd > 3) { vx = px / pd; vz = pz / pd; sp = 2; } else if (s.dir != null) { vx = Math.sin(s.dir); vz = Math.cos(s.dir); sp = 0.7; } } else {
    const scare = p.shout > 0.1 ? 13 : 7; if (d < scare && !p.car) { vx = dx / d; vz = dz / d; if ((vx * px + vz * pz) / pd > -0.25) { vx += (px / pd) * 0.9; vz += (pz / pd) * 0.9; } sp = p.shout > 0.1 ? 6 : 5.4 - d * 0.35; s.dir = Math.atan2(vx, vz); s.t = 0.6; } else { if (s.t < 0) { s.t = rand(1.5, 4); s.dir = Math.random() < 0.5 ? null : rand(0, 6.28); } if (s.dir != null) { vx = Math.sin(s.dir); vz = Math.cos(s.dir); sp = 0.8; } }
    const ex = s.x - HAGE.x, ez = s.z - HAGE.z; if (Math.abs(ex) > 23) vx -= Math.sign(ex) * 1.6; if (Math.abs(ez) > 23) vz -= Math.sign(ez) * 1.6;
  }
  const l = Math.hypot(vx, vz); if (l > 0.01 && sp) { const a = Math.atan2(vx, vz) + (s.side || 0); s.h = dampAngle(s.h, a, 7, dt); s.x += Math.sin(a) * sp * dt; s.z += Math.cos(a) * sp * dt; } s.v = l > 0.01 ? sp : 0;
  const hitWall = collide(s, 0.55); if (hitWall && sp > 1) s.side ||= Math.random() < 0.5 ? 0.9 : -0.9; else if (!hitWall) s.side = Math.abs(s.side || 0) < 0.05 ? 0 : s.side * (1 - Math.min(1, dt * 1.5)); s.y = groundH(s.x, s.z);
  if (!s.in && pd < 6) { s.in = true; s.hop = 1; s.h = Math.atan2(px, pz); s.x += (px / pd) * 1.5; s.z += (pz / pd) * 1.5; return true; } return false;
}
function* lost() {
  npc(LOOKS.bodil, bodilPos); dyrKlar('sau'); if (at(0)) yield* cut(SCENES.sauene);
  const S = [[46, -50], [50, -34], [46, -24], [28, -20]].map(([x, z]) => sheep(x, z)), penned = () => S.filter((s) => s.in).length;
  thing((g) => { g.position.set(PEN.x, 0.15, PEN.z); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, b = a + 6.283 / 32; part(g, 'cyl', 0x8a5a36, Math.sin(a) * 5, 0.45, Math.cos(a) * 5, 0.14, 0.95, 0.14); for (const y of [0.4, 0.75]) part(g, 'box', 0xa8744a, Math.sin(b) * 4.9, y, Math.cos(b) * 4.9, 1.95, 0.1, 0.06, { ry: b }); } part(g, 'box', 0xe0c060, 1.5, 0.2, -1.5, 1.6, 0.5, 1); });
  // Spilleren holdes utenfor gjerdet, sauene hopper over.
  const fence = () => { for (const p of G.duo) { if (p.car) continue; const d = dist(p, PEN); if (d < 5.5) { const a = d < 0.01 ? 0 : Math.atan2(p.x - PEN.x, p.z - PEN.z); p.x = PEN.x + Math.sin(a) * 5.5; p.z = PEN.z + Math.cos(a) * 5.5; } } };
  const flock = () => { fence(); for (const s of S) { if (herd(s)) { sfx('coin'); popup(pick(['Hopp! Ikke tell dem, da sovner du.', 'Inn i folden!', 'Bra, sau!']), '#ffffff'); } s.draw(); } };
  const pen = !at(1); if (pen) S.forEach((s, i) => Object.assign(s, { in: true, x: PEN.x - 2 + i * 1.3, z: PEN.z + (i % 2) }));
  if (!pen) yield* along(go({ x: 24, z: -36 }, 'Gå til Edens hage', { r: 8, foot: true }), flock); const m = mark(PEN, { r: 0, quiet: true, color: '#7cf57c' });
  while (penned() < 4) { flock(); const f = S.filter((s) => !s.in).sort((a, b) => dist(a, G.player) - dist(b, G.player))[0]; if (f) { f.color = '#ffffff'; G.target = f; } objective(`Gjet sauene inn i folden: ${penned()}/4. Gå bak dem${G.weapon === 0 ? ', eller rop Halleluja' : ''}`); yield; }
  G.target = null; objective(''); unmark(m); const r = sheep(261.5, -252, 0x5a4a3e, true); r.h = -Math.PI / 2; const both = () => { flock(); r.draw(); };
  if (!pen) yield* along(say([L, 'Fire. Det skulle være fem.'], [J, 'Fire av fem er et godt resultat.'], [L, 'Jonas. Det finnes en ganske kjent historie om akkurat dette.'], [J, 'Hva om han ikke vil bli funnet?'], [L, 'Han heter Ronny. Han står på det høyeste punktet i byen og roper.']), both);
  const free = at(2); if (free) yield* along(go(r, 'Finn Ronny på toppen av Himmelspretten', { r: 2.4, foot: true }), both);
  while (free && !(dist(G.player, r) < 3 && tap('use'))) { both(); G.target = r; objective('Ronny vil ikke gå. Han vil bæres'); if (dist(G.player, r) < 3) prompt(`${key('E', '«Bruk»:')} Løft Ronny opp på skuldrene`); yield; }
  G.target = null; objective(''); prompt(''); at(3); sfx('jump'); bubble(r, 'Bæ.'); let air = 0;
  const ride = () => { flock(); const p = G.player, c = G.car; r.v = 0; r.baaret = c ? 0.2 : 0.3; if (c) { r.x = c.x; r.z = c.z; r.y = c.y + c.T.H - 0.2; r.h = c.h; if (!c.grounded) air += G.dt; else { if (air > 0.7) { popup('Ronny vil hoppe igjen!', '#ffc04d'); bubble(r, 'BÆÆÆ!'); } air = 0; } } else { r.x = p.x - Math.sin(p.h) * 0.36; r.z = p.z - Math.cos(p.h) * 0.36; r.y = p.y + 0.95; r.h = p.h + Math.PI / 2; } r.draw(); if ((r.say -= G.dt) < 0) { r.say = rand(8, 14); bubble(r, c && Math.abs(c.f) > 25 ? pick(['Bæææææ!', 'Fortere!']) : 'Bæ.'); } };
  if (free) yield* along(say([J, 'Han er tyngre enn han ser ut.'], [L, 'Det er samvittigheten din. Kom, han kan ligge på biltaket.']), ride);
  yield* along(go({ x: PEN.x + 8, z: PEN.z + 3 }, 'Bær Ronny hjem til folden i Edens hage', { r: 4.5, foot: true, color: '#7cf57c' }), ride);
  Object.assign(r, { x: PEN.x + 2, z: PEN.z, in: true, hop: 1, y: 0.15, baaret: 0 }); S.push(r); sfx('hallelujah'); confetti(PEN.x, 2, PEN.z, 40);
  yield* along(wait(1.2), flock); yield* cut(SCENES.ull);
}

// ---------- 9: Kappløpet ----------
const LØYPE = [[0, 232], [0, 144], [144, 144], [144, -144], [0, -144], [0, -290], [0, -440]].map(([x, z]) => ({ x, z })), CUM = [0]; for (let i = 1; i < LØYPE.length; i++) CUM.push(CUM[i - 1] + dist(LØYPE[i], LØYPE[i - 1]));
const LEN = CUM.at(-1), onPath = (s) => { s = clamp(s, 0, LEN); let i = 1; while (i < CUM.length - 1 && CUM[i] < s) i++; const a = LØYPE[i - 1], b = LØYPE[i], k = (s - CUM[i - 1]) / (CUM[i] - CUM[i - 1]); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: Math.sign(Math.round(b.x - a.x)), dz: Math.sign(Math.round(b.z - a.z)) }; };
function* race() {
  npc(LOOKS.bodil, bodilPos); if (at(0)) { const m0 = npc(LOOKS.mammon, { x: -30.5, z: -11.5 }); yield* cut(SCENES.stjerna); removePerson(m0); }
  const k = car('kalv', 3.2, 232, Math.PI, { driver: 'rival', locked: true }); onEnd(() => { k.driver = null; k.thr = k.brk = k.str = 0; }); const spare = car('testament', -3.2, 246, Math.PI, { color: 0xa8182a });
  const clear = () => { const f = G.focus; for (const c of [...G.cars]) if (c.driver === 'npc' && dist(c, f) > 62) for (let i = 1; i < LØYPE.length; i++) { const a = LØYPE[i - 1], b = LØYPE[i]; if (c.x > Math.min(a.x, b.x) - 6 && c.x < Math.max(a.x, b.x) + 6 && c.z > Math.min(a.z, b.z) - 6 && c.z < Math.max(a.z, b.z) + 6) { removeCar(c); break; } } };
  const fresh = at(1); if (fresh) yield* go({ x: -3.2, z: 234 }, 'Møt Magnus på startstreken sør for sentrum', { r: 7 });
  const won = again(3); while (!won && (!G.car || dist(G.focus, { x: -3.2, z: 234 }) > 9 || Math.abs(G.car.f) > 2)) { clear(); G.target = G.car ? { x: -3.2, z: 234, color: '#ff5db1' } : spare; objective(G.car ? 'Stopp på startstreken' : 'Finn en bil. Den røde Testament S-en står klar'); yield; }
  const me = G.car || {}; if (at(2)) Object.assign(me, { x: -3.2, z: 232, h: Math.PI, vx: 0, vz: 0, yaw: 0 }); G.target = null; objective('');
  const still = () => { clear(); for (const c of [me, k]) { c.vx = c.vz = 0; c.yaw = 0; } k.hp = 100; k.thr = k.brk = 0; };
  if (fresh) yield* along(say([M, 'Kirkevergene har stengt gata for oss. Jeg har betalt i pepperkaker.'], [L, 'Følg de gule portene. Den siste biten går over Den smale vei.'], [M, 'Smal? Hvor smal?'], [J, 'Smalere enn en hekk.']), still);
  if (won) Object.assign(k, { x: 3.2, z: -432 }); else { for (const t of ['3', '2', '1']) { big(t, 'Klar …', 'pass'); sfx('ui'); yield* along(wait(0.9), still); } big('KJØR!', 'Pent, men fort', 'pass'); G.bigT = 1; sfx('honk'); me.hp = Math.max(me.hp, 100); }
  let g = won ? LØYPE.length : 1, s = 0, stuck = 0, rev = 0, chat = 6, sideT = 0; const gate = mark(LØYPE[1], { r: 14, color: '#ffd23f' }), flag = mark(k, { r: 0, quiet: true, color: '#ffc52e' }); const talk = (...t) => { chat = 9; popup(`Magnus: «${pick(t)}»`, '#ffd23f'); };
  while (g < LØYPE.length) {
    const dt = G.dt, f = G.focus; clear(); if (dist(f, LØYPE[g]) < (g === LØYPE.length - 1 ? 12 : 15)) { g++; if (g >= LØYPE.length) break; sfx('coin'); gate.x = LØYPE[g].x; gate.z = LØYPE[g].z; } G.target = gate;
    const mine = clamp(CUM[g] - dist(f, LØYPE[g]), CUM[g - 1], CUM[g]), lead = s - mine;
    // Magnus følger løypa, og tar det litt med ro når han leder.
    let q = onPath(s); s = Math.max(s, s + (k.x - q.x) * q.dx + (k.z - q.z) * q.dz); for (let i = 1; i < CUM.length - 1; i++) if (Math.abs(CUM[i] - s) < 14) { const c = LØYPE[i], o = onPath(CUM[i] + 1), l = (k.x - c.x) * o.dx + (k.z - c.z) * o.dz; if (l > 3 && l < 25 && Math.abs((k.x - c.x) * o.dz - (k.z - c.z) * o.dx) < 10) s = Math.max(s, CUM[i] + l); } q = onPath(s + 7 + Math.abs(k.f || 0) * 0.42); const a = wrap(Math.atan2(q.x - q.dz * 2.6 - k.x, q.z + q.dx * 2.6 - k.z) - k.h), next = CUM.find((c) => c > s + 1) - s, narrow = k.z < -284; let want = clamp(21 - lead * 0.22, 11, 30); if (next < 30 && !narrow && s < CUM[4]) want = Math.min(want, 11 + next * 0.25); if (narrow) want = Math.min(want, 12); if (Math.abs(a) > 0.6) want = Math.min(want, 8);
    k.str = clamp(-a * 2.2, -1, 1); const e = want - (k.f || 0); k.thr = clamp(e * 0.4, 0, 1); k.brk = e < -1.5 ? clamp(-e * 0.2, 0, 1) : 0; k.hp = 100; if (rev > 0) { rev -= dt; k.thr = 0; k.brk = 1; k.str = sideT; } else if (Math.abs(k.f || 0) < 1) { stuck += dt; if (stuck > 1.3) { stuck = 0; rev = 0.9; sideT = -Math.sign(k.str || 1); if (dist(k, f) > 45) { const o = onPath(s + 6); k.x = o.x; k.z = o.z; k.h = Math.atan2(o.dx, o.dz); rev = 0; } } } else stuck = Math.max(0, stuck - dt);
    flag.x = k.x; flag.z = k.z; if ((chat -= dt) < 0 && dist(k, f) < 60) { if (narrow) talk('Det er SMALT her! Lakken!', 'Hvem har bygd denne veien? Den er jo smal!', 'Kamelen hadde klart det bedre!'); else if (lead > 0) talk('Ser dere bakgluppen min?', 'De første skal bli de første!', 'Jeg vinner! Og jeg er ydmyk om det!'); else talk('Vent på meg! Nestekjærlighet!', 'De siste skal bli de første!', 'Jeg lar dere lede. Det er en gave!'); }
    objective(`${G.car ? `Port ${g}/${LØYPE.length - 1}` : 'Inn i bilen igjen!'}. Magnus ligger ${Math.abs(Math.round(lead))} m ${lead > 0 ? 'foran' : 'bak'}`); if (s > LEN - 8) throw new Fail('Magnus kom først. Nå synger han hele veien hjem'); yield;
  }
  unmark(gate); G.target = null; objective(''); at(3); sfx('win'); popup('Først i mål!', '#ffd23f'); confetti(G.focus.x, 2, G.focus.z); const brake = () => { k.thr = 0; k.brk = Math.abs(k.f || 0) > 0.6 ? 1 : 0; k.hp = 100; if (k.brk === 0) k.vx = k.vz = 0; };
  const star = thing((g2) => starShape(g2, 0.7)); let held = false; const show = () => { brake(); star.rotation.y += G.dt * 1.5; if (held) star.position.set(G.focus.x, G.focus.y + (G.car ? G.car.T.H + 0.9 : 2.6), G.focus.z); else star.position.set(0, groundH(0, -488.5) + 1.9, -488.5); };
  yield* along(go({ x: 0, z: -488.5 }, 'Gå opp til Stavkirken og hent julestjerna', { r: 2.4, foot: true, color: '#ffd23f' }), show); held = true; unmark(flag);
  setHour(19.7); yield* cut(SCENES.taggen);
}

// ---------- 10: Krybbemysteriet ----------
const HOUSE = { x: -54, z: 36.5 };
const CLUES = [
  { of: 'lue', key: 'remi', at: [3.6, 4.9], who: 'Kari i kassa', look: { skin: 0xe3ab82, hair: 0xb8622e, hs: 'pony', shirt: 0x123a8c, pants: 0x2b2d42 }, go: 'Kari i kassa på REMI 3:16 så noe. Gå inn', a: ['rød lue', 0xc0392b, 'Lua var RØD. Som en tomat på tilbud.'], b: ['grønn lue', 0x2f8a4e, 'Lua var GRØNN. Som en agurk på tilbud.'], intro: 'Dokka? Ja! Noen gikk forbi vinduet med et knøttlite knippe i armene.' },
  { of: 'jacket', key: 'mammon', at: [2.8, 2], who: 'Vekter Vidar', look: { ...LOOKS.verge, name: 'Vekter Vidar' }, go: 'Vekter Vidar i Mammon Tower har kamera. Gå inn', a: ['gul jakke', 0xf2c230, 'GUL jakke. Kameraet måtte ha solbriller.'], b: ['blå jakke', 0x2a62b8, 'BLÅ jakke. Blå som en mandag.'], intro: 'Jeg så på alle kameraene. Mest på det som viser vaffeljernet, men også Torget.' },
  { of: 'scarf', key: 'alder', at: [-1.9, -1.4], who: 'Fru Olsen', look: { skin: 0xeabb96, hair: 0xe9e4da, hs: 'bun', glasses: true, shirt: 0x7a5a9a, skirt: 0x4a3a5a, long2: true, pants: 0x4a3a5a, size: 0.92 }, go: 'Fru Olsen på Metusalem omsorgssenter sover aldri. Gå inn', a: ['hvitt skjerf', 0xffffff, 'Og et HVITT skjerf. Hjemmestrikket! Glattstrikk!'], b: ['uten skjerf', undefined, 'Og INGEN skjerf. I desember! Jeg fikk lyst til å ringe en mor.'], intro: 'Dirigenten! Endelig noen med gehør. Ja, jeg så vedkommende fra vinduet.' },
];
function* mystery() {
  npc(LOOKS.bodil, bodilPos); if (at(0)) yield* cut(SCENES.krybba);
  const doll = thing((g) => { part(g, 'ball', 0xeabb96, 0, 0.1, 0.32, 0.26, 0.26, 0.26); part(g, 'cyl', 0xd8336f, 0, 0.06, -0.05, 0.3, 0.6, 0.24, { rx: Math.PI / 2 }); part(g, 'cyl', 0xffe08a, 0, 0.1, 0.36, 0.46, 0.02, 0.46, { rx: 0.5, glow: true }); }); doll.visible = false;
  thing((g) => { g.position.set(HOUSE.x, 0.17, HOUSE.z); for (const z of [-1.9, 1.9]) for (const x of [-1.2, 1.2]) part(g, 'cyl', 0x6b4428, x, 1.2, z, 0.16, 2.4, 0.16); part(g, 'box', 0x7a4c2c, -1.25, 1.1, 0, 0.1, 2.2, 3.9); for (const s of [-1, 1]) part(g, 'box', 0xc9a54a, 0, 2.75, s * 1.1, 3.1, 0.14, 2.6, { rx: s * 0.42 }); part(g, 'box', 0xe0c060, 0, 0.05, 0, 2.6, 0.1, 3.8); part(g, 'box', 0x8a5a36, 0.3, 0.45, 0, 0.7, 0.35, 1.1); part(g, 'box', 0xf0d880, 0.3, 0.65, 0, 0.6, 0.1, 1); for (const s of [-1, 1]) part(g, 'box', 0x6b4428, 0.3, 0.2, s * 0.4, 0.8, 0.08, 0.1, { rz: s * 0.5 }); const st = new THREE.Group(); starShape(st, 0.45); st.position.set(1.2, 3.75, 0); st.rotation.y = Math.PI / 2; g.add(st); }); doll.position.set(HOUSE.x + 0.3, 0.86, HOUSE.z);
  if (at(1)) { yield* go({ x: HOUSE.x + 4, z: HOUSE.z }, 'Undersøk krybba på Torget', { r: 2.6, foot: true });
  yield* say([L, 'Tomt. Bare halm og en lapp: «Kommer straks tilbake.»'], [J, 'Høflig tyv.'], [L, 'Vi trenger vitner. Tre stykker, helst med briller.']); }
  const guilty = (mem().guilty ||= CLUES.map(() => Math.random() < 0.5)), found = [];
  for (const [i, c] of CLUES.entries()) {
    if (!at(2 + i)) { found.push((guilty[i] ? c.a : c.b)[0]); continue; }
    const d = doors.find((q) => q.key === c.key), r = rooms[d.id], w = npc({ ...c.look, name: c.who }, { x: r.x + c.at[0], z: r.z + c.at[1] }); w.y = 0; let m = null, on = null; const hint = found.length ? ` Spor: ${found.join(', ')}.` : '';
    while (true) {
      const here = G.inside?.key === c.key; w.hidden = !here; if (m === null || on !== here) { if (m) unmark(m); on = here; m = mark(here ? w : d, { r: 2.4 }); } w.h = dampAngle(w.h, Math.atan2(G.player.x - w.x, G.player.z - w.z), 6, G.dt); objective(here ? `Snakk med ${c.who}` : `${c.go}.${hint}`); if (here && dist(G.player, w) < 2.6) break; yield;
    }
    unmark(m); objective('');
    if (i === 2) { if (G.player.name !== L) { yield* say([c.who, 'Hysj. Jeg snakker bare med dirigenten. Hun har ordentlige sko.']); while (G.player.name !== L || dist(G.player, w) > 5) { const near = dist(G.player, w) < 5; objective('Bytt til Lydia, og snakk med fru Olsen'); if (G.player.name !== L && near) { prompt(`${key('E', '«Bruk»:')} Bytt til Lydia`); if (tap('use')) { G.active = 1 - G.active; G.player.state = 'idle'; sfx('ui'); } } if (!G.inside) throw new Fail('Fru Olsen sovnet mens dere var ute'); yield; } objective(''); } }
    const v = guilty[i] ? c.a : c.b; yield* say([c.who, c.intro], [c.who, v[2]]); found.push(v[0]); popup(`Spor ${i + 1}/3: ${v[0]}`, '#9dffb0'); sfx('coin');
  }
  // Seks mistenkte, der bare én stemmer med alle tre sporene.
  const flips = [[0], [1], [2], [0, 1], [1, 2]].map((f) => guilty.map((g, i) => (f.includes(i) ? !g : g))), all = [guilty, ...flips].sort(() => Math.random() - 0.5), names = ['Turid', 'Olav', 'Ingrid', 'Per-Arne', 'Synnøve', 'Kjell'];
  const S = all.map((t, i) => { const base = { skin: pick([0xe3ab82, 0xd99e72, 0x8a5a3c, 0xeabb96]), hair: pick([0xe8cf8a, 0x3a2618, 0x7a4a26]), hs: i % 2 ? 'short' : 'long', shirt: 0xe8e2d6, pants: 0x30343c }; CLUES.forEach((c, k) => (base[c.of] = (t[k] ? c.a : c.b)[1])); return Object.assign(npc(base, { x: -44.5, z: 29 + i * 3 }, -Math.PI / 2), { name: names[i], guilty: t === guilty }); });
  at(5); yield* go({ x: -49, z: 36.5 }, `Tilbake til Torget. Spor: ${found.join(', ')}`, { r: 4, foot: true }); yield* say([J, 'Seks stykker står rundt krybba og ser skyldige ut.'], [L, 'Det er bare nordmenn i kø. Finn den som passer med alle tre sporene.']);
  let miss = 0, who = null; const no = ['Meg? Jeg har bare en brunost på innsiden.', 'Nei, men nå fikk jeg dårlig samvittighet likevel.', 'Jeg har alibi. Jeg bakte.'];
  while (!who) { const q = S.filter((p) => !p.asked && dist(p, G.player) < 2.2).sort((a, b) => dist(a, G.player) - dist(b, G.player))[0]; objective(`Hvem har dokka? ${found.join(', ')}.${miss ? ` Bom: ${miss}/3` : ''}`); if (q && !G.car) { prompt(`${key('E', '«Bruk»:')} Spør ${q.name} pent`); if (tap('use')) { if (q.guilty) who = q; else { q.asked = true; miss++; sfx('bonk'); bubble(q, no[miss - 1]); q.goal = { x: q.x + 9, z: q.z }; q.goalSpeed = 2; if (miss >= 3) { yield* wait(2); throw new Fail('Dere spurte halve Torget. Nå er alle fornærmet'); } } } } yield; }
  objective(''); yield* say([who.name, 'Ja. Det var meg.'], [who.name, 'Han lå der i bare et laken. I desember! Jeg tok ham med hjem og strikket en genser.'], [J, 'Du … strikket genser til Jesusbarnet.'], [who.name, 'Med fletter. Han kan få den på nå, hvis dere hjelper meg.']);
  while (!(dist(G.player, HOUSE) < 3.4 && tap('use'))) { G.target = { ...HOUSE, color: '#ffd23f' }; objective('Legg dokka tilbake i krybba'); if (dist(G.player, HOUSE) < 3.4) prompt(`${key('E', '«Bruk»:')} Legg dokka i krybba`); yield; }
  G.target = null; objective(''); doll.visible = true; sfx('amen'); for (let i = 0; i < 40; i++) puff(HOUSE.x + 0.5, 1.4, HOUSE.z, { color: 0xffe08a, vy: 2.5, spread: 3, life: 1.4, size: 0.22, glow: 1.6 }); for (const q of S) q.dance = 4; yield* wait(1.6);
  yield* say([L, 'Så det var ikke tyveri. Det var omsorg uten kvittering.'], [who.name, 'Har dere sett hva sauene har på seg? Ingenting!'], [J, 'De har ull, ' + who.name + '.'], [who.name, 'Det sa du om Jesusbarnet også.']); setHour(22); yield* cut(SCENES.oslo);
}

// ---------- 11: Måkene på Arkebrygga ----------
const TABLE = { x: -144, z: 354 }, PLATES = 12;
const gammelMaake = () => { const g = new THREE.Group(); part(g, 'ball', 0xffffff, 0, 0, 0, 0.3, 0.28, 0.8); part(g, 'ball', 0xffffff, 0, 0.14, 0.4, 0.24, 0.24, 0.26); part(g, 'cone', 0xffa82e, 0, 0.12, 0.6, 0.09, 0.24, 0.09, { rx: Math.PI / 2 }); part(g, 'box', 0x9aa6b2, 0, 0.02, -0.48, 0.24, 0.04, 0.3); for (const s of [-1, 1]) { part(g, 'ball', 0x111111, s * 0.1, 0.18, 0.46, 0.05, 0.05, 0.05); const w = new THREE.Group(); part(w, 'box', 0xaab6c2, s * 0.4, 0, 0, 0.75, 0.04, 0.34); part(w, 'box', 0x2a2e36, s * 0.9, 0, -0.04, 0.3, 0.04, 0.22); g.add(w);  }  g.scale.setScalar(2.1); g.position.y = 0.7; return g; };
function gull(from) {
  const o = { x: TABLE.x + from[0], y: rand(9, 15), z: TABLE.z + from[1], h: 0, wet: 0, mode: 'in', flap: rand(0, 6), slag: 0, color: '#ffffff', vx: 0, vz: 0 };
  const d = nyttDyr('maake', { skala: 3.5, gammel: gammelMaake, pose: (ror) => { const u = o.sit || 0, k = o.slag * (1 - u); ror(0, -0.22 * u); ror(5, 0.2 * u); for (const [i, s] of [[12, 1], [16, -1]]) { ror(i, 0, s * 1.58 * u, s * (k - 0.1 * u)); ror(i + 1, 0, s * -0.22 * u, s * (Math.sin(o.flap - 0.9) * 0.5 * (1 - u))); ror(i + 2, 0, s * -0.1 * u, s * (Math.sin(o.flap - 1.5) * 0.3 * (1 - u))); } } });
  o.g = thing((g) => { d.g.position.y = -0.7; g.add(d.g); o.food = part(g, 'cyl', 0xe0a548, 0, -0.42, 1.15, 0.88, 0.12, 0.88); o.food.visible = false; });
  o.draw = () => { o.flap += G.dt * (o.mode === 'in' ? 9 : 12); o.slag = Math.sin(o.flap) * 0.6; o.sit = damp(o.sit || 0, o.mode === 'sit' ? 1 : 0, 6, G.dt); o.g.position.set(o.x, o.y, o.z); o.g.rotation.y = o.h; }; return o;
}
function* gulls() {
  dyrKlar('maake');
  npc(LOOKS.bodil, bodilPos); if (at(0)) yield* cut(SCENES.vaflene);
  const noa = npc(NOA, { x: -147, z: 351 }), plates = []; thing((g) => { g.position.set(TABLE.x, 0.2, TABLE.z); part(g, 'box', 0xffffff, 0, 0.85, 0, 5, 0.1, 1.5); part(g, 'box', 0xd8336f, 0, 0.7, 0, 5.04, 0.24, 1.54); for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) part(g, 'box', 0x8a5a36, s * 2.3, 0.4, z, 0.12, 0.8, 0.12); for (let i = 0; i < PLATES; i++) { const p = new THREE.Group(); part(p, 'cyl', 0xf4f4f4, 0, 0, 0, 0.55, 0.03, 0.55); for (let k = 0; k < 5; k++) part(p, 'cyl', 0xe0a548, Math.sin(k * 1.257) * 0.12, 0.07, Math.cos(k * 1.257) * 0.12, 0.24, 0.1, 0.24); p.position.set(-2.05 + (i % 6) * 0.82, 0.93, i < 6 ? -0.36 : 0.36); g.add(p); plates.push(p); } });
  if (at(1)) { yield* go({ x: -144, z: 346 }, 'Kjør til Arkebrygga og gå ut til Noa', { r: 4, foot: true });
  yield* say([N, 'Dere kom! Jeg har tolv tallerkener. Måkene har telt dem.'], [L, 'Hva liker de best?'], [N, 'Vafler. Men de tar den nærmeste. Kast en til dem i lufta, så er de fornøyde.'], [J, 'Så vi forsvarer vaflene … med vafler.'], [N, 'Eller spyl dem. De er vant til flom.']); }
  let left = Math.max(6, mem().plates ?? PLATES), fed = 0; const F = []; plates.forEach((p, i) => (p.visible = i < left)); G.save.waffles = Math.max(G.save.waffles, 40); G.weapon = 1;
  const happy = (o, why) => { o.mode = 'out'; o.food.visible = why === 'waffle'; o.away = Math.atan2(o.x - TABLE.x, o.z - TABLE.z) + rand(-0.5, 0.5); fed++; popup(why === 'waffle' ? pick(['Fornøyd måke!', 'Takk for maten!', 'Midt i nebbet!']) : why === 'wet' ? 'Døpt måke!' : 'Måka fikk se lyset!', '#9dffb0'); sfx('coin'); };
  const fly = () => {
    const dt = G.dt, p = G.player;
    // Vafler svinger litt mot måka du sikter på. Det går an å kalle det nåde.
    for (const s of shots) { if (s.type !== 'waffle' && s.type !== 'boom') continue; if (!s.gull && !s.seen) { s.seen = true; let b = null, bw = 0.6; for (const o of F) if (o.mode === 'in' && dist(o, p) < 48) { const a = Math.abs(wrap(Math.atan2(o.x - p.x, o.z - p.z) - G.cam.yaw)); if (a < bw) { bw = a; b = o; } } s.gull = b; } const o = s.gull; if (!o || o.mode !== 'in') continue; const dx = o.x - s.x, dy = o.y - s.y, dz = o.z - s.z, d = Math.hypot(dx, dy, dz) || 1; if (d < 1.7) { s.life = 0; if (s.type === 'boom') { for (const q of F) if (q.mode === 'in' && dist(q, o) < 16) happy(q, 'boom'); } else happy(o, 'waffle'); } else { s.vx = (dx / d) * 34; s.vy = (dy / d) * 34; s.vz = (dz / d) * 34; s.g = 0; } }
    for (const o of F) {
      if (o.mode === 'in') { const dx = TABLE.x - o.x, dz = TABLE.z - o.z, d = Math.hypot(dx, dz), pushed = p.shout > 0.5 && dist(o, p) < 13 ? -9 : 1; o.h = Math.atan2(dx, dz); o.x += (dx / d) * o.v * pushed * dt; o.z += (dz / d) * o.v * pushed * dt; const ty = 1.4 + clamp(d - 4, 0, 40) * 0.22; o.y += (ty - o.y) * Math.min(1, dt * 1.6); if (spraying(o)) { o.wet += dt; if (o.wet > 0.3) happy(o, 'wet'); } if (o.mode === 'in' && d < 1.2) { left--; plates[left].visible = false; o.mode = 'out'; o.food.visible = true; o.away = rand(0, 6.28); sfx('bonk'); popup(`Måka tok en tallerken! ${left} igjen`, '#ff9f9f'); } } else if (o.mode === 'out') { o.h = dampAngle(o.h, o.away, 4, dt); o.x += Math.sin(o.h) * 11 * dt; o.z += Math.cos(o.h) * 11 * dt; o.y += 4 * dt; if (o.y > 45) { o.mode = 'gone'; o.g.visible = false; } } o.draw();
    }
  };
  const waves = [['Fra vest!', 5, 6.5, 2, [-1]], ['Fra øst!', 7, 7.2, 1.7, [1]], ['Fra begge sider! Jul er jul!', 10, 8, 1.4, [-1, 1]]];
  for (const [w, [text, n, v, gap, sides]] of waves.entries()) {
    if (!at(2 + w)) continue; mem().plates = left;
    toast(`Bølge ${w + 1} av 3`, text, 2600); sfx('honk'); let out = 0, t = 1.6;
    while (out < n || F.some((o) => o.mode === 'in')) { fly(); if ((t -= G.dt) < 0 && out < n) { t = gap; const o = gull([sides[out % sides.length] * rand(40, 50), rand(-26, 14)]); o.v = v; F.push(o); out++; } if (left <= 0) throw new Fail('Måkene tok alt. De rapet, til og med'); if (G.save.waffles < 1) { G.save.waffles = 10; popup('Noa steker på spreng: +10 vafler', '#ffc04d'); } G.target = F.filter((o) => o.mode === 'in').sort((a, b) => dist(a, TABLE) - dist(b, TABLE))[0] || TABLE; objective(`Mett måkene før de når bordet. ${left}/${PLATES} tallerkener igjen`); yield; }
    yield* along(wait(1.5), fly);
  }
  G.target = null; objective(''); const duo = [gull([-22, -8]), gull([-22, -4])]; duo.forEach((o, i) => { o.mode = 'land'; o.goal = { x: TABLE.x + 0.4 + i * 1.3, y: 2.42, z: TABLE.z - 0.6 }; }); F.push(...duo);
  const land = () => { fly(); for (const o of duo) { const g = o.goal, dx = g.x - o.x, dy = g.y - 1.2 - o.y, dz = g.z - o.z, d = Math.hypot(dx, dy, dz); if (d < 0.15) { o.mode = 'sit'; o.y = g.y - 1.2; o.h = dampAngle(o.h, Math.atan2(G.player.x - o.x, G.player.z - o.z), 4, G.dt); } else { const s = Math.min(d, 9 * G.dt) / d; o.x += dx * s; o.y += dy * s; o.z += dz * s; o.h = Math.atan2(dx, dz); } } };
  yield* along(wait(2.6), land);
  yield* along(say([J, `Vi reddet ${left} av ${PLATES}.`], [L, 'Vent. Der kommer to til. De bare … står der.'], [N, 'Å. Det er Måke og Måke. De har stått på passasjerlista hele tiden.'], [J, 'Så de var invitert?'], [N, 'To av hvert slag. Jeg glemte bare å sende innkallingen.'], [L, 'Da får de sitte ved bordet, som alle andre.']), land); noa.dance = 4; yield* along(wait(1.6), land); setHour(21.6); yield* cut(SCENES.billetten);
}

// ---------- 12: Julekonserten ----------
const TOP = { x: -36, y: 25.3, z: 36 };
function* concert() {
  const bodil = npc(LOOKS.bodil, bodilPos); if (at(0)) { setHour(21.6); G.clock = 15.6; yield* cut(SCENES.julaften); G.save.booms += 3; }
  const star = thing((g) => starShape(g, 1.5)); star.visible = false; const SHOOT = { x: -44, z: 61 }, first = at(1);
  if (first) { yield* go(SHOOT, 'Gå til skyteplassen sør på Torget', { r: 3, foot: true }); G.weapon = 3; } let up = !first; const m = mark(TOP, { r: 0, color: '#ffd23f' });
  while (!up) {
    const p = G.player, near = dist(p, TOP), a = Math.abs(wrap(Math.atan2(TOP.x - p.x, TOP.z - p.z) - G.cam.yaw)); if (G.save.booms < 1) G.save.booms = 1; G.target = m;
    objective(near > 50 ? 'Gå tilbake til treet på Torget' : G.weapon !== 3 ? `Velg ${G.kind ? 'konfettikanonen' : 'Amen-bazookaen'}: ${G.touch ? '«Gave»' : 'tast 4'}` : `Sikt mot treet og skyt stjerna til topps. ${G.touch ? 'Trykk «Velsign»' : 'Venstre museknapp'}`);
    for (const s of [...shots]) { if (s.type !== 'boom') continue; if (!s.seen) { s.seen = true; s.star = a < 0.5 && near < 50; if (!s.star) popup('Bom! Prøv igjen, stjerna er tålmodig.', '#ff9f9f'); } if (!s.star) continue; const dx = TOP.x - s.x, dy = TOP.y + 1 - s.y, dz = TOP.z - s.z, d = Math.hypot(dx, dy, dz) || 1; s.vx = (dx / d) * 22; s.vy = (dy / d) * 22; s.vz = (dz / d) * 22; s.life = 1; star.visible = true; star.position.set(s.x, s.y, s.z); star.rotation.z += G.dt * 9; if (d < 3) { shots.splice(shots.indexOf(s), 1); up = true; } }
    yield;
  }
  unmark(m); objective(''); star.visible = true; star.position.set(TOP.x, TOP.y, TOP.z); star.rotation.z = 0; const shine = () => { star.rotation.y = G.t * 0.7; if (!G.inside && Math.random() < G.dt * 9) puff(TOP.x, TOP.y, TOP.z, { color: 0xffe08a, spread: 5, vy: -0.5, life: 1.8, size: 0.3, glow: 1.8 }); }; sfx('hallelujah'); G.flash = { x: TOP.x, z: TOP.z, t: 1.6 }; confetti(TOP.x, TOP.y, TOP.z, 120); G.clock = 16.33; at(2); popup('Stjerna er på plass!', '#ffd23f'); yield* along(wait(2), shine);
  // Lysprosesjon: folk du velsigner, tenner et lys og går etter deg.
  const flame = [], T = []; const join2 = (q) => { if (T.includes(q) || T.length >= 14 || q.kind === 'verge' || q.kind === 'flock' || q === bodil) return; q.kind = 'mission'; q.state = q.base = 'idle'; q.goal = null; T.push(q); flame.push(thing((g) => { part(g, 'cyl', 0xfff8e8, 0, 0, 0, 0.07, 0.34, 0.07); part(g, 'ball', 0xffa530, 0, 0.3, 0, 0.17, 0.3, 0.17, { glow: true }); })); popup(`Lys nummer ${T.length} er tent`, '#ffe08a'); };
  const C = [[-50, 56], [-24, 57], [-57, 42], [-14, 40], [-50, 32], [-22, 31], [-36, 45], [-34, 14]].map(([x, z]) => npc({ ...randomLook(), robe: false, ruff: undefined }, { x, z }, rand(0, 6), { want: true })); /* prester kan ikke velsignes, så de ville stoppet oppdraget */ G.onBless = join2; onEnd(() => { for (const q of T) if (!C.includes(q)) { q.kind = 'ped'; q.goal = null; q.hidden = false; q.state = 'walk'; adopt(q); } });
  const walk = () => { shine(); let i = 0; for (const q of T) { const o = i ? T[i - 1] : G.player, d = dist(q, o), f = flame[i]; q.goal = o; q.goalR = i % 2 ? 1.5 : 1.9; q.goalSpeed = d > 14 ? 11 : d > 4 ? 7.6 : 4; if (d > 70 && !G.inside) { q.x = o.x + 1; q.z = o.z + 1; q.y = groundH(q.x, q.z); } f.visible = !q.hidden; f.position.set(q.x + Math.sin(q.h) * 0.36 - Math.cos(q.h) * 0.2, q.y + 1.22, q.z + Math.cos(q.h) * 0.36 + Math.sin(q.h) * 0.2); i++; } };
  yield* along(say([J, 'Da mangler vi bare publikum.'], [L, 'Vi lager lysprosesjon. Velsign folk, så går de med oss til kirken.'], [J, 'Og klokka?'], [L, 'Den vet du like godt som jeg.']), walk); G.weapon = 0;
  const ms = C.map((q) => mark(q, { r: 0, quiet: true, color: '#ffe08a' })); while (T.length < 8) { walk(); C.forEach((q, i) => { if (T.includes(q)) { q.want = false; unmark(ms[i]); } else { ms[i].x = q.x; ms[i].z = q.z; } }); G.target = ms.filter((_, i) => !T.includes(C[i])).sort((a, b) => dist(a, G.focus) - dist(b, G.focus))[0]; objective(`Samle lysprosesjonen: ${T.length}/8. Rop Halleluja til folk på Torget`); yield; }
  ms.forEach(unmark); G.target = null; const door = doors.find((d) => d.key === 'church'), r = rooms.church, o = r.points.find((p) => p.label === 'Spill orgel'); yield* along(go(PLACES.church, 'Led lysprosesjonen til Allmennkirken', { r: 4, foot: true }), walk);
  yield* along(say([B, 'Så mange! Kom inn, kom inn. Det er plass til alle. Det er liksom hele greia vår.']), walk); G.clock = 16.87; yield* cut(SCENES.bussen); G.onBless = null; for (const q of T) q.hidden = true; flame.forEach((f) => (f.visible = false));
  // Inne: bussen går, klokka slår, og døra åpner seg. Etterpå er det Jonas som sitter ved orgelet.
  G.active = G.duo.findIndex((p) => p.name === J); enterRoom(door); G.clock = 17; yield* cut(SCENES.kommer);
  const kit = thing(drums); kit.position.set(r.x - 3.6, 0.16, -13);
  const choir = [0, 1, 2, 3, 4].map((i) => npc({ ...LOOKS.kor, hair: pick([0x3a2618, 0xe8cf8a, 0xb8622e]) }, { x: r.x - 6.6 + i * 1.15, z: -9 }, 0.3)), guests = [npc(MONSEN, { x: r.x - 3.6, z: -13.42 }, 0, { pose: 'sit', face: false }), npc(NOA, { x: r.x + 1.7, z: -10.2 })]; [...choir, ...guests].forEach((q) => (q.y = 0));
  let S = null, om = null, on = null; const old = o.fn, play = (lv) => () => { startOrgan(HYMNS[0], lv); if (!S?.done) S = organ.state; }; onEnd(() => (o.fn = old));
  o.fn = () => LEVELS.map((l, i) => ({ label: `Glade jul: ${l.name}`, sub: ['Rolig', 'Vanlig', 'Vilt'][i], fn: play(i) }));
  while (!S?.done) { shine(); const here = G.inside?.key === 'church'; if (on !== here) { if (om) unmark(om); on = here; om = mark(here ? o : door, { r: here ? 0 : 2 }); } objective(here ? (S ? 'Menigheten venter. Prøv «Glade jul» en gang til' : 'Sett deg ved orgelet og spill «Glade jul». De venter på deg') : 'Gå inn i kirken'); yield; }
  unmark(om); objective(''); o.fn = old; const a = S.hit / S.notes.length; sfx('hallelujah'); for (const q of [...choir, ...guests]) q.dance = 5; yield* wait(1.2);
  yield* say(a > 0.7 ? [B, 'Taket løftet seg! Bokstavelig. Vi må ringe noen om det.'] : a > 0.3 ? [B, 'Nydelig! Og de tonene som manglet, sang menigheten selv.'] : [B, 'Så modig spilt! Menigheten sang høyere enn noen gang. De måtte.'], [M, 'Jeg gråter ikke. Det er gullstøv.'], [L, 'Én til. Den vår.']); G.clock = 17.4; yield* cut(SCENES.konserten); G.clock = 18.6;
  if (G.inside) G.leaveRoom(); guests[0].pose = null; yield* cut(SCENES.slutten); [...choir, ...guests].forEach((q, i) => { q.x = i < 5 ? -45 + i * 1.5 : i === 5 ? -32 : -30.4; q.z = i < 5 ? -12.6 : -11; q.y = groundH(q.x, q.z); q.h = 0; q.face = false; }); T.forEach((q, i) => { q.hidden = false; q.x = -48 + (i % 7) * 3.6; q.z = i < 7 ? -4.5 : -7.2; q.y = groundH(q.x, q.z); q.state = 'idle'; q.goal = null; q.h = 0; q.face = false; });
  T.forEach((q) => (q.goal = null)); G.finale = { t: 0 }; G.cam.yaw = 0; G.cam.pitch = 0.02; const snow = () => { shine(); T.forEach((q, i) => { const f = flame[i]; f.visible = true; f.position.set(q.x + Math.sin(q.h) * 0.36, q.y + 1.25, q.z + Math.cos(q.h) * 0.36); }); if (G.weather !== 'snow') for (let i = 0; i < 4; i++) puff(G.player.x + rand(-22, 22), rand(8, 14), G.player.z + rand(-16, 30), { color: 0xffffff, vy: -2.4, spread: 0.8, life: 5, size: 0.16 }); };
  sfx('bell'); yield* along(wait(1.5), snow); yield* along(say([J, 'Hele byen er her. Til og med Birger.'], [B, 'Først reddet dere kirken. Så fylte dere den.'], [B, 'Gledelig jul, barna mine. Og fred på jorden. Særlig i parkeringshuset.']), snow);
  sfx('amen'); big('GLEDELIG JUL', 'Fra alle oss i Gospel Treenigheten Allmennkirke', 'pass'); for (let k = 0; k < 3; k++) { confetti(-50 + k * 14, 3, -5, 50); yield* along(wait(2), snow); } bigOff();
}

export const MORE = [
  { name: 'Full neddykking', desc: 'Døp fem personer i fjorden ved Solstranda. Ta med Dåpskanonen.', sub: 'Alt skal bli vått', kr: 600, pts: 200, play: baptism },
  { name: 'Den femte sauen', desc: 'Gjet sauene inn i folden i Edens hage, og finn den som mangler.', sub: 'Fire er ikke fem', kr: 700, pts: 250, play: lost },
  { name: 'Den smale vei', desc: 'Kjør om kapp med Magnus til Stavkirken, og hent julestjerna.', sub: 'De siste skal bli de første', kr: 900, pts: 300, play: race },
  { name: 'Krybbemysteriet', desc: 'Snakk med vitnene, samle spor og finn den som tok Jesusbarnet.', sub: 'Spør pent, det er alltid en grunn', kr: 800, pts: 300, play: mystery },
  { name: 'Måker i nød', desc: 'Måkene angriper julevaflene på Arkebrygga. Mett dem før de når bordet.', sub: 'To av hvert slag, og ti til', kr: 900, pts: 300, play: gulls },
  { name: 'Julekonserten', desc: 'Få stjerna på treet, led en lysprosesjon til kirken og spill «Glade jul» på orgelet.', sub: 'Alt er klart, bortsett fra alt', kr: 2412, pts: 600, play: concert },
];
MISSIONS.push(...MORE);
