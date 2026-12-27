import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, clamp, wrap, damp, rand, pick, lerp } from './util.js';
import { Batch, Geo, puff, fx, snowy, canvasTex } from './gfx.js';
import { groundH, collide, hitProps, roadPos, blockPos, WATER, blocked, PLACES } from './world.js';
import { makePerson, setSin, line, LOOKS, CHASE, heat, chasers } from './people.js';
import { drawPerson } from './figure.js';
import { popup, bubble, toast } from './hud.js';
import { sfx } from './audio.js';
import { modell, modellKlar, lakkMat, glassMat as rute, lysU, påBil, initHjul, felg, flushHjul } from './bilmodell.js';
import { kuppel } from './pavemobil.js';
import { quality } from './shade.js';

// Hver modell beskrives av en sideprofil. Bilen peker mot +z.
export const TYPES = {
  valfart: { name: 'Valfart 240 Stasjonsvogn', L: 4.7, W: 1.78, belt: 0.92, H: 1.46, cab: [-2.15, -1.95, 0.35, 1.05], hood: 0.88, cols: [0x7a2f2a, 0x3f5f7d, 0xd8cfb8, 0x4f6a4a, 0x2f3a46], vmax: 34, acc: 9, grip: 5.2, mass: 1.2, box: true },
  frelsevogn: { name: 'Frelsevogn Type 316', L: 4.5, W: 1.86, belt: 1.12, H: 2.02, cab: [-2.12, -2.0, 1.75, 2.02], hood: 1.12, cols: [0x4aa3a0, 0xe07a3f, 0xd8a93a, 0x6d8fc4], vmax: 29, acc: 7, grip: 5, mass: 1.5, two: true },
  testament: { name: 'Testament S', L: 4.8, W: 1.92, belt: 0.86, H: 1.4, cab: [-2.05, -0.95, 0.35, 1.45], hood: 0.76, cols: [0xf2f4f6, 0x20242a, 0xa8182a, 0x5a6470], vmax: 46, acc: 17, grip: 6.4, mass: 1.6, ev: true },
  bobla: { name: 'Salig Boble', L: 3.9, W: 1.6, belt: 0.88, H: 1.44, cab: [-1.35, -0.75, 0.3, 0.72], hood: 0.8, cols: [0xffd166, 0x9ad0c2, 0xe8e2d0, 0xe07a9a], vmax: 28, acc: 7.5, grip: 5, mass: 0.9, round: true },
  buss: { name: 'Menighetsbussen', L: 7.6, W: 2.2, belt: 1.25, H: 2.75, cab: [-3.7, -3.65, 3.35, 3.7], hood: 1.25, cols: [0xf6f3ea], vmax: 27, acc: 6.5, grip: 5, mass: 3.2, r: 0.46, stripe: 0xd8336f, cross: true },
  lam: { name: 'Lam-borghini Agnus', L: 4.5, W: 2.02, belt: 0.7, H: 1.12, cab: [-1.5, -0.55, 0.15, 1.3], hood: 0.56, cols: [0xf7f4ee], vmax: 60, acc: 25, grip: 7.5, mass: 1.3, wing: true, ears: true },
  kalv: { name: 'Gullkalven V12', L: 5, W: 2.05, belt: 1.05, H: 1.72, cab: [-2.2, -1.9, 0.5, 1.25], hood: 1.02, cols: [0xffc52e], vmax: 40, acc: 15, grip: 6.6, mass: 2.4, horns: true, metal: 1, r: 0.42 },
  apostel: { name: 'Apostel GT 12', L: 4.9, W: 1.96, belt: 0.9, H: 1.32, cab: [-1.95, -1.05, 0.1, 0.8], hood: 0.86, cols: [0xb01822], vmax: 53, acc: 21, grip: 6, mass: 1.6, r: 0.39, scoop: true },
  noah: { name: 'Noah 4x4 Flomsikker', L: 5.3, W: 2.14, belt: 1.34, H: 2.12, cab: [-0.75, -0.55, 0.95, 1.4], hood: 1.3, cols: [0x2f6e4a], vmax: 38, acc: 14, grip: 6.4, mass: 2.6, r: 0.56, bed: true },
  seraf: { name: 'Seraf 777', L: 4.6, W: 2.08, belt: 0.68, H: 1.08, cab: [-1.75, -0.45, 0.4, 1.5], hood: 0.5, cols: [0x7ae0ff], vmax: 70, acc: 31, grip: 8.6, mass: 1.3, r: 0.37, wing: true, fins: true },
  nattbuss: { name: 'Nattbussen', L: 7.6, W: 2.2, belt: 1.25, H: 2.75, cab: [-3.7, -3.65, 3.35, 3.7], hood: 1.25, cols: [0x1d3f78], vmax: 27, acc: 6.5, grip: 5, mass: 3.2, r: 0.46 },
  verge: { name: 'Kirkevergens tjenestebil', L: 4.8, W: 1.86, belt: 0.92, H: 1.48, cab: [-2.1, -1.8, 0.4, 1.1], hood: 0.88, cols: [0x15161c], vmax: 41, acc: 14, grip: 6.2, mass: 1.5, stripe: 0xf6f3ea, siren: true },
  pave: { name: 'Pavemobilen', L: 3.9, W: 1.6, belt: 0.88, H: 1.96, cab: [-1.2, -0.95, 0.5, 0.75], hood: 0.8, cols: [0xf7f5ee], vmax: 42, acc: 15, grip: 6.4, mass: 1.2, round: true, kuppel: true, strek: 0xe0a92e },
};
const models = {}, paintMats = new Map(); let wheels, hubs, under, glassMat, lightMat, trimMat;
export function initCars() {
  glassMat = new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.06, metalness: 0.6 });
  trimMat = snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 0.85);
  lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  { // myk skygge rett under bilen, så den står på bakken også der sola og lampene ikke lager noen
    const g = new THREE.PlaneGeometry(1, 1, 8, 12).rotateX(-Math.PI / 2), P = g.attributes.position, a = new Float32Array(P.count * 4), k = (v) => { const q = Math.min(1, (0.5 - Math.abs(v)) / 0.17); return q * q * (3 - 2 * q); }; for (let i = 0; i < P.count; i++) a[i * 4 + 3] = k(P.getX(i)) * k(P.getZ(i)); g.setAttribute('color', new THREE.BufferAttribute(a, 4));
    under = new Batch(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.93, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 130, false); under.m.receiveShadow = false; under.m.renderOrder = -1;
  }
  wheels = new Batch(new THREE.CylinderGeometry(1, 1, 0.24, 18).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x16171a }), 260); wheels.m.userData.mirror = 2;
  const hub = new Geo(), pkt = (r, a, b = 0) => [0.13, Math.sin(a) * r - Math.cos(a) * b, Math.cos(a) * r + Math.sin(a) * b]; // enkel felg: ring, fem eiker og nav
  for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.2832, b = a + 0.4488; hub.quad(pkt(0.56, a), pkt(0.68, a), pkt(0.68, b), pkt(0.56, b), 0xc8ccd2); hub.quad([0.124, 0, 0], pkt(0.57, a).with(0, 0.124), pkt(0.57, b).with(0, 0.124), [0.124, 0, 0], 0x34363b); }
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832; hub.quad(pkt(0, a, 0.13), pkt(0.6, a, 0.085), pkt(0.6, a, -0.085), pkt(0, a, -0.13), 0xc8ccd2); }
  const hg = hub.build(), h2 = hg.clone().rotateY(Math.PI);
  hubs = new Batch(mergeGeometries([hg, h2]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 260, false);
  for (const k in TYPES) { const T = TYPES[k]; T.id = k; T.r ??= 0.36; T.wb = T.L * 0.29; models[k] = model(T); }
  initHjul(); initFolk();
}
const extrude = (pts, w, bev, arcs) => {
  const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach((p) => (p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p)));
  if (arcs) arcs(s); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelSize: bev * 0.6, bevelThickness: bev, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); return g;
};
function model(T) {
  const h = T.L / 2, b = T.belt, [c0, c1, c2, c3] = T.cab, wz = T.wb, ra = T.r + 0.07, y0 = 0.27;
  const body = T.round
    ? [[-h, 0.4], [-h - 0.02, 0.85, c0, b + 0.05], [c3, b], [h - 0.35, b, h, 0.45], [h, y0]]
    : [[-h, y0], [-h, b - 0.12], [-h + 0.1, b], [c0, b], [c3, b], [h - 0.35, T.hood], [h, T.hood - 0.2], [h, y0]];
  const paint = [extrude(body, T.W, 0.1, (s) => { s.lineTo(wz + ra, y0); s.absarc(wz, T.r, ra, -0.2, Math.PI + 0.2, false); s.lineTo(-wz + ra, y0); s.absarc(-wz, T.r, ra, -0.2, Math.PI + 0.2, false); s.lineTo(-h, y0); })];
  const cw = T.W - 0.22, gl = extrude([[c0, b - 0.03], [c1, T.H - 0.05], [c2, T.H - 0.05], [c3, b - 0.03]], cw, 0.09);
  paint.push(extrude([[c1 - 0.06, T.H - 0.09], [c1 + 0.12, T.H], [c2 - 0.12, T.H], [c2 + 0.08, T.H - 0.09]], cw + 0.03, 0.07));
  for (const s of [-1, 1]) { // stolper
    const pil = (za, zb, t) => { const g = new THREE.BoxGeometry(0.05, Math.hypot(zb - za, T.H - b) + 0.03, t); g.rotateX(Math.atan2(zb - za, T.H - b)); g.translate(s * (cw / 2 - 0.02), (b + T.H) / 2 - 0.03, (za + zb) / 2); return g.toNonIndexed(); };
    paint.push(pil(c0, c1, 0.12), pil(c3, c2, 0.07), pil((c0 + c3) / 2 - 0.1, (c1 + c2) / 2 - 0.05, 0.09)); if (T.L > 6) for (const k of [-2.4, -1.1, 1.4]) paint.push(pil(k, k, 0.09));
  }
  const t = new Geo(), l = new Geo(), W = T.W, H = h + 0.085; // karosseriet buler 6 cm ut, så støtfanger, skilt og lykter må stå utenfor det
  t.box(0, 0.3, H - 0.06, W - 0.1, 0.22, 0.14, 0x24262a); t.box(0, 0.3, -H + 0.06, W - 0.1, 0.22, 0.14, 0x24262a); t.box(0, 0.22, 0, W - 0.3, 0.12, T.L - 0.5, 0x101114, { bottom: true });
  t.box(0, 0.42, H + 0.01, 0.52, 0.12, 0.02, 0xf4f4f4); t.box(0, T.belt - 0.32, -H - 0.02, 0.52, 0.12, 0.04, 0xf4f4f4); for (const s of [-1, 1]) { t.box(s * (W / 2 + 0.06), b + 0.02, c3 - 0.2, 0.16, 0.13, 0.1, 0x1c1d20); t.box(s * (W / 2 + 0.005), b - 0.14, (c0 + c3) / 2 + 0.25, 0.03, 0.035, 0.16, 0x9a9da2); }
  if (!T.ev) t.box(0, T.hood - 0.3, H - 0.01, W * 0.42, 0.13, 0.04, 0x16171a);
  const hy = Math.max(0.5, T.hood - 0.29); for (const s of [-1, 1]) { l.box(s * (W / 2 - 0.3), hy, H - 0.035, 0.34, 0.13, 0.05, 0xfff2cc); l.box(s * (W / 2 - 0.27), b - 0.26, -H + 0.035, 0.3, 0.14, 0.05, 0xff1a22); }
  if (T.box) { t.box(0, T.H + 0.07, -0.75, 0.85, 0.3, 1.9, 0x2a2c30); for (const z of [-1.4, -0.1]) t.box(0, T.H, z, W - 0.4, 0.07, 0.07, 0x9a9da2); }
  if (T.two) for (const s of [-1, 1]) t.box(s * (W / 2 - 0.005), 0.78, 0, 0.04, 0.3, T.L * 0.93, 0xf6f3ea);
  if (T.stripe) for (const s of [-1, 1]) { t.box(s * (W / 2 + 0.0), b - 0.32, 0, 0.03, 0.2, T.L * 0.9, T.stripe); }
  if (T.cross) { l.box(0, T.H, 2.4, 0.14, 1.1, 0.14, 0xffe08a); l.box(0, T.H + 0.6, 2.4, 0.7, 0.14, 0.14, 0xffe08a); }
  if (T.wing) { for (const s of [-1, 1]) t.box(s * 0.7, 0.75, -h + 0.25, 0.06, 0.35, 0.2, 0x1c1d20); t.box(0, 1.08, -h + 0.2, W, 0.05, 0.42, 0x1c1d20); }
  if (T.ears) for (const s of [-1, 1]) { t.box(s * 0.62, T.H - 0.04, 0.0, 0.42, 0.1, 0.2, 0xf7f4ee); t.box(s * 0.64, T.H + 0.06, 0.0, 0.3, 0.02, 0.12, 0xffa8c0); }
  if (T.horns) for (const s of [-1, 1]) { t.cyl(s * 0.6, T.hood, h - 0.7, 0.12, 0.08, 0.3, 8, 0xf6f1e0); t.cyl(s * 0.68, T.hood + 0.28, h - 0.62, 0.08, 0, 0.42, 8, 0xf6f1e0); }
  if (T.scoop) { t.box(0, T.hood + 0.02, 1.45, 0.62, 0.13, 0.75, 0x16171a); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) t.cyl(s * (W / 2 - 0.02), 0.3, 0.35 - i * 0.22, 0.05, 0.05, 0.12, 8, 0xb8bcc2); t.box(0, b + 0.05, -h + 0.16, W - 0.2, 0.09, 0.24, 0x16171a); }
  if (T.bed) { t.box(0, b + 0.055, -1.75, W - 0.34, 0.03, 1.72, 0x15161a); for (const s of [-1, 1]) t.box(s * (W / 2 - 0.12), b + 0.05, -1.75, 0.1, 0.09, 1.8, 0x2a2c30); t.box(0, T.H + 0.06, -0.5, W - 0.5, 0.08, 0.12, 0x2a2c30); for (let i = -2; i < 3; i++) l.box(i * 0.3, T.H + 0.13, -0.5, 0.2, 0.15, 0.1, 0xfff2cc); t.box(0, 0.62, H + 0.08, W - 0.5, 0.5, 0.08, 0x2a2c30); for (const s of [-1, 1]) t.box(s * (W / 2 + 0.05), 0.42, 0.1, 0.16, 0.07, 1.9, 0x2a2c30); }
  if (T.fins) for (const s of [-1, 1]) { l.box(s * (W / 2 + 0.065), 0.42, 0, 0.02, 0.04, 1.6, 0xff9ad5); t.box(s * (W / 2 - 0.1), 0.3, h - 0.25, 0.3, 0.05, 0.5, 0x101114); }
  if (T.siren) t.box(0, T.H, -0.1, 1.1, 0.06, 0.28, 0x1c1d20);
  return { paint: mergeGeometries(paint.map((g) => { const q = g.index ? g.toNonIndexed() : g; return q; })), glass: gl, trim: t.build(), light: l.build() };
}
const FIN = { blank: [0.3, 0.25], metallic: [0.27, 0.78], matt: [0.85, 0.05], krom: [0.06, 1], perle: [0.16, 0.5] };
function paintMat(T, c, fin) { const k = T.id + c + (fin || ''), [ro, me] = FIN[fin] || [T.metal ? 0.18 : 0.3, T.metal ? 1 : 0.25]; if (!paintMats.has(k)) paintMats.set(k, fx(new THREE.MeshStandardMaterial({ color: c, roughness: ro, metalness: me }), { snow: 0.8, rim: 1 })); return paintMats.get(k); }

export function makeCar(type, x, z, h, o = {}) {
  const T = TYPES[type], m = models[type], g = new THREE.Group(), color = o.color ?? pick(T.cols);
  const add = (geo, mat, s) => { const q = new THREE.Mesh(geo, mat); q.castShadow = s; q.receiveShadow = s; g.add(q); };
  add(m.paint, paintMat(T, color), true); add(m.glass, glassMat, true); add(m.trim, trimMat, false); add(m.light, lightMat, false);
  const c = { T, type, g, color, x, z, y: groundH(x, z), h, vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, spin: 0, hp: 100, driver: null, ai: null, pitch: 0, roll: 0, grounded: true, air: 0, stuck: 0, thr: 0, brk: 0, str: 0, hand: false, ...o };
  if (T.siren) { c.sir = [0xb06cff, 0xffffff].map((k, i) => { const q = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.13, 0.24, 3, 0.05), new THREE.MeshBasicMaterial({ color: k })); q.position.set(i ? 0.3 : -0.3, T.H + 0.14, -0.1); g.add(q); return q; }); }
  c.enkel = g.children.slice(0, 4); if (o.mod) setMod(c, o.mod); g.rotation.order = 'YXZ'; g.userData.mirror = 1; G.scene.add(g); G.cars.push(c); sync(c); return c;
}
// ---------- Ombygde biler ----------
// mod: { paint, fin, rim, stripe, wing, roof, glow, motor, tank, grip }. Delene bygges etter målene til bilen.
// Høyden på taket, panseret og bakluka: fra modellen når den er hentet, ellers fra målene.
const høyde = (T, z, ute) => { const p = T.mål?.[ute ? 'side' : 'topp'], u = ((z + T.L / 2) / T.L) * 40, i = clamp(Math.floor(u), 0, 39); return p ? lerp(p[i], p[i + 1], clamp(u - i, 0, 1)) : z > T.cab[0] && z < T.cab[3] ? T.H : z < 0 ? T.belt : T.hood; };
const extras = new Map(), glowMats = new Map(); let glowTex = null;
export const MOTOR = [1, 1.12, 1.25, 1.4], TANK = [3.4, 4.8, 6.6], GRIP = [0, 1.1, 2.4];
function extra(T, m) {
  const key = [T.id, T.mål ? 1 : m.stripe || 0, m.wing || 0, m.roof || '', !!T.mål].join(); if (extras.has(key)) return extras.get(key);
  const t = new Geo(), l = new Geo(), h = T.L / 2, b = T.mål ? høyde(T, -h + 0.2, true) - 0.05 : T.belt, W = T.W, [c0, c1, c2, c3] = T.cab, H = høyde(T, (c1 + c2) / 2);
  if (m.stripe && !T.mål) { // to striper som følger profilen over panser, tak og bakluke
    const P = T.round ? [[-h - 0.02, 0.85, c0, b + 0.05, -h, 0.4], [c3, b, 0, 0, 0, 0], [h - 0.35, b, h, 0.45, 0, 0]] : null, run = (L) => { for (let i = 0; i < L.length - 1; i++) { const [z0, y0] = L[i], [z1, y1] = L[i + 1]; for (const s of [-1, 1]) t.quad([s * 0.2 - 0.09, y0, z0], [s * 0.2 + 0.09, y0, z0], [s * 0.2 + 0.09, y1, z1], [s * 0.2 - 0.09, y1, z1], m.stripe); } }, o = 0.07;
    if (P) { const Q = []; for (let i = 0; i <= 8; i++) { const a = i / 8, u = 1 - a, x0 = h - 0.35, z = u * u * c3 + 2 * u * a * (x0) + a * a * h, y = u * u * b + 2 * u * a * b + a * a * 0.45; Q.unshift([z + o * a * 0.9, y + o * (1 - a * 0.4)]); } run(Q); } else { run([[h + 0.075, T.hood - 0.2], [h - 0.33, T.hood + o], [c3 + 0.05, b + o]]); run([[c0 - 0.02, b + o], [-h + 0.1, b + o], [-h - 0.07, b - 0.12]]); }
    run([[c2 - 0.05, H + 0.05], [c1 + 0.05, H + 0.05]]);
  }
  const back = -h + 0.22, dk = 0x1a1b1f; if (m.wing === 1) { t.box(0, b + 0.05, back - 0.05, W - 0.14, 0.1, 0.26, dk); t.box(0, b + 0.14, back - 0.14, W - 0.14, 0.05, 0.1, dk); } if (m.wing === 2) { for (const s of [-1, 1]) { t.box(s * W * 0.32, b, back, 0.06, 0.5, 0.22, dk); t.box(s * (W / 2 + 0.02), b + 0.4, back - 0.02, 0.04, 0.26, 0.52, dk); } t.box(0, b + 0.48, back - 0.02, W, 0.05, 0.44, dk); }
  if (m.wing === 3) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = c0 * 0.4 - i * 0.2, x = s * (W / 2 + 0.05), y = b - 0.15, L2 = 0.95 - i * 0.09; t.quad([x, y, z], [x, y, z - 0.2], [x + s * L2 * 0.62, y + L2 * 0.8, z - 0.42 - i * 0.06], [x + s * L2 * 0.72, y + L2 * 0.9, z - 0.2 - i * 0.05], i % 2 ? 0xffffff : 0xe8ecf6); t.quad([x + s * L2 * 0.72, y + L2 * 0.9, z - 0.2 - i * 0.05], [x + s * L2 * 0.62, y + L2 * 0.8, z - 0.42 - i * 0.06], [x, y, z - 0.2], [x, y, z], 0xf4f6fb); }
  const zr = (c1 + c2) / 2; if (m.roof === 'kors') { l.box(0, H, zr, 0.1, 0.8, 0.1, 0xffe08a); l.box(0, H + 0.46, zr, 0.5, 0.1, 0.1, 0xffe08a); } if (m.roof === 'boks') { t.box(0, H + 0.09, zr, 0.8, 0.28, Math.min(1.7, c2 - c1 + 0.5), 0x24262b); for (const s of [-0.4, 0.4]) t.box(0, H + 0.02, zr + s, W - 0.4, 0.06, 0.07, 0x9a9da2); } if (m.roof === 'lys') { t.box(0, H + 0.03, c2 - 0.15, W * 0.62, 0.07, 0.1, 0x1a1b1f); for (let i = -2; i < 3; i++) l.box(i * W * 0.12, H + 0.09, c2 - 0.12, W * 0.1, 0.14, 0.09, 0xfff2cc); }
  if (m.roof === 'glorie') for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; l.box(Math.sin(a) * 0.36, H + 0.42, zr + Math.cos(a) * 0.36, 0.11, 0.05, 0.11, 0xffe08a); }
  const r = [t.i.length ? t.build() : null, l.i.length ? l.build() : null]; extras.set(key, r); return r;
}
export function setMod(c, m) {
  const T = c.T, g = c.g; c.mod = m; for (const o of c.xtra || []) g.remove(o); c.xtra = []; const add = (geo, mat, s) => { const q = new THREE.Mesh(geo, mat); q.castShadow = q.receiveShadow = s; g.add(q); c.xtra.push(q); };
  c.color = m.paint ?? c.color; c.enkel[0].material = paintMat(T, c.color, m.fin); c.lk = null; const [t, l] = extra(T, m); if (t) add(t, trimMat, true); if (l) add(l, lightMat, false);
  if (m.glow) { glowTex ||= canvasTex(64, 64, (x) => { const q = x.createRadialGradient(32, 32, 6, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.55, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }); if (!glowMats.has(m.glow)) glowMats.set(m.glow, new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(m.glow).multiplyScalar(1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); add(new THREE.PlaneGeometry(T.W + 2, T.L + 1.8).rotateX(-Math.PI / 2).translate(0, 0.07, 0), glowMats.get(m.glow), false); }
  c.boost = MOTOR[m.motor || 0]; c.tank = TANK[m.tank || 0]; c.grip = GRIP[m.grip || 0]; c.rimC = m.rim ? new THREE.Color(m.rim) : null; return c;
}
// Biler som bare stilles ut (bilsalongen). De tegnes, men er ikke med i trafikken.
export const show = [];
export function showCar(type, x, y, z, h, mod) { const c = makeCar(type, x, z, h, { mod, color: mod?.paint }); G.cars.pop(); c.y = y; sync(c); show.push(c); return c; }
export function unshow(c) { const i = show.indexOf(c); if (i >= 0) show.splice(i, 1); removeCar(c); }
// Pinsenitro: ild fra eksosrørene
export function flames(c, dt) {
  const s = Math.sin(c.h), k = Math.cos(c.h); c.fl = (c.fl || 0) + dt * 190; while (c.fl > 1) { c.fl--; const e = Math.random() < 0.5 ? 1 : -1, w = c.T.W * 0.3 * e, j = Math.random(), b = c.T.L / 2 + 0.1 + j * 0.75, blue = j < 0.45, back = 4 + Math.random() * 5; puff(c.x - s * b + k * w, c.y + 0.34, c.z - k * b - s * w, { vx: c.vx - s * back, vy: c.vy + 0.3, vz: c.vz - k * back, spread: 0.7, color: blue ? 0x58a8ff : 0xff8a2a, glow: blue ? 3.2 : 2.6, alpha: 0.85, life: blue ? 0.07 : 0.13, size: 0.36 - j * 0.2, size1: 0.05 }); }
}
// ---------- Realistiske modeller ----------
// Alle bilene får den lette utgaven så snart den er hentet. De som er nær kamera får den detaljerte, med ruter man ser inn gjennom.
function pynt(T) { // det som gjør modellen til vår bil: horn, ører, kors, blålys og slikt
  return (m) => {
    if (T.kuppel) kuppel(m); T.mål = m.meta; T.lampY = m.meta.lampe || T.lampY; const t = new Geo(), l = new Geo(), h = T.L / 2, W = T.W, y = (z, u) => høyde(T, z, u), dk = 0x141518;
    const F = [], form = (g, c) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); F.push(g); };
    if (T.box) { const z = -0.85, H = y(z, true); for (const e of [-1.45, -0.25]) t.box(0, H + 0.01, e, W - 0.42, 0.045, 0.06, 0x9a9da2); const g = new RoundedBoxGeometry(0.84, 0.32, 1.95, 4, 0.11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getZ(i) + 0.975) / 1.95, k = p.getY(i) > 0 ? 1 - 0.42 * u * u * u : 1; p.setY(i, p.getY(i) * k); p.setX(i, p.getX(i) * (1 - 0.1 * u * u)); } g.computeVertexNormals(); form(g.translate(0, H + 0.2, z), 0x202226); form(new RoundedBoxGeometry(0.855, 0.022, 1.93, 1, 0.01).translate(0, H + 0.17, z), 0x0c0d0f); }
    if (T.stripe && T.siren) for (const s of [-1, 1]) t.box(s * (W / 2 + 0.045), 0.62, 0.02, 0.012, 0.12, 2.0, T.stripe);
    if (T.cross) { const z = 2.4, H = y(z); l.box(0, H - 0.05, z, 0.14, 1.15, 0.14, 0xffe08a); l.box(0, H + 0.6, z, 0.7, 0.14, 0.14, 0xffe08a); }
    if (T.ears) for (const s of [-1, 1]) { const z = -0.1, H = y(z, true), ut = (g, c, dy) => form(g.rotateZ(-s * 0.3).translate(s * 0.72, H + dy, z), c); ut(new THREE.SphereGeometry(1, 18, 12).scale(0.25, 0.05, 0.115), 0xb9b2a6, 0.03); ut(new THREE.SphereGeometry(1, 16, 10).scale(0.18, 0.03, 0.07), 0xc9788e, 0.06); }
    if (T.horns) for (const s of [-1, 1]) { const z = h - 0.8, H = y(z, true), c = new THREE.CatmullRomCurve3([[0.5, -0.04, 0], [0.62, 0.05, 0.02], [0.74, 0.17, 0.06], [0.76, 0.33, 0.13], [0.68, 0.47, 0.2]].map((q) => new THREE.Vector3(q[0] * s, H + q[1], z + q[2]))), g = new THREE.TubeGeometry(c, 20, 0.075, 12), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 13) / 20, m = c.getPointAt(u); v.fromBufferAttribute(p, i).sub(m).multiplyScalar(1.02 - 0.95 * u ** 0.8).add(m); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); form(g, 0xefe3c2); form(new THREE.SphereGeometry(0.095, 16, 8).scale(1, 0.4, 1).translate(0.5 * s, H, z), 0x8a5a12); }
    if (T.scoop) { const z = 1.25, H = y(z), g = new RoundedBoxGeometry(0.6, 0.2, 0.85, 4, 0.06), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) * (0.25 + 0.75 * ((p.getZ(i) + 0.425) / 0.85))); g.computeVertexNormals(); form(g.rotateX(0.05).translate(0, H + 0.02, z), 0x17181b); form(new THREE.BoxGeometry(0.46, 0.07, 0.02).translate(0, H + 0.035, z + 0.425), 0x020203); for (const s of [-1, 1]) form(new THREE.CapsuleGeometry(0.05, 1.75, 4, 12).rotateX(Math.PI / 2).translate(s * (W / 2 - 0.04), 0.2, 0), 0xc4c8ce); }
    if (T.bed) { const z = -0.55, H = y(z - 0.1, true); t.box(0, H + 0.02, z + 0.6, W - 0.8, 0.06, 0.08, dk); for (let i = -2; i < 3; i++) { t.cyl(i * 0.28, H + 0.06, z + 0.6, 0.1, 0.1, 0.14, 12, dk); l.box(i * 0.28, H + 0.075, z + 0.69, 0.15, 0.11, 0.02, 0xfff2cc); } }
    if (T.fins) for (const s of [-1, 1]) l.box(s * (W / 2 + 0.01), 0.24, 0, 0.03, 0.025, 1.5, 0xff9ad5);
    if (T.siren) t.box(0, y(-0.1), -0.1, 1.15, 0.05, 0.28, dk);
    if (t.i.length) F.push(t.build()); if (F.length) påBil(m, F, [0, 0, T.scoop ? 0.22 : 0.42, T.scoop ? 0.6 : 0.1]); if (l.i.length) påBil(m, [l.build()], [0, 1, 0.3, 0]);
  };
}
const cp = new THREE.Vector3();
// Klar til å vises? Begynner å hente modellen hvis den ikke er det.
export const bilKlar = (type) => [0, 1].map((n) => modellKlar(type, n, pynt(TYPES[type]))).every(Boolean); // begge hentes med en gang
function modeller(c, ute) { // ute: bilen står utstilt
  const T = c.T, lett = modell(c.type, 0, pynt(T)); if (!lett) return; const hi = quality().lv > 0, k = Math.tan((G.camera.fov / 2) * 0.01745) / 0.6; cp.set(c.x, c.y, c.z); const d = cp.distanceTo(G.camera.position) * k, R = hi ? 25 : 13, vil = c.film || ute || d < (c.nær ? R * 1.2 : R), full = c.film || ute || d < R * 1.6 ? modell(c.type, 1, pynt(T)) : null, nær = vil && !!full;
  if (!c.kar) { for (const q of c.enkel) c.g.remove(q); const ny = (m, s) => { const q = new THREE.Mesh(lett.kropp, m); q.castShadow = s; q.receiveShadow = true; c.g.add(q); return q; }; c.kar = ny(null, true); c.rute = ny(rute(), false); c.rute.visible = false; c.nær = null; c.lk = null; if (c.sir) c.sir.forEach((q) => (q.position.y = høyde(T, -0.1) + 0.12)); if (c.mod) setMod(c, c.mod); }
  if (c.nær !== nær || c.lk !== hi) { c.nær = nær; c.lk = hi; const m = nær ? full : lett; c.kar.geometry = m.kropp; c.kar.material = lakkMat(m.map, c.color, c.mod?.fin, c.mod?.stripe || T.strek, T.metal); c.rute.visible = !!m.glass; if (m.glass) c.rute.geometry = m.glass; }
}
// Folk i bilene, sett gjennom rutene: overkropp og armer, hode og hender, og hår. Ett tegnekall for hver del, for alle biler.
let sitte; const SETE = { pave: [0.27, 0.66, -0.36], frelsevogn: [0.38, 0.86, 1], bobla: [0.32, 0.46, 0], buss: [0.62, 1.3, 2.55], nattbuss: [0.62, 1.32, 2.5] },  SKJORTE = [0x6a3a3a, 0x3a5a7a, 0x4a6a4a, 0xb8a888, 0x33363e, 0x8a5a86], HUD = [0xeabb96, 0xd9a077, 0x9a6844, 0xe3ab82], HÅR = [0x2a1a14, 0x6a4426, 0xb8803a, 0x9a9690, 0x17120f], farge = new THREE.Color();
function initFolk() {
  const slå = (L) => mergeGeometries(L.map((g) => { g.deleteAttribute('uv'); return g; })), arm = (s) => [new THREE.CapsuleGeometry(0.055, 0.2, 3, 8).rotateX(0.55).translate(s * 0.23, 0.36, 0.06), new THREE.CapsuleGeometry(0.045, 0.2, 3, 8).rotateX(1.25).rotateY(-s * 0.35).translate(s * 0.2, 0.27, 0.26)];
  const del = [[new THREE.CapsuleGeometry(0.17, 0.26, 4, 12).scale(1.12, 1, 0.72).rotateX(-0.12).translate(0, 0.3, 0), ...arm(1), ...arm(-1)], [new THREE.SphereGeometry(0.105, 14, 10).scale(0.9, 1.18, 1).translate(0, 0.72, 0.02), new THREE.CylinderGeometry(0.052, 0.06, 0.12, 8).translate(0, 0.59, -0.01), new THREE.SphereGeometry(0.045, 8, 6).translate(0.15, 0.32, 0.38), new THREE.SphereGeometry(0.045, 8, 6).translate(-0.15, 0.32, 0.38)], [new THREE.SphereGeometry(0.115, 14, 8, 0, 6.2832, 0, 1.75).scale(0.95, 1.15, 1.02)
    .rotateX(-0.45).translate(0, 0.745, -0.005), ...[-1, 1].map((s) => new THREE.SphereGeometry(0.03, 8, 6).scale(1.1, 0.75, 0.4).translate(s * 0.038, 0.735, 0.118))]];
  sitte = del.map((L) => new Batch(slå(L), new THREE.MeshLambertMaterial({ color: 0xffffff }), 48, false));
}
// Spilleren og makkeren er de samme figurene som ellers, satt i setet. M er setets plass, og føttene havner under bunnen på lave biler.
function satt(p, c) { const { x, y, z, h, grip, pose, dance, car } = p; cp.setFromMatrixPosition(M); Object.assign(p, { x: cp.x, y: cp.y - 0.54, z: cp.z, h: c.h, grip: null, pose: 'sit', dance: 0, car: c }); drawPerson(p, cp.distanceTo(G.camera.position)); Object.assign(p, { x, y, z, h, grip, pose, dance, car }); }
// De nærmeste sjåførene i trafikken er også ordentlige figurer. Lenger unna holder den enkle. c.kjent: noen spilleren skal kjenne igjen.
function fører(c) { const d = cp.set(c.x, c.y, c.z).distanceTo(G.camera.position); if (!c.film && (d > (c.kjent ? 34 : 13) || (quality().lv < 1 && !c.kjent))) return null; if (!c.sjåfør) { c.sjåfør = makePerson('ped', c.x, c.z, c.driver === 'verge' ? { ...LOOKS.verge, hat: undefined } : c.sjåførLook); G.people.splice(G.people.indexOf(c.sjåfør), 1); } return c.sjåfør; }
// c.gjest: utseendet til en som sitter på foran, ved siden av spilleren. Makkeren flytter seg bak, der det er baksete.
const TOSETER = new Set(['pave', 'bobla', 'seraf', 'apostel', 'lam']); function gjest(c) { if (c.gjestF?.look !== c.gjest) { c.gjestF = makePerson('ped', c.x, c.z, c.gjest); G.people.splice(G.people.indexOf(c.gjestF), 1); } return c.gjestF; }
function folk(c) {
  const ruller = c.spinF !== undefined && c.spin !== c.spinF; c.spinF = c.spin; if (!(c.driver || (G.cut && ruller)) || !c.rute.visible) return; const T = c.T, S0 = T.mål.side; T.tak ??= (() => { let i = 40; while (i > 0 && S0[i] < T.H - 0.13) i--; return (i / 40 - 0.5) * T.L; })();
  const duo = c.driver === 'player' && G.duo?.length ? [G.player, ...G.duo.filter((q) => q !== G.player && q.car === c)] : [fører(c)]; c.frø ??= Math.floor(Math.random() * 1e4); const [sx, y, z] = SETE[c.type] || [0.38, T.H - 0.98, T.tak - 0.42];
  if (c.gjest) { const bak = duo[1]; duo.length = 1; duo.push(gjest(c)); if (bak && !TOSETER.has(c.type)) duo.push(bak); }
  duo.forEach((p, i) => { const l = p?.look || (c.driver === 'verge' ? LOOKS.verge : null), f = c.frø; W.makeTranslation(i ? -sx : sx, y, i > 1 ? z - 0.88 : z); M.multiplyMatrices(c.g.matrixWorld, W); if (p) return satt(p, c); [l?.jacket ?? l?.shirt ?? SKJORTE[f % 6], l?.skin ?? HUD[f % 4], l?.hat ?? l?.hair ?? HÅR[f % 5]].forEach((k, j) => sitte[j].add(M, farge.set(k))); });
}
// Egne biler (c.mine) forsvinner aldri. Skal noe rydde dem bort, blir de berget hjem i stedet. helt: garasjen tar selv vare på bilen.
export function removeCar(c, helt) { if (c.mine && !helt && G.berg) { G.berg(c); return; } c.gone = true; G.scene.remove(c.g); if (c.sir) c.sir.forEach((s) => { s.geometry.dispose(); s.material.dispose(); }); const i = G.cars.indexOf(c); if (i >= 0) G.cars.splice(i, 1); }
function sync(c) { c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(c.pitch, c.h, c.roll); }

// ---------- Fysikk ----------
function physics(c, dt) {
  const T = c.T, s = Math.sin(c.h), k = Math.cos(c.h); let f = c.vx * s + c.vz * k, l = c.vx * k - c.vz * s;
  const dead = c.hp <= 0, thr = dead ? 0 : c.thr;
  if (c.grounded) {
    const slow = c.y < -0.35 ? 0.45 : 1; // sand og vannkant
    if (thr > 0) f += T.acc * thr * (f < 0 ? 2 : Math.max(0, 1 - f / (T.vmax * slow * (c.boost || 1)))) * dt * (c.boost || 1);
    if (c.nitro && !dead) { const top = Math.min(80, T.vmax * slow * (c.boost || 1) * 1.38); if (f < top) f += (13 + T.acc * 0.5) * Math.min(1, (1 - f / top) * 3) * dt; }
    if (c.brk > 0) f = f > 0.5 ? Math.max(0, f - 24 * c.brk * dt) : f - T.acc * 0.6 * c.brk * Math.max(0, 1 + f / 9) * dt;
    if (c.hand) f *= Math.exp(-0.9 * dt); f *= Math.exp(-(0.06 + (thr || c.brk ? 0 : 0.35)) * dt); if (!thr && !c.brk && Math.abs(f) < 0.25) f = 0;
    l *= Math.exp(-(c.hand ? 1.5 : T.grip + (c.grip || 0)) * dt); f += Math.sin(c.pitch) * 9 * dt;
    const maxS = lerp(0.62, 0.1, clamp(Math.abs(f) / 36, 0, 1)); c.steer = damp(c.steer, c.str * maxS, 9, dt);
    const yaw = -(f / (T.wb * 2)) * Math.tan(c.steer) * (c.hand ? 1.55 : 1); c.yaw = damp(c.yaw, clamp(yaw, -2.6, 2.6), 10, dt);
    if ((Math.abs(l) > 4.5 || (c.hand && Math.abs(f) > 6)) && c.driver) { c.skid = 0.15; if (Math.random() < dt * 40) puff(c.x - s * T.wb, c.y + 0.15, c.z - k * T.wb, { color: G.weather === 'snow' ? 0xf4f8ff : 0xb8b8bc, alpha: 0.45, spread: 1.4, vy: 0.6, life: 0.8, size: 0.5, size1: 1.5 }); }
  }
  c.skid = (c.skid || 0) - dt; c.h += c.yaw * dt;
  const s2 = Math.sin(c.h), k2 = Math.cos(c.h); c.vx = s2 * f + k * l; c.vz = k2 * f - s * l;
  c.x += c.vx * dt; c.z += c.vz * dt; c.f = f; c.spin += (f / T.r) * dt;
  // vegg
  const r = T.W / 2 + 0.08, off = T.L / 2 - r;
  for (const e of [1, -1, 0]) {
    const o = { x: c.x + s2 * off * e, z: c.z + k2 * off * e }, ox = o.x, oz = o.z, n = collide(o, r, c.y + 0.3);
    if (n) { c.x += o.x - ox; c.z += o.z - oz; const vn = c.vx * n.nx + c.vz * n.nz; if (vn < 0) { c.vx -= n.nx * vn * 1.25; c.vz -= n.nz * vn * 1.25; c.vx *= 0.985; c.vz *= 0.985; if (e) c.yaw += clamp(-(s2 * n.nz - k2 * n.nx) * e * vn * -0.22, -1.6, 1.6); crash(c, -vn, ox - n.nx * r, oz - n.nz * r); } }
  }
  const sp = Math.hypot(c.vx, c.vz);
  if (sp > 4) for (const e of [1, -1]) { const n = hitProps(c.x + s2 * off * e, c.z + k2 * off * e, r + 0.15, c.vx, c.vz); if (n) { c.vx *= 0.93; c.vz *= 0.93; if (c.driver === 'player') { sfx('clank', c); G.cam.shake = Math.max(G.cam.shake, 0.25); c.hp -= 1; } } }
  // bakke, hopp
  const gf = groundH(c.x + s2 * T.wb, c.z + k2 * T.wb), gb = groundH(c.x - s2 * T.wb, c.z - k2 * T.wb), g = Math.max((gf + gb) / 2, groundH(c.x, c.z) - 0.25);
  c.vy -= 19 * dt; const ny = c.y + c.vy * dt;
  if (ny <= g + 0.02 || (c.grounded && c.y - g < 0.22 && c.vy < 1)) {
    if (!c.grounded && c.air > 0.7 && c.driver === 'player') { G.landed?.(c); if (c.vy < -9) { G.cam.shake = 0.5; sfx('crash', c, 0.5); } }
    const climb = (g - c.y) / Math.max(dt, 1e-3); c.vy = c.grounded ? clamp(damp(c.vy, climb, 14, dt), -6, 14) : 0; c.y = damp(c.y, g, c.grounded ? 22 : 60, dt); if (c.y < g - 0.3) c.y = g - 0.3; c.grounded = true; c.air = 0;
    c.pitch = damp(c.pitch, Math.atan2(gb - gf, T.wb * 2) - clamp(c.thr - c.brk, -1, 1) * 0.02, 12, dt); c.roll = damp(c.roll, clamp(c.yaw * f * 0.0035, -0.09, 0.09), 8, dt);
  } else { c.y = ny; c.grounded = false; c.air += dt; c.pitch = clamp(c.pitch + dt * 0.18, -0.7, 0.6); }
  if (c.hp < 35 && Math.random() < dt * (c.hp <= 0 ? 26 : 9)) puff(c.x + s2 * T.wb, c.y + 1, c.z + k2 * T.wb, { color: c.hp <= 0 ? 0x222222 : 0x88888c, alpha: 0.5, vy: 2, spread: 0.8, life: 1.5, size: 0.5, size1: 1.9 });
}
function crash(c, v, x, z) {
  if (v < 3.5) return; const pl = c.driver === 'player';
  if (pl || Math.hypot(x - G.focus.x, z - G.focus.z) < 40) sfx('crash', c, clamp(v / 20, 0.15, 1));
  for (let i = 0; i < Math.min(14, v); i++) puff(x, c.y + 0.6, z, { color: 0xffc46a, vy: 2.5, spread: 7, g: 12, life: 0.45, size: 0.09, glow: 2.5 });
  c.hp -= (v - 3) * (pl ? 1.1 : 1.6) / Math.sqrt(c.T.mass); if (pl) { G.cam.shake = Math.max(G.cam.shake, clamp(v / 26, 0.1, 0.8)); if (v > 11) G.hurt((v - 11) * 1.4); if (c.hp <= 0 && !c.told) { c.told = true; toast('Motoren er død', c.mine ? 'Gå ut og rop Halleluja. Går du fra den, blir den tauet hjem.' : 'Prøv håndspåleggelse: gå ut og rop Halleluja, eller finn Sirkel Nåde.'); } }
}
function carVsCar() {
  const C = G.cars;
  for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
    const a = C[i], b = C[j]; if (Math.abs(a.x - b.x) > 9 || Math.abs(a.z - b.z) > 9 || Math.abs(a.y - b.y) > 1.5) continue;
    const ra = a.T.W / 2 + 0.05, rb = b.T.W / 2 + 0.05, oa = a.T.L / 2 - ra, ob = b.T.L / 2 - rb;
    let best = null; for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) { const dx = b.x + Math.sin(b.h) * ob * q - a.x - Math.sin(a.h) * oa * p, dz = b.z + Math.cos(b.h) * ob * q - a.z - Math.cos(a.h) * oa * p, d = Math.hypot(dx, dz), pen = ra + rb - d; if (pen > 0 && (!best || pen > best.pen)) best = { pen, nx: dx / (d || 1), nz: dz / (d || 1), p, q }; }
    if (!best) continue; const { nx, nz, pen, p, q } = best, ma = 1 / a.T.mass, mb = 1 / b.T.mass, M = ma + mb;
    a.x -= nx * pen * ma / M; a.z -= nz * pen * ma / M; b.x += nx * pen * mb / M; b.z += nz * pen * mb / M;
    const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv >= 0) continue; const J = (-1.3 * rv) / M;
    a.vx -= nx * J * ma; a.vz -= nz * J * ma; b.vx += nx * J * mb; b.vz += nz * J * mb;
    a.yaw += clamp((Math.sin(a.h) * nz - Math.cos(a.h) * nx) * p * J * ma * 0.2, -2, 2); b.yaw -= clamp((Math.sin(b.h) * nz - Math.cos(b.h) * nx) * q * J * mb * 0.2, -2, 2);
    const v = -rv, x = a.x + nx * ra, z = a.z + nz * ra; crash(a, v * 0.8, x, z); crash(b, v * 0.8, x, z);
    const pl = a.driver === 'player' ? b : b.driver === 'player' ? a : null;
    if (pl && v > 5) { if (pl.driver === 'npc' && !G.kind) { setSin(G.sin + 0.15); if (Math.random() < 0.5) bubble(pl, line('hit')); } if (pl.driver === 'verge' && !G.kind) setSin(G.sin + 0.12); G.onRam?.(pl, v); }
  }
}

// ---------- Trafikk ----------
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør, vest
function lane(ai) { const [dx, dz] = DIRS[ai.d]; return { dx, dz, ex: roadPos(ai.i) + -dz * 3.4, ez: roadPos(ai.j) + dx * 3.4 }; }
function pickTurn(c, tgt) {
  const ai = c.ai, opts = [];
  for (const t of [0, 1, 3]) { const d = (ai.d + t) % 4, i = ai.i + DIRS[d][0], j = ai.j + DIRS[d][1]; if (i >= 0 && i <= 8 && j >= 0 && j <= 8) opts.push({ d, i, j, w: tgt ? -Math.hypot(roadPos(i) - tgt.x, roadPos(j) - tgt.z) : Math.random() * (t ? 1 : 1.6) }); }
  opts.sort((a, b) => b.w - a.w); const o = opts[0]; ai.d = o.d; ai.i = o.i; ai.j = o.j;
}
function drive(c, dt) {
  const ai = c.ai, P = G.focus, chase = c.driver === 'verge', dP = Math.hypot(P.x - c.x, P.z - c.z); let tx, tz, want;
  if (chase && dP < 42 && Math.abs(P.z) < 440) { tx = P.x + (P.vx || 0) * 0.25; tz = P.z + (P.vz || 0) * 0.25; want = G.car ? CHASE.drive[heat()] || 24 : dP > 15 ? 14 : 0; ai.lost = true; } else {
    if (ai.lost) { ai.lost = false; join(c); }
    let L = lane(ai), left = (L.ex - c.x) * L.dx + (L.ez - c.z) * L.dz; if (left < 6.5) { pickTurn(c, chase ? P : null); L = lane(ai); left = (L.ex - c.x) * L.dx + (L.ez - c.z) * L.dz; }
    const look = 6 + Math.abs(c.f || 0) * 0.45, t = Math.max(0, left - look); tx = L.ex - L.dx * t; tz = L.ez - L.dz * t;
    const base = ai.speed || (chase ? 25 : 11); want = left < 16 && !(chase || ai.fast) ? 6.5 : left < 24 && (chase || ai.fast) ? base * 0.62 : base;
    if (left > 72) want = Math.min(want, 8);
  }
  const s = Math.sin(c.h), k = Math.cos(c.h), a = wrap(Math.atan2(tx - c.x, tz - c.z) - c.h); c.str = clamp(-a * 2.4, -1, 1);
  if (Math.abs(a) > 0.7) want = Math.min(want, 8);
  if (!chase && !ai.fast) { // brems for hindringer
    let blockedBy = false; const see = 5.5 + (c.f || 0) * 0.75; const test = (o, w) => { const dx = o.x - c.x, dz = o.z - c.z, f = dx * s + dz * k, l = dx * k - dz * s; return f > 0 && f < see + c.T.L / 2 && Math.abs(l) < w; };
    if (ai.creep > 0) ai.creep -= dt; else for (const o of G.cars) if (o !== c && test(o, 1.9)) { blockedBy = true; break; }
    for (const p of G.people) if (!p.car && test(p, 1.5)) { blockedBy = true; if (p === G.player && (ai.honk = (ai.honk || 0) - dt) < 0) { ai.honk = rand(3, 7); sfx('honk', c); } break; }
    if (blockedBy) { want = 0; ai.wait = (ai.wait || 0) + dt; if (ai.wait > 3 + (c.seed ||= Math.random() * 3)) { ai.creep = 2; ai.wait = 0; } } else ai.wait = 0;
  }
  if (ai.rev > 0) { ai.rev -= dt; c.thr = 0; c.brk = 1; c.str = ai.rs; } else { const e = want - (c.f || 0); c.thr = clamp(e * 0.35, 0, 1); c.brk = e < -1.5 && c.f > 1 ? clamp(-e * 0.2, 0, 1) : 0; if (want === 0 && c.f < 1.5) { c.vx *= 0.8; c.vz *= 0.8; c.brk = 0; } if (want > 2 && Math.abs(c.f || 0) < 0.8) { c.stuck += dt; if (c.stuck > 1.6) { ai.rev = 1.1; ai.rs = -Math.sign(c.str || 1); c.stuck = 0; ai.tries = (ai.tries || 0) + 1; } } else c.stuck = 0; }
  c.hand = false;
  if (chase && (!G.car || Math.abs(G.car.f) < 2) && dP < 17 && Math.abs(c.f) < 5 && !ai.out) { ai.out = true; for (const e of [-1, 1]) if (chasers() < CHASE.feet[heat()]) { const p = makePerson('verge', c.x + k * e * 1.8, c.z - s * e * 1.8, { ...LOOKS.verge, skin: pick([0xe3ab82, 0xc98d62, 0x8a5a3c]) }); p.say = rand(0, 1); } c.driver = null; c.ai = null; c.thr = c.brk = 0; c.left = 25; G.vT = 9; }
}
export function join(c) { // finn nærmeste kjørefelt
  let b = null; for (let d = 0; d < 4; d++) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const [dx, dz] = DIRS[d]; if (i - dx < 0 || i - dx > 8 || j - dz < 0 || j - dz > 8) continue; const L = lane({ d, i, j }), left = (L.ex - c.x) * dx + (L.ez - c.z) * dz, side = Math.abs((c.x - L.ex) * dz - (c.z - L.ez) * dx); if (left < 8 || left > 80) continue; const w = side + (1 - (dx * Math.sin(c.h) + dz * Math.cos(c.h))) * 7; if (!b || w < b.w) b = { w, d, i, j }; }
  c.ai = Object.assign(c.ai || {}, b || { d: 0, i: 4, j: 4 });
}
function onRoad(minD, maxD) {
  const f = G.focus;
  for (let t = 0; t < 14; t++) {
    const d = Math.floor(rand(0, 4)), [dx, dz] = DIRS[d], i = clamp(Math.round((f.x + rand(-maxD, maxD)) / 72) + 4, 0, 8), j = clamp(Math.round((f.z + rand(-maxD, maxD)) / 72) + 4, 0, 8); if (i - dx < 0 || i - dx > 8 || j - dz < 0 || j - dz > 8) continue;
    const L = lane({ d, i, j }), back = rand(14, 58), x = L.ex - dx * back, z = L.ez - dz * back, q = Math.hypot(x - f.x, z - f.z); if (q < minD || q > maxD + 20 || G.cars.some((c) => Math.hypot(c.x - x, c.z - z) < 11)) continue;
    return { x, z, h: Math.atan2(dx, dz), ai: { d, i, j } };
  }
  return null;
}
const PARK = [];
export function initParking() {
  for (let i = 0; i <= 8; i++) for (let j = 0; j < 8; j++) for (const v of [0, 1]) { const a = roadPos(i) + 5.9 * (i === 0 ? -1 : 1), b = blockPos(j) + ((i * 7 + j * 5 + v * 3) % 5 - 2) * 7; if ((i * 5 + j * 3 + v) % 4 === 0) PARK.push(v ? { x: a, z: b, h: i === 0 ? 0 : Math.PI } : { x: b, z: a, h: Math.PI / 2 }); }
}
const traffic = () => pick(['valfart', 'valfart', 'valfart', 'bobla', 'bobla', 'testament', 'testament', 'frelsevogn', 'frelsevogn', G.save.mission > 3 && Math.random() < 0.2 ? 'lam' : 'valfart']);
export function updateCars(dt) {
  const f = G.focus, low = G.settings.quality === 'low' || G.touch, nT = G.raceOn ? 4 : low ? 9 : 16, inCity = Math.abs(f.x) < 330 && Math.abs(f.z) < 330;
  let npc = 0, vg = 0, parked = 0;
  for (let i = G.cars.length - 1; i >= 0; i--) {
    const c = G.cars[i], d = Math.hypot(c.x - f.x, c.z - f.z);
    if (c.driver === 'npc') npc++; else if (c.driver === 'verge') vg++; else if (!c.driver) parked++;
    if (c.left !== undefined && !c.driver) c.left -= dt;
    if (c.mine) { if (!c.driver && c.hp <= 0 && d > 70) G.berg?.(c, 'vrak'); } else if (!c.keep && !c.rail && c.driver !== 'player' && (d > 215 || (c.left < 0 && d > 40) || (c.ai?.tries > 2 && d > 55) || (c.driver === 'verge' && G.sin < 1 && d > 60) || (c.hp <= 0 && d > 70))) { removeCar(c); continue; }
    if (c.driver === 'verge' && G.sin < 1) { c.driver = 'npc'; c.ai.lost = false; join(c); }
  }
  if (inCity && npc < nT) { const s = onRoad(G.warm ? 26 : 95, 165); if (s) makeCar(traffic(), s.x, s.z, s.h, { driver: 'npc', ai: s.ai, vx: Math.sin(s.h) * 8, vz: Math.cos(s.h) * 8 }); }
  if (parked < (low ? 7 : 12) && Math.random() < (G.warm ? 1 : 0.1)) { const s = pick(PARK), d = Math.hypot(s.x - f.x, s.z - f.z); if (d > (G.warm ? 18 : 75) && d < 170 && !G.cars.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 7) && !G.parkFree?.(s)) makeCar(traffic(), s.x, s.z, s.h); }
  const lvl = CHASE.cars[heat()], full = !G.car && chasers() >= CHASE.feet[heat()]; G.vT = (G.vT || 0) - dt; if (lvl > 0 && vg < lvl && !full && G.vT < 0 && f.z > -440) { G.vT = 5; const s = onRoad(70, 120); if (s) makeCar('verge', s.x, s.z, s.h, { driver: 'verge', ai: s.ai, vx: Math.sin(s.h) * 12, vz: Math.cos(s.h) * 12 }); }
  for (const c of [...G.cars]) {
    if (c.gone || c.rail) continue; if (c.driver === 'npc' || c.driver === 'verge' || c.driver === 'mammon') { if (c.hp <= 0) { c.thr = c.brk = 0; } else drive(c, dt); } else if (c.driver === 'racer') c.brain(c, dt); else if (c.auto && c.driver === 'player') c.auto(c, dt); // makkeren kjører
     else if (!c.driver) { c.thr = 0; c.brk = 0; c.hand = true; if (Math.hypot(c.vx, c.vz) < 0.6) c.vx = c.vz = 0; }
    physics(c, dt);
    if (c.y < WATER - 1.1 || (c.y < WATER - 0.4 && groundH(c.x, c.z) < WATER - 1.4)) { splash(c.x, c.z); if (c.driver === 'player') G.baptize(); else if (c.mine) { G.berg?.(c, 'vann'); continue; } else if (c.keep) { c.x = c.keep.x; c.z = c.keep.z; c.y = 1; c.vx = c.vz = 0; } if (!c.keep) { removeCar(c); continue; } }
    if (c.sir) { const on = c.driver === 'verge'; c.sir.forEach((q, i) => q.material.color.setHex([0xb06cff, 0xffffff][i]).multiplyScalar(on ? (Math.floor(G.t * 7) % 2 === i ? 4 : 0.2) : 0.4)); }
    if (c.hp > 0 && c.driver !== 'player' && c.driver) c.hp = Math.min(100, c.hp + dt * 2);
  }
  carVsCar();
}
export function splash(x, z) { sfx('splash', { x, z }); for (let i = 0; i < 60; i++) puff(x, WATER, z, { color: 0xdff4ff, vy: rand(4, 10), spread: 6, g: 13, life: 1.3, size: 0.4, size1: 0.1, alpha: 0.8 }); }

const M = new THREE.Matrix4(), W = new THREE.Matrix4(), S = new THREE.Matrix4(), E = new THREE.Euler(), white = new THREE.Color(0xffffff), snu = new THREE.Matrix4().makeRotationY(Math.PI);
export function renderCars() {
  for (const c of show.length ? [...G.cars, ...show] : G.cars) {
    sync(c); if (c.rail) continue; modeller(c, !!show.length && show.includes(c)); c.g.updateMatrixWorld(); const T = c.T;
    if (T.r && (show.includes(c) || Math.abs(c.y - groundH(c.x, c.z)) < 0.35)) { W.makeTranslation(0, 0.03, 0); M.multiplyMatrices(c.g.matrixWorld, W); M.multiply(S.makeScale(T.W * 1.4, 1, T.L * 1.14)); under.add(M, white); }
    if (c.nær) { folk(c); const h = T.mål.hjul, F = felg(c.type), w = F[2] * h.r; for (const sx of [-1, 1]) for (const f of [1, 0]) { E.set(c.spin * (T.r / h.r), f ? -c.steer : 0, 0, 'YXZ'); W.makeRotationFromEuler(E); W.setPosition(sx * (Math.min(h.x, T.W / 2 + 0.02) - w), h.r, f ? h.f : h.b); M.multiplyMatrices(c.g.matrixWorld, W); if (sx < 0) M.multiply(snu); M.multiply(S.makeScale(h.r, h.r, h.r)); F[0].add(M, white); F[1].add(M, c.rimC || white); } continue; }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { E.set(c.spin, sz > 0 ? -c.steer : 0, 0, 'YXZ'); W.makeRotationFromEuler(E); const h = c.kar && T.mål.hjul, r = h ? h.r : T.r; W.setPosition(sx * (h ? Math.min(h.x, T.W / 2 + 0.02) - 0.14 : T.W / 2 - 0.13), r, h ? (sz > 0 ? h.f : h.b) : sz * T.wb); M.multiplyMatrices(c.g.matrixWorld, W); M.multiply(S.makeScale(1, r, r)); wheels.add(M, white); hubs.add(M, c.rimC || white); }
  }
  under.flush(); wheels.flush(); hubs.flush(); flushHjul(); sitte.forEach((b) => b.flush()); lysU.value = G.inside ? 0.45 : 0.12 + (G.night || 0) * 2.6;
  lightMat.color.setScalar(0.75 + (G.night || 0) * 2.6);
}
export function nearestCar(p, r) { let b = null, bd = r; for (const c of G.cars) { if (c.rail) continue; const s = Math.sin(c.h), k = Math.cos(c.h), dx = p.x - c.x, dz = p.z - c.z, f = Math.max(0, Math.abs(dx * s + dz * k) - c.T.L / 2), l = Math.max(0, Math.abs(dx * k - dz * s) - c.T.W / 2), d = Math.hypot(f, l); if (d < bd && Math.abs(c.y - p.y) < 2) { bd = d; b = c; } } return b; }
