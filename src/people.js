import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G, TAU, clamp, wrap, damp, dampAngle, pick, rand, dist } from './util.js';
import { Batch, puff } from './gfx.js';
import { groundH, collide, blockPos, WATER, blocked } from './world.js';
import { sfx } from './audio.js';
import { popup, bubble } from './hud.js';

// Alle mennesker tegnes med fire instansierte former. Skjelettet regnes ut her.
let caps, boxes, balls, cones, halos;
export function initPeople() {
  const m = () => new THREE.MeshLambertMaterial({ color: 0xffffff });
  const cap = new THREE.CapsuleGeometry(0.5, 2, 4, 10); cap.scale(1, 1 / 3, 1);
  caps = new Batch(cap, m(), 900); boxes = new Batch(new RoundedBoxGeometry(1, 1, 1, 2, 0.22), m(), 900);
  balls = new Batch(new THREE.SphereGeometry(0.5, 14, 10), m(), 700); cones = new Batch(new THREE.CylinderGeometry(0.32, 0.5, 1, 14), m(), 120);
  halos = new Batch(new THREE.TorusGeometry(0.2, 0.025, 6, 22).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.7) }), 120, false);
}
const cc = new Map(), col = (h) => { let c = cc.get(h); if (!c) cc.set(h, (c = new THREE.Color(h))); return c; };
const A = new THREE.Matrix4(), B = new THREE.Matrix4(), M = new THREE.Matrix4(), L = new THREE.Matrix4(), T = new THREE.Matrix4(), E = new THREE.Euler();
const put = (batch, base, x, y, z, sx, sy, sz, c, rx = 0) => { if (rx) { T.makeRotationX(rx); T.setPosition(x, y, z); } else T.makeTranslation(x, y, z); M.multiplyMatrices(base, T); L.makeScale(sx, sy, sz); M.multiply(L); batch.add(M, col(c)); };
function limb(root, x, y, z, rx, rz, l1, bend, l2, r1, r2, c1, c2, end, ce) {
  E.set(rx, 0, rz); T.makeRotationFromEuler(E); T.setPosition(x, y, z); A.multiplyMatrices(root, T);
  put(caps, A, 0, -l1 / 2, 0, r1 * 2, l1 + r1, r1 * 2, c1);
  T.makeRotationX(bend); T.setPosition(0, -l1, 0); A.multiply(T);
  put(caps, A, 0, -l2 / 2, 0, r2 * 2, l2 + r2, r2 * 2, c2);
  if (end === 'foot') put(boxes, A, 0, -l2 - 0.02, 0.06, 0.12, 0.1, 0.28, ce); else put(balls, A, 0, -l2 - 0.04, 0, 0.11, 0.13, 0.11, ce);
}
const root = new THREE.Matrix4(), qa = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();

export function drawPerson(p) {
  const k = p.look, t = G.t + p.seed, sp = Math.hypot(p.vx, p.vz), ph = p.phase;
  let legL = 0, legR = 0, kL = 0.05, kR = 0.05, aL = 0.05, aR = 0.05, eL = -0.2, eR = -0.2, zL = 0.12, zR = 0.12, bob = 0, lean = 0, tw = 0;
  if (p.pose === 'sit' && !(p.dance > 0)) { legL = legR = -1.45; kL = kR = 1.3; aL = aR = -1.1; eL = eR = -0.35; } else if (p.state === 'fall') { legL = Math.sin(t * 9) * 0.5; legR = -legL; aL = -2.4; aR = -2; zL = zR = 0.7; } else if (p.state === 'dance' || p.dance > 0) {
    const s = Math.sin(t * 9); aL = aR = -2.7 + s * 0.25; zL = zR = 0.35; eL = eR = -0.3 - s * 0.2; legL = s * 0.25; legR = -legL; kL = kR = 0.3 + s * 0.2; bob = Math.abs(s) * 0.12 - 0.04; tw = s * 0.25;
  } else if (!p.grounded && p.y > groundH(p.x, p.z) + 0.3) { legL = -0.7; legR = 0.3; kL = 1; kR = 0.7; aL = -1; aR = -0.8; zL = zR = 0.6; } else if (sp > 0.3) {
    const s = Math.sin(ph), c = Math.cos(ph), a = clamp(sp / 6, 0.35, 1); legL = -s * 0.85 * a; legR = s * 0.85 * a; kL = 0.15 + Math.max(0, c) * 1.3 * a; kR = 0.15 + Math.max(0, -c) * 1.3 * a; aL = s * 0.8 * a; aR = -s * 0.8 * a; eL = eR = -0.3 - a * 0.9; bob = Math.abs(c) * 0.07 * a; lean = a * a * 0.2; tw = s * 0.12 * a;
  } else { bob = Math.sin(t * 2) * 0.008; }
  if (p.aim > 0) { aR = -1.55 + (p.aimPitch || 0); eR = -0.05; zR = 0; if (p.aimBoth) { aL = -1.5; zL = -0.3; eL = -0.3; } }
  if (p.shout > 0) { aL = aR = -2.5; zL = zR = 0.6; eL = eR = -0.1; }
  E.set(0, p.h + tw * 0.3, 0); qa.setFromEuler(E); root.compose(pv.set(p.x, p.y + bob + (p.pose === 'sit' && !(p.dance > 0) ? -0.45 : 0), p.z), qa, sv.setScalar(k.size || 1));
  if (p.tilt) { T.makeRotationX(-p.tilt * Math.PI / 2); T.setPosition(0, p.tilt * 0.15, 0); root.multiply(T); }
  const pants = k.pants, shirt = k.shirt, skin = k.skin, robe = k.robe;
  limb(root, -0.1, 0.92, 0, legL, 0, 0.42, kL, 0.4, 0.085, 0.065, robe ? shirt : pants, pants, 'foot', k.shoes || 0x2a2622);
  limb(root, 0.1, 0.92, 0, legR, 0, 0.42, kR, 0.4, 0.085, 0.065, robe ? shirt : pants, pants, 'foot', k.shoes || 0x2a2622);
  E.set(lean, tw, 0); T.makeRotationFromEuler(E); T.setPosition(0, 0.92, 0); B.multiplyMatrices(root, T);
  put(boxes, B, 0, 0.0, 0, 0.32, 0.22, 0.2, robe ? shirt : pants); put(boxes, B, 0, 0.3, 0, 0.4, 0.52, 0.23, shirt);
  if (k.band) { put(boxes, B, 0, 0.44, 0, 0.415, 0.05, 0.242, k.band); put(boxes, B, 0, 0.36, 0, 0.415, 0.03, 0.242, k.band2 || k.band); }
  if (k.collar) put(boxes, B, 0, 0.55, 0.03, 0.17, 0.05, 0.19, k.collar);
  if (k.stole) for (const s of [-1, 1]) put(boxes, B, s * 0.09, 0.2, 0.125, 0.07, 0.66, 0.02, k.stole);
  if (robe && p.pose !== 'sit') put(cones, B, 0, -0.28, 0, 0.62 + Math.min(sp, 4) * 0.04, 0.72, 0.5 + Math.min(sp, 4) * 0.07, shirt);
  if (k.bag) put(boxes, B, 0, 0.3, -0.2, 0.32, 0.4, 0.16, k.bag);
  put(caps, B, 0, 0.58, 0, 0.12, 0.2, 0.12, skin);
  const nod = p.dance > 0 ? Math.sin(t * 9) * 0.06 : 0;
  put(balls, B, 0, 0.74 + nod * 0.3, 0.01, 0.27, 0.32, 0.29, skin); put(balls, B, 0, 0.72, 0.155, 0.045, 0.055, 0.05, skin);
  for (const s of [-1, 1]) { put(balls, B, s * 0.055, 0.765, 0.137, 0.042, 0.048, 0.03, 0xffffff); put(balls, B, s * 0.055, 0.765, 0.15, 0.022, 0.028, 0.02, 0x1c1410); }
  if (k.hair !== null) { put(balls, B, 0, 0.8, -0.03, 0.31, 0.27, 0.3, k.hair); if (k.long) put(boxes, B, 0, 0.66, -0.1, 0.27, 0.36, 0.13, k.hair); if (k.bun) put(balls, B, 0, 0.93, -0.08, 0.15, 0.15, 0.15, k.hair); }
  if (k.beard) put(balls, B, 0, 0.655, 0.07, 0.2, 0.16, 0.19, k.beard);
  if (k.lue) { put(balls, B, 0, 0.85, -0.01, 0.32, 0.24, 0.32, k.lue); put(balls, B, 0, 0.99, -0.01, 0.1, 0.1, 0.1, 0xffffff); }
  if (k.hat) { put(cones, B, 0, 0.89, 0, 0.46, 0.03, 0.46, k.hat); put(cones, B, 0, 0.96, 0, 0.28, 0.14, 0.28, k.hat); }
  if (k.mitra) { put(boxes, B, 0, 1.0, 0, 0.27, 0.32, 0.17, k.mitra); put(boxes, B, 0, 1.0, 0, 0.05, 0.33, 0.18, 0xffd23f); }
  if (k.shades) put(boxes, B, 0, 0.77, 0.15, 0.2, 0.055, 0.04, 0x111111);
  if (p.blessed || p.halo) put(halos, B, 0, 1.08 + Math.sin(t * 3) * 0.02, 0, 1, 1, 1, 0xffffff);
  const sl = k.sleeve ?? shirt;
  limb(root, -0.245, 1.44, lean * 0.5, aL, -zL, 0.29, eL, 0.25, 0.06, 0.048, shirt, sl, 'hand', skin);
  limb(root, 0.245, 1.44, lean * 0.5, aR, zR, 0.29, eR, 0.25, 0.06, 0.048, shirt, sl, 'hand', skin);
}
export const drawBall = (x, y, z, sx, sy, sz, c, r = 0) => { E.set(r, r * 0.7, 0); qa.setFromEuler(E); M.compose(pv.set(x, y, z), qa, sv.set(sx, sy, sz)); balls.add(M, col(c)); };
export const drawBox = (x, y, z, sx, sy, sz, c, r = 0, ry = 0) => { E.set(r, ry, 0); qa.setFromEuler(E); M.compose(pv.set(x, y, z), qa, sv.set(sx, sy, sz)); boxes.add(M, col(c)); };
export function flushPeople() { for (const b of [caps, boxes, balls, cones, halos]) b.flush(); }

const SKIN = [0xf2c9a5, 0xe8b48c, 0xf6d7bd, 0xc98d62, 0x8a5a3c, 0x5c3a28, 0xdba57c];
const HAIR = [0xe8cf8a, 0x3a2618, 0x7a4a26, 0x1c1614, 0xb8622e, 0x9a9a9a, 0xe9e4da];
export const LOOKS = {
  jonas: { skin: 0xf2c9a5, hair: 0xb8803a, beard: 0xa87434, shirt: 0x1f3557, band: 0xf2f2f2, band2: 0xd0303c, pants: 0x3a4150, shoes: 0x7a4a26 },
  lydia: { skin: 0xc98d62, hair: 0x2a1a14, long: true, shirt: 0xd8336f, band: 0xffd166, pants: 0x2b2d42, shoes: 0xf2f2f2, size: 0.96 },
  bodil: { skin: 0xf6d7bd, hair: 0xe9e4da, shirt: 0x7a2a8c, robe: true, stole: 0xffd23f, mitra: 0xf6f1e4, pants: 0x222222 },
  verge: { skin: 0xf2c9a5, hair: 0x3a2618, shirt: 0x17171c, robe: false, collar: 0xffffff, pants: 0x17171c, hat: 0x111114, shades: true },
  mammon: { skin: 0xe8b48c, hair: 0x1c1614, shirt: 0xd4a017, collar: 0xffffff, pants: 0x222222, shades: true, size: 1.08 },
  kor: { skin: 0xdba57c, hair: 0x3a2618, shirt: 0x2f5fb8, robe: true, stole: 0xffffff, pants: 0x222222 },
};
export function randomLook() {
  const cold = G.weather === 'snow', l = { skin: pick(SKIN), hair: pick(HAIR), shirt: pick([0xc0392b, 0x2d6a8f, 0x4f7f4a, 0xe0a83a, 0x7a5a9a, 0xe8e2d6, 0x30343c, 0xe07a9a, 0x2fa39a]), pants: pick([0x2b2d42, 0x3f4a5c, 0x6a5a48, 0x1e1e22, 0x8a8478]), size: rand(0.92, 1.06) };
  if (Math.random() < 0.45) l.long = true; if (Math.random() < 0.2) l.beard = l.hair; if (Math.random() < 0.35) { l.band = pick([0xffffff, 0xffd166, 0x222222]); }
  if (Math.random() < (cold ? 0.65 : 0.12)) l.lue = pick([0xc0392b, 0x1f3557, 0x2f6e4a, 0xe0a83a]); if (Math.random() < 0.15) l.bag = pick([0x4f7f4a, 0xc4652f, 0x2d3a55]); if (!cold && Math.random() < 0.3) l.sleeve = l.skin;
  return l;
}

export function makePerson(kind, x, z, look = randomLook()) {
  const p = { kind, x, z, y: groundH(x, z), h: rand(0, TAU), vx: 0, vz: 0, vy: 0, look, state: 'walk', phase: rand(0, 6), seed: rand(0, 99), tilt: 0, grounded: true, timer: 0, dance: 0, aim: 0, shout: 0, blessed: false, car: null, say: 0 };
  G.people.push(p); return p;
}
export const removePerson = (p) => { p.gone = true; const i = G.people.indexOf(p); if (i >= 0) G.people.splice(i, 1); };

const LINES = {
  bless: ['Halleluja!', 'Amen, bror!', 'Amen, søster!', 'Jeg føler meg som ny!', 'Æ e frelst!', 'Nå ble jeg varm i hjertet.', 'Takk, det trengte jeg!', 'Eg vart heilt sett ut!', 'Kan jeg bli med på smågruppe?', 'Jeg melder meg på kirkekaffe!'],
  hit: ['Au! Jeg tilgir deg.', 'Jeg vender det andre kinnet til …', 'Det er 30-sone, synder!', 'Jeg ber for deg. Og forsikringen din.', 'Oi! Var det et tegn?', 'Dette tar vi opp på årsmøtet!', 'Herre min hatt!'],
  bump: ['Unnskyld!', 'Oi, sorry!', 'Fred være med deg.', 'Gå i fred … litt lenger unna.', 'Hei hei!'],
  chat: ['Er det fritt parkeringssøndag?', 'Har du smakt svelene?', 'Mammon skal rive kirka, sier de …', 'Fint vær. Takk og pris.', 'Jeg har kollektivkort til himmelen.', 'Har du hørt orgelet i dag?', 'Køen til Arken er helt syk.'],
  verge: ['Stopp i presteskapets navn!', 'Har du betalt kollekt?!', 'Skriftemål, NÅ!', 'Dette går i menighetsbladet!', 'Vi har pratet med moren din!', 'Stans! Menighetsrådet!'],
};
export const line = (k) => pick(LINES[k]);

export function setSin(n, why) {
  const old = Math.floor(G.sin); G.sin = clamp(n, 0, 5);
  if (Math.floor(G.sin) > old) { G.sinTimer = 0; sfx('sin'); if (why) popup(why, '#ff6b6b'); }
}
export function bless(p, by = true) {
  if (p.state === 'fall' || p.car) return false;
  const first = !p.blessed; p.dance = p.kind === 'verge' ? 11 : 5; p.vx = p.vz = 0;
  for (let i = 0; i < 10; i++) puff(p.x, p.y + 1.2, p.z, { color: pick([0xffe08a, 0xffffff, 0xffa8d8]), vy: 2, spread: 3, life: 0.9, size: 0.2, size1: 0.02, glow: 1.6 });
  if (!first && p.kind !== 'verge') return false;
  if (p.kind === 'verge' && p.stun > 0) return false;
  p.blessed = true; p.stun = 11; bubble(p, line('bless'));
  if (by) { G.save.blessed++; const n = p.kind === 'verge' ? 25 : 10; addPoints(n); G.combo = G.t - (G.comboT || -9) < 4 ? (G.combo || 1) + 1 : 1; G.comboT = G.t; if (G.combo > 1 && G.combo % 5 === 0) { popup(`${G.combo}× VEKKELSE! +${G.combo * 5}`, '#ffd166'); addPoints(G.combo * 5, true); } if (G.onBless) G.onBless(p); }
  return true;
}
export function addPoints(n, quiet) { G.save.points += n; if (!quiet) popup(`+${n} nåde`, '#ffe08a'); }
export function knock(p, vx, vy, vz, byPlayer) {
  if (p.kind === 'duo' && p !== G.player) return;
  if (p.state === 'fall') return;
  p.state = 'fall'; p.timer = 1.6; p.vx = vx; p.vz = vz; p.vy = vy; p.grounded = false; p.dance = 0; sfx('bonk', p); if (p !== G.player) bubble(p, line('hit'));
  if (byPlayer) setSin(G.sin + (p.kind === 'verge' ? 0.8 : 0.45), 'SYND! Du skal ikke meie ned din neste');
}

// Bevegelse som er felles for alle til fots.
export function moveBody(p, dt, r = 0.32) {
  p.x += p.vx * dt; p.z += p.vz * dt; const c = collide(p, r, p.y);
  for (const o of G.cars) { // biler er harde
    if (Math.abs(o.x - p.x) > 4 || Math.abs(o.z - p.z) > 4 || p.y > o.y + 1.3) continue;
    const s = Math.sin(o.h), k = Math.cos(o.h), dx = p.x - o.x, dz = p.z - o.z, f = dx * s + dz * k, l = dx * k - dz * s, hx = o.T.W / 2 + r, hz = o.T.L / 2 + r;
    if (Math.abs(f) < hz && Math.abs(l) < hx) {
      const sp = Math.hypot(o.vx, o.vz), rel = o.vx * dx + o.vz * dz;
      if (G.kind && sp > 3 && rel > 0 && p.state !== 'fall') { // alle rekker å hoppe unna
        const e = Math.sign(l || 1), m = hx - Math.abs(l) + 0.35; p.x += k * e * m; p.z -= s * e * m; if (p.grounded) { p.vy = 5; p.grounded = false; } if (p !== G.player && !(p.hopT > G.t)) { p.hopT = G.t + 4; bubble(p, pick(['Hopp!', 'Oi! Fin bil!', 'Etter deg!', 'God tur!'])); } continue;
      }
      if (sp > 4 && rel > 0 && p.state !== 'fall') { const pl = o.driver === 'player'; if (!(p === G.player && G.safe > 0)) { knock(p, o.vx * 0.9, 3 + sp * 0.16, o.vz * 0.9, pl); if (p === G.player) G.hurt(sp * 1.6); } continue; }
      if (hx - Math.abs(l) < hz - Math.abs(f)) { const m = (hx - Math.abs(l)) * Math.sign(l || 1); p.x += k * m; p.z -= s * m; } else { const m = (hz - Math.abs(f)) * Math.sign(f || 1); p.x += s * m; p.z += k * m; }
    }
  }
  const g = groundH(p.x, p.z); p.vy -= 20 * dt; p.y += p.vy * dt;
  if (p.y <= g + (p.grounded ? 0.3 : 0)) { if (p.vy < -13 && p === G.player) G.hurt((-p.vy - 13) * 4); p.y = g; p.vy = 0; p.grounded = true; } else p.grounded = false;
  p.phase += Math.hypot(p.vx, p.vz) * dt * 1.75; return c;
}

const corner = (p) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][p.ci]; return { x: blockPos(p.bi) + s[0] * p.off, z: blockPos(p.bj) + s[1] * p.off }; };
function nextCorner(p) {
  const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][p.ci];
  if (Math.random() < 0.3) { // krysser veien til nabokvartalet
    if (Math.random() < 0.5) { const n = p.bi + s[0]; if (n >= 0 && n < 8) { p.bi = n; p.ci = [1, 0, 3, 2][p.ci]; return; } } else { const n = p.bj + s[1]; if (n >= 0 && n < 8) { p.bj = n; p.ci = [3, 2, 1, 0][p.ci]; return; } }
  }
  p.ci = (p.ci + p.dir + 4) % 4;
}
function spawnPed() {
  const f = G.focus;
  for (let t = 0; t < 12; t++) {
    const bi = clamp(Math.floor(f.x / 72 + 4 + rand(-1.7, 1.7)), 0, 7), bj = clamp(Math.floor(f.z / 72 + 4 + rand(-1.7, 1.7)), 0, 7), ci = Math.floor(rand(0, 4)), off = rand(25.4, 27.2), dir = Math.random() < 0.5 ? 1 : -1;
    const q = { bi, bj, ci, off }, b = corner(q); q.ci = (ci - dir + 4) % 4; const a = corner(q), k = Math.random(), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, d = Math.hypot(x - f.x, z - f.z);
    const c = G.camera, ahead = (x - c.position.x) * Math.sin(G.cam.yaw) + (z - c.position.z) * Math.cos(G.cam.yaw) > 0;
    if (d < (G.warm ? 12 : ahead ? 55 : 18) || d > 105 || blocked(x, z)) continue;
    Object.assign(makePerson('ped', x, z), { bi, bj, ci, off, dir, pace: rand(1.1, 1.7) }); return;
  }
}

export function updatePeople(dt) {
  const f = G.focus, want = G.settings.quality === 'low' ? 14 : G.touch ? 20 : 34;
  let peds = 0; for (const p of G.people) if (p.kind === 'ped') peds++;
  if (!G.inside && peds < want && Math.abs(f.x) < 340 && Math.abs(f.z) < 340) spawnPed();
  for (let i = G.people.length - 1; i >= 0; i--) {
    const p = G.people[i]; p.aim -= dt; p.shout -= dt; p.stun = (p.stun || 0) - dt; if (p.dance > 0) p.dance -= dt;
    if (p === G.player || p.car || p.fixed || (G.inside && p.kind !== 'duo')) continue;
    const d = dist(p, f);
    if ((p.kind === 'ped' || p.kind === 'verge') && d > 125) { G.people.splice(i, 1); continue; }
    if (p.state === 'fall') { p.tilt = damp(p.tilt, 1, 9, dt); if (p.grounded) { p.vx *= 0.92; p.vz *= 0.92; p.timer -= dt; } moveBody(p, dt); if (p.timer <= 0) { p.state = 'up'; } continue; }
    if (p.state === 'up') { p.tilt = damp(p.tilt, 0, 6, dt); p.vx = p.vz = 0; if (p.tilt < 0.04) { p.tilt = 0; p.state = p.base || 'walk'; if (p.kind === 'ped') p.scared = 4; } continue; }
    if (p.dance > 0) { p.vx = p.vz = 0; moveBody(p, dt); if (Math.random() < dt * 5) puff(p.x, p.y + 2, p.z, { color: pick([0xffe08a, 0xffa8d8]), vy: 1.4, spread: 1, life: 0.8, size: 0.14 }); continue; }
    let tx = null, tz, sp = 0;
    if (p.kind === 'ped') {
      const c = corner(p); tx = c.x; tz = c.z; sp = p.pace; if (Math.hypot(tx - p.x, tz - p.z) < 1.2) nextCorner(p);
      if (p.scared > 0) { p.scared -= dt; sp = 4; }
      const cr = G.car; if (cr && d < 12 && Math.hypot(cr.vx, cr.vz) > 9) { const s = Math.sin(cr.h), k = Math.cos(cr.h), dx = p.x - cr.x, dz = p.z - cr.z, fw = dx * s + dz * k, l = dx * k - dz * s; if (fw > 0 && Math.abs(l) < 2.6) { const g = Math.sign(l || 1); tx = p.x + k * g * 5; tz = p.z - s * g * 5; sp = 4.6; } }
      p.say -= dt; if (d < 4 && p.say <= 0 && Math.random() < dt * 0.25) { bubble(p, line('chat')); p.say = 20; }
      if (p.stuck > 1.6) { p.dir *= -1; nextCorner(p); p.stuck = 0; }
    } else if (p.kind === 'verge') {
      tx = f.x; tz = f.z; sp = 6.3; p.say -= dt; if (d < 16 && p.say <= 0) { bubble(p, line('verge')); p.say = rand(4, 9); }
      if (G.sin < 1 || p.blessed) { p.kind = 'ped'; adopt(p); continue; }
      if (G.sin >= 3 && d < 22 && d > 5 && (p.throwT = (p.throwT ?? 1) - dt) < 0) { p.throwT = rand(1.8, 3.2); p.aim = 0.4; G.throwBook(p); }
      if (d < 1.4) sp = 0;
    } else if (p.kind === 'duo') { // makkeren følger etter
      const o = G.player, m = dist(p, o); if (m > 40 && G.car) { p.car = G.car; p.pose = 'sit'; continue; } if (m > 40) { p.x = o.x - Math.sin(o.h) * 2; p.z = o.z - Math.cos(o.h) * 2; p.y = groundH(p.x, p.z); }
      if (m > 2.6) { tx = o.x; tz = o.z; sp = m > 6 ? 8 : m > 3.6 ? 5 : 2; }
    } else if (p.goal) { tx = p.goal.x; tz = p.goal.z; sp = p.goalSpeed || 3; if (Math.hypot(tx - p.x, tz - p.z) < (p.goalR || 1.2)) sp = 0; }
    let vx = 0, vz = 0;
    if (tx !== null && sp > 0) { const a = Math.atan2(tx - p.x, tz - p.z) + (p.dodge > 0 ? p.side * 1.2 : 0); vx = Math.sin(a) * sp; vz = Math.cos(a) * sp; p.h = dampAngle(p.h, a, 9, dt); } else if (p.face) p.h = dampAngle(p.h, Math.atan2(f.x - p.x, f.z - p.z), 5, dt);
    p.vx = damp(p.vx, vx, 10, dt); p.vz = damp(p.vz, vz, 10, dt); const ox = p.x, oz = p.z; moveBody(p, dt); p.dodge = (p.dodge || 0) - dt;
    if (sp > 0 && Math.hypot(p.x - ox, p.z - oz) < sp * dt * 0.3) { p.stuck = (p.stuck || 0) + dt; if (p.stuck > 0.35 && p.dodge <= 0) { p.dodge = 0.7; p.side = Math.random() < 0.5 ? 1 : -1; } } else p.stuck = Math.max(0, (p.stuck || 0) - dt);
    if (p.y < WATER - 1.3) { if (p.kind === 'ped' || p.kind === 'verge') G.people.splice(i, 1); }
  }
  // Folk skubber hverandre forsiktig unna.
  const P = G.people; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (a.car || b.car) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001 && Math.abs(a.y - b.y) < 1) { const m = (0.6 - d) / 2 / d; if (a !== G.player) { a.x -= dx * m; a.z -= dz * m; } if (b !== G.player) { b.x += dx * m; b.z += dz * m; } } }
}
export function adopt(p) { p.bi = clamp(Math.floor(p.x / 72 + 4), 0, 7); p.bj = clamp(Math.floor(p.z / 72 + 4), 0, 7); p.ci = Math.floor(rand(0, 4)); p.off = 26; p.dir = 1; p.pace = 1.4; p.base = 'walk'; }

export function renderPeople() {
  const c = G.camera.position, far = G.settings.quality === 'low' ? 80 : 135;
  for (const p of G.people) { if (p.hidden) continue; if (p.car) { if (!p.car.T.open) continue; } if (Math.hypot(p.x - c.x, p.z - c.z) < far) drawPerson(p); }
}
