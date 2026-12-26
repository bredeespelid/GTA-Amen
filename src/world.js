import * as THREE from 'three';
import { G, rng, mod, clamp, smooth, pick, TAU } from './util.js';
import { Geo, snowy, fx, canvasTex, signTex, U, puff } from './gfx.js';
import { LM } from './shade.js';
import { makeWater } from './water.js';
import { dressCity } from './winter.js';
import { byggDomkirke, visDomkirke } from './domkirke.js';
import * as F from './fasade.js';
import * as N from './natur.js';
import * as TI from './utstyr.js';

// Byen: 8x8 kvartaler. Vei nummer i ligger på (i-4)*PITCH i begge retninger.
// +x er øst, +z er sør.
export const PITCH = 72, ROAD = 7, HALF = 288, WATER = -0.9;
export const roadPos = (i) => (i - 4) * PITCH;
export const blockPos = (i) => (i - 3.5) * PITCH;
export const ISLE = { x: 0, z: -505 };
const PIER = { x: -144, z0: 290, z1: 392 };
export const ramps = [];
export const doors = []; // {key, x, z, id, name, back}
export const INSIDE_X = 1900; // rommene ligger øst for denne
const tell = (f) => { const g = () => (g.n++, f()); g.n = 0; return g; }, R = tell(rng(316)), R2 = tell(rng(1224)); // R bestemmer byplanen, R2 pynten. Nye tilfeldigheter skal bruke R2, ellers flytter hele byen seg.
// Ting fx.js og life.js trenger: lyskilder (til lyskartet og glorien), piper og hustak.
export const glows = [], halos = [], chimneys = [];
export const glow = (x, z, r, c, a = 1) => glows.push([x, z, r, c, a]); // lys på bakken
export const halo = (x, y, z, size, c, tw = 0) => halos.push([x, y, z, size, c, tw]); // lysende glorie, tw: blinking

// ---------- Kollisjon ----------
const CELL = 24, hash = new Map();
const key = (a, b) => a * 4096 + b;
export function addBoxCollider(x, z, w, d, h = 50) {
  const c = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h };
  for (let a = Math.floor(c.x0 / CELL); a <= Math.floor(c.x1 / CELL); a++)
    for (let b = Math.floor(c.z0 / CELL); b <= Math.floor(c.z1 / CELL); b++) {
      const k = key(a, b); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(c);
    }
  return c;
}
// Skyver en sirkel ut av bygninger. Returnerer siste normal, eller null.
const hit = { nx: 0, nz: 0 };
export function collide(o, r, y = 0) {
  let res = null;
  for (let a = Math.floor((o.x - r) / CELL); a <= Math.floor((o.x + r) / CELL); a++)
    for (let b = Math.floor((o.z - r) / CELL); b <= Math.floor((o.z + r) / CELL); b++)
      for (const c of hash.get(key(a, b)) || []) {
        if (y > c.h) continue;
        const px = clamp(o.x, c.x0, c.x1), pz = clamp(o.z, c.z0, c.z1);
        let dx = o.x - px, dz = o.z - pz; const d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-4) { dx /= d; dz /= d; o.x += dx * (r - d); o.z += dz * (r - d); } else {
          const l = o.x - c.x0, ri = c.x1 - o.x, t = o.z - c.z0, m = c.z1 - o.z, k = Math.min(l, ri, t, m);
          dx = k === l ? -1 : k === ri ? 1 : 0; dz = dx ? 0 : k === t ? -1 : 1;
          o.x += dx * (k + r); o.z += dz * (k + r);
        }
        hit.nx = dx; hit.nz = dz; res = hit;
      }
  return res;
}
export function blocked(x, z, y = 1) {
  for (const c of hash.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y < c.h) return true;
  return false;
}

// ---------- Terrenghøyde ----------
function terrainH(x, z) {
  const d = Math.pow(x ** 8 + z ** 8, 1 / 8);
  let h = d < 318 ? 0 : -(d - 318) * 0.16;
  if (z < -285 && z > -450) { const a = Math.abs(x); h = Math.max(h, a < 9 ? 0 : -(a - 9) * 0.45); }
  const r = Math.hypot(x - ISLE.x, z - ISLE.z);
  if (r < 110) h = Math.max(h, r < 26 ? 7 : r < 64 ? 7 * (1 - smooth((r - 26) / 38)) : -(r - 64) * 0.25);
  return Math.max(h, -8);
}
export const inBlock = (x, z) => Math.abs(x) < HALF && Math.abs(z) < HALF && Math.abs(mod(x, PITCH) - PITCH / 2) < PITCH / 2 - ROAD && Math.abs(mod(z, PITCH) - PITCH / 2) < PITCH / 2 - ROAD;
export function groundH(x, z) {
  if (x > INSIDE_X) return 0;
  let h = terrainH(x, z);
  if (inBlock(x, z)) h = 0.15;
  if (Math.abs(x - PIER.x) < 5 && z > PIER.z0 && z < PIER.z1) h = Math.max(h, 0.2);
  for (const r of ramps) {
    const dx = x - r.x, dz = z - r.z;
    if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
    const f = dx * r.sx + dz * r.sz, s = dx * r.sz - dz * r.sx;
    if (Math.abs(s) < r.w / 2 && f > -r.len / 2 && f < r.len / 2) { const t = f / r.len + 0.5; h = Math.max(h, r.h * t * (0.45 + 0.55 * t) + 0.05); }
  }
  return h;
}

export function district(x, z) {
  if (z < -440) return 'Stavøya'; if (z < -300) return 'Den smale vei';
  if (Math.abs(x - PIER.x) < 12 && z > 300) return 'Arkebrygga';
  if (z > 216) return x < 0 ? 'Bryggen' : 'Solstranda';
  if (Math.abs(x) < 108 && Math.abs(z) < 108) return 'Nådevik sentrum';
  if (z < -144) return 'Bedehusåsen';
  return x < 0 ? 'Vestre Nådevik' : 'Mammonløkka';
}

// ---------- Viktige steder ----------
export const PLACES = {
  church: { x: -36, z: -3.5 - 6.5, name: 'Allmennkirken' },
  confess: { x: -52, z: -10.5, name: 'Skriftestolen' },
  park: { x: 36, z: -36, name: 'Edens hage' },
  square: { x: -36, z: 36, name: 'Torget' },
  mammon: { x: 36, z: 36, name: 'Mammon Tower' },
  gas: { x: 180, z: -36, name: 'Sirkel Nåde' },
  stave: { x: 0, z: -489, name: 'Stavkirken' },
  ark: { x: PIER.x, z: 364, name: 'Arken' },
  home: { x: -120, z: 62, name: 'Kollektivet' },
  fredheim: { x: -240.4, z: 57.2, name: 'Fredheim' },
  bibliotek: { x: -108, z: -24, name: 'Nådevik bibliotek' },
  bonnpris: { x: -180, z: 122, name: 'Bønnpris' },
  remi: { x: 108, z: 122, name: 'REMI 3:16' },
  kana: { x: -108, z: -94, name: 'Kana Vinmonopol' },
  bil: { x: -180, z: 51, name: 'Damaskus Bil' },
  klaer: { x: -180, z: -21, name: 'Fikenbladet' },
  nadesen: { x: 108, z: -94, name: 'Nådesen' },
  aldershjem: { x: 252, z: 122, name: 'Metusalem bo- og omsorgssenter' },
  bedehus: { x: -180, z: -165, name: 'Amen-Nation (bedehuset)' },
  beach: { x: 150, z: 303, name: 'Solstranda' },
  jump: { x: 252, z: -252, name: 'Himmelspretten' },
};
export const SHOPS = ['bonnpris', 'remi', 'nadesen', 'gas'];
export const books = [];

// ---------- Løse ting som kan kjøres ned ----------
export const props = []; const propHash = new Map(), flying = [];
// Deler en stor statisk mesh i ruter på 260 m som deler de samme punktene. Da tegnes bare det som er i bildet,
// og skyggepasset tar bare med det som er nær. skip: trekanter som aldri synes.
export const tileList = [];
function tiles(mesh, skip) {
  const g = mesh.geometry, ix = g.index.array, p = g.attributes.position.array, cells = new Map(), K = 260;
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, x = (p[a] + p[b] + p[c]) / 3, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3; if (skip && skip(x, z)) continue; const k = ix.length < 9000 ? 0 : Math.round(x / K) * 100 + Math.round(z / K); let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(ix[i], ix[i + 1], ix[i + 2]); }
  const out = new THREE.Group(); for (const l of cells.values()) {
    const q = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(l); for (const i of l) box.expandByPoint(v.fromArray(p, i * 3)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(q, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.matrixAutoUpdate = false; out.add(m); tileList.push(m); }
  return out;
}
export function makeInst(geo, mat, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach((o, i) => { M.compose(new THREE.Vector3(o.x, o.y ?? 0.15, o.z), q.setFromAxisAngle(up, o.r || 0), new THREE.Vector3(o.s || 1, (o.s || 1) * (o.sy || 1), o.s || 1)); m.setMatrixAt(i, M); if (o.c !== undefined) m.setColorAt(i, c.set(o.c)); });
  m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.userData.mirror = 2; G.scene.add(m); return m;
}
// Trær og annet som står stille, delt i de samme rutene som byen, så bare de som er i bildet tegnes.
function plant(geo, mat, list, shadow = true) {
  const cells = new Map(); for (const o of list) { const k = Math.round(o.x / 260) * 100 + Math.round(o.z / 260); let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(o); }
  for (const l of cells.values()) { const m = makeInst(geo, mat, l, shadow); m.computeBoundingSphere(); m.boundingSphere.radius += 2; m.frustumCulled = true; }
}
function knockable(mesh, list, name) {
  list.forEach((o, i) => { const p = { mesh, i, x: o.x, z: o.z, home: o, name, down: 0 }; props.push(p); const k = key(Math.floor(o.x / CELL), Math.floor(o.z / CELL)); if (!propHash.has(k)) propHash.set(k, []); propHash.get(k).push(p); });
}
export function hitProps(x, z, r, vx, vz) {
  let n = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
    for (const p of propHash.get(key(Math.floor(x / CELL) + a, Math.floor(z / CELL) + b)) || []) {
      if (p.down || Math.hypot(p.x - x, p.z - z) > r) continue;
      p.down = 14; p.y = 0.15; p.vx = vx * 0.8; p.vz = vz * 0.8; p.vy = 2 + Math.hypot(vx, vz) * 0.18; p.a = 0; p.va = 3 + Math.random() * 3; p.px = p.x; p.pz = p.z;
      p.axis = new THREE.Vector3(vz, 0, -vx).normalize(); flying.push(p); n++;
      for (let k = 0; k < 6; k++) puff(x, 0.8, z, { color: 0xffd890, vy: 3, spread: 5, g: 9, life: 0.5, size: 0.12, glow: 2 });
    }
  return n;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function updateProps(dt) {
  for (let k = flying.length - 1; k >= 0; k--) {
    const p = flying[k]; p.down -= dt;
    p.vy -= 16 * dt; p.px += p.vx * dt; p.pz += p.vz * dt; p.y += p.vy * dt; p.a += p.va * dt;
    if (p.y < 0.25) { p.y = 0.25; p.vy = 0; p.vx *= 0.9; p.vz *= 0.9; p.va = 0; p.a += (Math.PI / 2 - p.a) * 0.2; }
    let gone = false;
    if (p.down <= 0) { if (Math.hypot(G.focus.x - p.x, G.focus.z - p.z) > 45) { gone = true; p.down = 0; p.px = p.x; p.pz = p.z; p.y = 0.15; p.a = 0; } else p.down = 1; }
    Q.setFromAxisAngle(p.axis, p.a).multiply(Q2.setFromAxisAngle(UP, p.home.r || 0));
    M4.compose(V1.set(p.px, p.y, p.pz), Q, V2.setScalar(p.home.s || 1)); p.mesh.setMatrixAt(p.i, M4); p.mesh.instanceMatrix.needsUpdate = true;
    if (gone) flying.splice(k, 1);
  }
}

// ---------- Fasader ----------
// Tekstur for vegg og ramme, og en maske som sier hvor glasset er. Rommene bak, lysene og speilingen regnes ut i shade.js.
function facade(kind) {
  const S = 512, C = S / 4, office = kind === 'office';
  const draw = (mask) => (c) => {
    c.fillStyle = mask ? '#000' : office ? '#c3ccd6' : '#f1ece2'; c.fillRect(0, 0, S, S); const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const X = x * C, Y = y * C;
      if (office) { if (!mask) { box(X, Y, C, 14, '#9aa6b4'); box(X, Y + 13, C, 3, '#6f7b8a'); box(X, Y, 5, C, '#aab4c0'); } box(X + 6, Y + 18, C - 12, C - 22, mask ? '#fff' : '#33475c'); if (!mask) box(X + C / 2 - 1, Y + 18, 3, C - 22, '#7d8998'); else box(X + C / 2 - 1, Y + 18, 3, C - 22, '#000'); } else {
        const bal = (x + y * 3) % 4 === 1; if (!mask) { box(X, Y + C - 9, C, 9, '#d6cfc2'); box(X, Y + C - 10, C, 2, '#b3ab9c'); box(X + 24, Y + 20, C - 48, C - 44, '#fbfaf6'); box(X + 20, Y + C - 25, C - 40, 6, '#d9d3c6'); }
        for (const w of [30, 66]) { box(X + w, Y + 26, 32, C - 56, mask ? '#fff' : '#33475a'); box(X + w, Y + 50, 32, 3, mask ? '#000' : '#fbfaf6'); }
        if (bal) { box(X + 12, Y + C - 40, C - 24, 32, mask ? '#000' : '#8d979e'); if (!mask) { for (let k = 0; k < 11; k++) box(X + 15 + k * 9.6, Y + C - 36, 4, 26, '#737d84'); box(X + 10, Y + C - 42, C - 20, 4, '#5c656b'); } }
      }
    }
  };
  return fx(new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTex(S, S, draw(false), true), emissiveMap: canvasTex(S, S, draw(true), true), emissive: 0xffffff }), { win: office ? 1 : 4, det: 1 });
}
const nightMats = [];
const flat = (o = {}) => snowy(new THREE.MeshLambertMaterial({ vertexColors: true, ...o }), 0.95);

export function buildWorld() {
  const scene = G.scene;
  const { LAY } = F, solid = new TI.Form(0), wood = new Geo(false, true), office = new Geo(true, true), apt = new Geo(true, true), win = new Geo(true, false), shop = new Geo(true), snowG = new Geo(), paint = new Geo(), ground = new Geo(false, true), road = new Geo(), neon = new TI.Form(), kranser = [];
  const spruce = [], birch = [], eden = [], palms = [], lamps = [], bins = [], benches = [], parasols = [], hedges = [];

  // --- Terreng ---
  const tg = new THREE.PlaneGeometry(860, 1080, 172, 216).rotateX(-Math.PI / 2); tg.translate(0, 0, -110);
  const tp = tg.attributes.position, tc = new Float32Array(tp.count * 3), C = new THREE.Color(), C2 = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i); let h = terrainH(x, z); const inside = Math.abs(x) < 292 && Math.abs(z) < 292;
    tp.setY(i, inside ? -0.25 : Math.max(Math.abs(x), Math.abs(z)) < 298 ? h - 0.1 : h - 0.03); // litt under veien, så de to flatene ikke kjemper om å vises
    const sand = z > 285 || h < -0.35; C.set(sand ? 0xd9bd8c : 0x62834a); if (h < -2) C.set(0x6b6a50); C.multiplyScalar(0.92 + R() * 0.12); tc.set([C.r, C.g, C.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.computeVertexNormals();
  const terr = new THREE.Mesh(tg, fx(flat(), { ground: 3 })); terr.receiveShadow = true; scene.add(tiles(terr, (x, z) => Math.abs(x) < 284 && Math.abs(z) < 284)); // under byen ligger det gate og fortau
  scene.add(G.water = makeWater());

  // --- Fjell rundt fjorden ---
  N.fjell(); { const L = [], r = rng(77), legg = (x, z, s) => { const h = terrainH(x, z); L.push({ x, z, y: h - s * 0.22, r: r() * TAU, s, sy: 0.7 + r() * 0.5, c: [0xffffff, 0xd8dcd8, 0xe8e0d4][(r() * 3) | 0] }); };
    for (let k = 0; k < 170; k++) { const a = r() * TAU, d = 319.5 + r() * r() * 9, q = 1 / Math.pow(Math.cos(a) ** 8 + Math.sin(a) ** 8, 1 / 8), x = Math.cos(a) * d * q, z = Math.sin(a) * d * q; if (z < 270 && (z > -300 || Math.abs(x) > 24)) legg(x, z, d < 322.5 ? 0.3 + r() * 0.4 : 0.6 + r() * 1.5); }
    for (let k = 0; k < 60; k++) { const a = r() * TAU, d = 65.5 + r() * 5, x = ISLE.x + Math.sin(a) * d, z = ISLE.z + Math.cos(a) * d; if (Math.abs(x) > 16 || z < ISLE.z) legg(x, z, 0.35 + r() * 1.1); } for (let k = 0; k < 46; k++) legg((k % 2 ? 1 : -1) * (10.4 + r() * 2.4), -302 - r() * 138, 0.3 + r() * 0.6);
    for (let v = 0; v < 3; v++) TI.ting(`berg${v}`, L.filter((_, k) => k % 3 === v), (f, n) => TI.berg(f, n, v), true, { r: 2, h: 0.4, maks: 420 }); }

  // --- Veier ---
  road.box(0, -0.4, 0, 2 * HALF + 2 * ROAD + 4, 0.4, 2 * HALF + 2 * ROAD + 4, 0x4b4e56);
  road.box(0, -0.39, -372, 14, 0.4, 158, 0x4b4e56); solid.med(TI.PLANK, () => { const L = PIER.z1 - PIER.z0, m = (PIER.z0 + PIER.z1) / 2; solid.box(PIER.x, -0.35, m, 9.9, 0.55, L, 0x9a7a58, { bottom: true }); for (const s of [-1, 1]) { solid.rund(PIER.x + s * 4.95, -0.42, m, 0.2, 0.64, L, 0x6e5238, 0.04); solid.rund(PIER.x + s * 4.78, 0.2, m, 0.2, 0.14, L, 0x7a5c40, 0.04); } solid.rund(PIER.x, -0.42, PIER.z1, 10, 0.64, 0.2, 0x6e5238, 0.04); });
  const Y = 0.02, line = (x, z, w, d, c = 0xe8e6da) => paint.quad([x - w / 2, Y, z + d / 2], [x + w / 2, Y, z + d / 2], [x + w / 2, Y, z - d / 2], [x - w / 2, Y, z - d / 2], c);
  for (let i = 0; i <= 8; i++) for (let j = 0; j < 8; j++) {
    const p = roadPos(i), q = blockPos(j);
    for (let k = -4; k <= 4; k++) { line(p, q + k * 6, 0.18, 3, 0xf2c94c); line(q + k * 6, p, 3, 0.18, 0xf2c94c); }
    for (const e of [-1, 1]) for (let k = -3; k <= 3; k++) { line(p + k * 1.7, q + e * 26.4, 0.75, 2.6); line(q + e * 26.4, p + k * 1.7, 2.6, 0.75); }
  }
  for (let k = 0; k < 24; k++) line(0, -300 - k * 6, 0.18, 3, 0xf2c94c);
  const rekk = []; for (let k = 0; k < 24; k++) { for (const s of [-1, 1]) rekk.push({ x: s * 7.3, z: -298 - k * 6, y: 0 }); } TI.ting('rekkverk', rekk, TI.rekkverk, true, { r: 3.2, h: 0.5, maks: 300 });
  addBoxCollider(-7.3, -367, 0.4, 144, 1); addBoxCollider(7.3, -367, 0.4, 144, 1);

  // --- Byggeklosser ---
  let wall = 0xffffff; const med = (g, lay, fn) => { const k = g.lay; g.lay = lay; fn(); g.lay = k; }; // wall: fargen på huset som får vinduer. med: overflate på det som bygges i fn
  const window = (x, y, z, face, w = 1.1, h = 1.35, st = 7) => { // face: 0=+z 1=+x 2=-z 3=-x. st: vindusstil i shade.js
    win.fw = [st, w, h, 7]; F.vindu(x, y, z, face, w, h, st, wall);
    win.seed = R2();
    const v = Math.floor(R() * 4) / 4, uv = [v, 0, v + 0.25, 1], a = w / 2, o = 0.05;
    if (face === 0) win.quad([x - a, y, z + o], [x + a, y, z + o], [x + a, y + h, z + o], [x - a, y + h, z + o], 0xffffff, uv);
    if (face === 2) win.quad([x + a, y, z - o], [x - a, y, z - o], [x - a, y + h, z - o], [x + a, y + h, z - o], 0xffffff, uv);
    if (face === 1) win.quad([x + o, y, z + a], [x + o, y, z - a], [x + o, y + h, z - a], [x + o, y + h, z + a], 0xffffff, uv);
    if (face === 3) win.quad([x - o, y, z - a], [x - o, y, z + a], [x - o, y + h, z + a], [x - o, y + h, z - a], 0xffffff, uv);
  };
  const winRow = (x, z, w, d, y, gap = 2.4, faces = [0, 1, 2, 3]) => {
    for (const f of faces) { const L = f % 2 ? d : w, n = Math.max(1, Math.floor((L - 1) / gap)); for (let k = 0; k < n; k++) { const s = (k - (n - 1) / 2) * gap; if (f === 0) window(x + s, y, z + d / 2, 0); if (f === 2) window(x + s, y, z - d / 2, 2); if (f === 1) window(x + w / 2, y, z + s, 1); if (f === 3) window(x - w / 2, y, z + s, 3); } }
  };
  const HOUSE = [0xa8322a, 0x9c2b25, 0xeee8da, 0xe9e2d0, 0xdc9f34, 0x4f7560, 0x3f6385, 0xc9b58c, 0xb5533a, 0x7f97a3, 0xd8b9a0, 0x5d4a6e];
  const house = (x, z, w, d, axis, col, fl = 2, doorFace = 0) => {
    const h = fl * 2.8 + 0.6; wall = col; med(solid, LAY.stein, () => solid.box(x, 0.1, z, w + 0.2, 0.7, d + 0.2, 0x8d8f92)); const T = { x, z, w, d, axis, h, rh: (axis === 'x' ? d : w) * 0.36, col, s: doorFace ? -1 : 1, fl, brygge: fl === 3 }; wood.lay = F.tre(T); wood.box(x, 0.7, z, w, h - 0.6, d, col, { uv: [6, 3], noTop: true });
    const rh = (axis === 'x' ? d : w) * 0.36; const rc = pick([0x3a3d42, 0x5a3b32, 0x8a4232, 0x2e3a3a], R);
    solid.roof = rc === 0x8a4232 || rc === 0x5a3b32 || fl === 3 ? LAY.takstein : LAY.skifer; med(solid, wood.lay, () => solid.gable(x, h + 0.1, z, w, rh, d, rc, axis, col)); solid.roof = LAY.skifer; snowRoof(x, h + 0.1, z, w, rh, d, axis, 0.5, true); { const cx = x + (axis === 'x' ? w * 0.22 : 0), cz = z + (axis === 'x' ? 0 : d * 0.22), ct = h + rh * 1.2 + 0.6; med(solid, LAY.tegl, () => solid.box(cx, h + rh * 0.45, cz, 0.9, rh * 0.75 + 0.6, 0.9, 0x9a5a48)); solid.box(cx, ct, cz, 1.06, 0.14, 1.06, 0x6f4034); solid.box(cx, ct + 0.14, cz, 0.42, 0.3, 0.42, 0x3a3230); chimneys.push([cx, ct + 0.5, cz]); }
    { const e = axis === 'x', L = (e ? d : w) / 2 + 0.52, hw = (e ? w : d) + 1, yy = h + 0.1 - 0.5 * (rh / ((e ? d : w) / 2)); for (const q of [-1, 1]) { if (e) solid.box(x, yy - 0.1, z + q * L, hw, 0.14, 0.12, 0xf2efe8, { bottom: true }); else solid.box(x + q * L, yy - 0.1, z, 0.12, 0.14, hw, 0xf2efe8, { bottom: true }); } }
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) solid.box(x + a * w / 2, 0.7, z + b * d / 2, 0.22, h - 0.6, 0.22, 0xffffff);
    for (let f = 0; f < fl; f++) winRow(x, z, w, d, 1.5 + f * 2.8);
    const s = doorFace ? -1 : 1; T.dor = [0x3c5a48, 0x8a2a2a, 0x2f4a6a, 0x6a4326][(R2() * 4) | 0]; med(solid, LAY.spiler, () => solid.box(x, 0.3, z + s * (d / 2 + 0.05), 1.3, 2.3, 0.16, T.dor)); { const dz = z + s * (d / 2 + 0.16); wreath(x, 1.75, dz, s); neon.box(x + 0.95, 2.15, dz, 0.16, 0.26, 0.16, 0xffcf8a); glow(x, z + s * (d / 2 + 2), 5.5, 0xffb060, 0.62); halo(x + 0.95, 2.28, dz + s * 0.12, 0.9, 0xffb868); } solid.box(x, 2.7, z + s * (d / 2 + 0.7), 2.4, 0.14, 1.5, 0x3a3d42); solid.box(x, 0.1, z + s * (d / 2 + 0.7), 2.4, 0.25, 1.5, 0xb0b2b5);
    addBoxCollider(x, z, w + 0.2, d + 0.2);
    if (Math.abs(x + 180) > 1 || Math.abs(z + 186) > 1) doors.push({ key: `hus${doors.length}`, x, z: z + s * (d / 2 + 1.25), id: 'stue', name: pick(['Hos familien Lunde', 'Hos Gunvor', 'Hos Solveig og Per', 'Hos enkefru Berg', 'Hos Tor-Arne', 'Hos fam. Nådeland'], R), back: s < 0 });
  };
  const tower = (x, z, w, d, h, col, G2 = office, gate = null, look = null) => {
    const v = F.velg({ x, z, w, d, h, col, apt: G2 === apt, gate, look }); col = v.col; G2.lay = v.lay; G2.win = v.win; solid.lay = LAY.grovpuss;
    G2.seed = R2(); snowG.box(x, h + 0.9, z, w + 0.1, 0.24, d + 0.1, 0xffffff); for (let k = 0; k < 3; k++) { const vx = x + (R2() - 0.5) * w * 0.7, vz = z + d * (0.12 + R2() * 0.25), q = 0.8 + R2() * 1.2; solid.box(vx, h + 0.9, vz, q, 0.7 + R2(), q, 0xa4a9ae); } solid.cyl(x - w * 0.32, h + 0.9, z - d * 0.3, 0.06, 0.03, 4.5, 5, 0x3a3f45);
    G2.box(x, 0.15, z, w, h, d, col, { uv: [13.2, 13.2], noTop: true }); solid.box(x, h, z, w + 0.4, 0.9, d + 0.4, 0xb9bcc0, { top: 0x5a5e64, topLay: LAY.asfalt });
    solid.box(x + w * 0.2, h + 0.9, z - d * 0.15, w * 0.3, 2.4, d * 0.3, 0x8b9096); solid.lay = LAY.stein; solid.box(x, 0.15, z, w + 0.3, v.win.slice(1).some((q) => q > 7) ? 0.45 : 1, d + 0.3, 0x6c7076); solid.lay = 0; addBoxCollider(x, z, w + 0.3, d + 0.3, h + 1);
  };
  const board = (x, y, z, w, h, r, tex, glowK = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.15 }));
    F.skilt(x, y, z, w, h, r); m.position.set(x, y, z); m.rotation.y = r; m.userData.mirror = 1; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); nightMats.push([m.material, glowK, 0.15]); return m;
  };
  const cross = (g, x, y, z, s, col, axis = 'x') => { g.box(x, y, z, s * 0.14, s, s * 0.14, col); axis === 'x' ? g.box(x, y + s * 0.6, z, s * 0.62, s * 0.14, s * 0.14, col) : g.box(x, y + s * 0.6, z, s * 0.14, s * 0.14, s * 0.62, col); };
  const tree = (x, z, kind = R() < 0.6 ? 'g' : 'b') => { (kind === 'g' ? spruce : Math.abs(x - 36) < 30 && Math.abs(z + 36) < 30 ? eden : birch).push({ x, z, r: R() * 6, s: 0.8 + R() * 0.7 }); addBoxCollider(x, z, 0.5, 0.5, 6); };
  const store = (x, z, name, sub, bg, fg) => {
    F.butikk({ x, z, bg, port: name === 'DAMASKUS BIL' }); med(solid, LAY.malttegl, () => solid.box(x, 0.15, z - 9, 34, 6, 20, 0xe7e4dc, { top: 0x6a6e74, topLay: LAY.asfalt })); solid.box(x, 5, z + 1.4, 35, 1.6, 0.8, bg); addBoxCollider(x, z - 9, 34, 20, 7);
    shopWin(x, 0.6, z + 1.12, 26, 3.4); glow(x - 8, z + 5, 10, 0xffc478, 0.8); glow(x + 8, z + 5, 10, 0xffc478, 0.8); glow(x, z + 6, 9, new THREE.Color(bg).lerp(new THREE.Color(0xffffff), 0.35).getHex(), 0.6); halo(x, 7, z + 2, 9, bg === '#e8edf2' ? 0x8fc0ff : new THREE.Color(bg).getHex()); snowG.box(x, 6.15, z - 9, 34, 0.24, 20, 0xffffff); for (let k = -4; k <= 4; k++) solid.box(x + k * 3.2, 0.5, z + 1.15, 0.14, 3.6, 0.14, 0x33373c);
    board(x, 6.9, z + 1.5, 18, 3.4, 0, signTex(name, sub, bg, fg, 1024, 194)); solid.box(x, 5, z + 1.2, 18.4, 3.8, 0.3, 0x33373c);
    for (let k = -4; k <= 4; k++) paint.quad([x + k * 5 - 0.07, 0.18, z + 22], [x + k * 5 + 0.07, 0.18, z + 22], [x + k * 5 + 0.07, 0.18, z + 14], [x + k * 5 - 0.07, 0.18, z + 14], 0xffffff);
  };

  // Utstillingsvindu mot +z med varer innenfor
  const shopWin = (x, y, z, w, h) => { shop.seed = R2(); shop.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], 0xffffff, [0, 0, Math.round(w / h) / 2, 1]); };
  // Snølag på saltak, med kant og istapper. Hele laget synker ned i taket når det ikke er snø.
  const snowRoof = (x, y, z, w, h, d, axis, over = 0.5, ice = false) => {
    const P = (l, up, s) => (axis === 'x' ? [x + l, y + up, z + s] : [x + s, y + up, z - l]), Lo = (axis === 'x' ? w : d) / 2 + over + 0.04, S = (axis === 'x' ? d : w) / 2, k = h / S, e = S + over + 0.06, dn = -k * (over + 0.06), t = 0.24;
    for (const q of [-1, 1]) { const A = P(-Lo * q, dn + t, e * q), B = P(Lo * q, dn + t, e * q), C2 = P(Lo * q, h + t * 1.15, 0), D = P(-Lo * q, h + t * 1.15, 0); snowG.quad(A, B, C2, D, 0xffffff); snowG.quad(P(-Lo * q, dn - 0.02, e * q), P(Lo * q, dn - 0.02, e * q), B, A, 0xf0f4fa);
      for (const g of [-1, 1]) { const a = P(g * Lo, dn, e * q), b = P(g * Lo, dn + t, e * q), c = P(g * Lo, h + t * 1.15, 0), f = P(g * Lo, h, 0); g * q > 0 ? snowG.quad(a, f, c, b, 0xf0f4fa) : snowG.quad(f, a, b, c, 0xf0f4fa); }
      if (ice) for (let i = 0; i < 9; i++) { const l = (R2() * 2 - 1) * Lo * 0.96, len = 0.16 + R2() * R2() * 0.7, a = P(l - 0.045 * q, dn, e * q), b = P(l + 0.045 * q, dn, e * q), c = P(l, dn - len, e * q); snowG.tri(c, b, a, 0xcfe4ff); } }
  };
  const wreath = (x, y, z, s) => kranser.push({ x, y, z: z + s * 0.02, r: s > 0 ? 0 : Math.PI }); wreath.lykt = kranser;
  const kit = { solid, wood, win, neon, snowG, paint, ground, shop, board, snowRoof, shopWin, wreath, glow, halo, window, R: R2, scene, lamps, makeInst, addBoxCollider, roadPos, blockPos, spruce, birch };

  // Fredheim: huset Jonas og Lydia kan flytte inn i, med mellombygg og garasje med tre porter (se garage.js og hjem.js)
  const BRUKT = [192, 462], fredheim = (x, z) => {
    const V = 0x3f4d52, H = 0xf4f1e8, EIK = 0x9a6236, TAK = 0x2b2f33, hx = x - 11, hz = z + 12, gx = PLACES.fredheim.x, gz = z + 11.5, gf = gz + 5.25, lag = LAY.panel;
    house(hx, hz, 15, 9.5, 'x', V, 2); Object.assign(doors.at(-1), { key: 'fredheim', id: 'fredheim', name: 'Fredheim', egen: true });
    // Garasjen: samme kledning, saltak og tre leddporter i eik med lys over
    F.tre({ x: gx, z: gz, lay: 'panel' }); wood.lay = lag; wall = V; med(solid, LAY.stein, () => solid.box(gx, 0.1, gz, 17.6, 0.5, 10.7, 0x8d8f92)); wood.box(gx, 0.6, gz, 17.4, 3.1, 10.5, V, { uv: [6, 3], noTop: true }); solid.roof = LAY.skifer; med(solid, lag, () => solid.gable(gx, 3.6, gz, 17.4, 3, 10.5, TAK, 'x', V)); snowRoof(gx, 3.6, gz, 17.4, 3, 10.5, 'x', 0.5, true); addBoxCollider(gx, gz, 17.6, 10.7);
    solid.med(TI.GLATT, () => { for (const q of [-1, 1]) solid.box(gx, 3.2, gz + q * 5.76, 18.4, 0.16, 0.13, H, { bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) solid.box(gx + a * 8.7, 0.6, gz + b * 5.25, 0.22, 3.1, 0.22, H); });
    for (let k = -1; k <= 1; k++) { const p = gx + k * 5.5; solid.med(TI.GLATT, () => { for (const s of [-1, 1]) solid.rund(p + s * 2.38, 0.15, gf + 0.06, 0.2, 2.85, 0.16, H, 0.02); solid.rund(p, 2.9, gf + 0.06, 5.1, 0.22, 0.2, H, 0.02); solid.box(p, 0.12, gf + 0.1, 4.7, 0.08, 0.4, 0x9a9da0); });
      solid.med(TI.PLANK, () => { for (let j = 0; j < 5; j++) solid.rund(p, 0.2 + j * 0.54, gf + 0.03, 4.56, 0.525, 0.07, j % 2 ? EIK : 0x925b31, 0.012); }); for (let j = 0; j < 4; j++) { const q = p - 1.65 + j * 1.1; solid.med(TI.GLATT, () => solid.rund(q, 2.44, gf + 0.09, 0.86, 0.36, 0.04, TAK, 0.02)); neon.rund(q, 2.49, gf + 0.115, 0.74, 0.26, 0.02, 0xffc67a, 0.01); } solid.med(TI.GLATT, () => solid.rund(p, 0.95, gf + 0.09, 0.4, 0.05, 0.06, 0x24272b, 0.015)); glow(p, gf + 3, 5.5, 0xffb868, 0.6); }
    for (const k of [-1.5, -0.5, 0.5, 1.5]) { const p = gx + k * 5.5; solid.med(TI.GLATT, () => solid.rund(p, 2.15, gf + 0.1, 0.16, 0.5, 0.16, 0x24272b, 0.02)); for (const y of [2.09, 2.65]) neon.rund(p, y, gf + 0.1, 0.12, 0.05, 0.12, 0xffd69a, 0.01); halo(p, 2.4, gf + 0.3, 1.5, 0xffb868); }
    // Mellombygget med takterrasse
    const mx = (hx + 7.5 + gx - 8.7) / 2, mw = gx - 8.7 - hx - 7.5, mz = z + 9.8; med(solid, LAY.stein, () => solid.box(mx, 0.1, mz, mw, 0.5, 6.2, 0x8d8f92)); wood.box(mx, 0.6, mz, mw, 2.5, 6, V, { uv: [6, 3], noTop: true }); addBoxCollider(mx, mz, mw, 6.2); solid.med(TI.PLANK, () => solid.box(mx, 3.05, mz, mw, 0.16, 6.4, 0x8a6a4a, { bottom: true })); wall = V; for (const s of [-1, 1]) window(mx + s * 1.4, 0.95, mz + 3, 0, 1.7, 1.75);
    solid.med(TI.GLATT, () => { for (let k = 0; k <= 4; k++) solid.rund(mx - mw / 2 + 0.1 + (k / 4) * (mw - 0.2), 3.2, mz + 3.05, 0.07, 0.95, 0.07, H, 0.01); for (const y of [3.45, 3.75, 4.1]) solid.rund(mx, y, mz + 3.05, mw, 0.05, 0.05, H, 0.01); }); snowG.box(mx, 3.2, mz - 0.1, mw - 0.1, 0.18, 5.9, 0xffffff);
    // Lyslenker langs takskjeggene
    for (const [a, b, y, q] of [[gx - 9.1, gx + 9.1, 3.16, gf + 0.58], [mx - mw / 2, mx + mw / 2, 4.06, mz + 3.12]]) for (let p = a, k = 0; p <= b; p += 0.45, k++) TI.paere(neon, p, y - Math.abs(Math.sin(k * 0.52)) * 0.09, q, 0.045, 0xffd890);
    // Innkjørsel, gangvei, skilt og hage
    med(ground, TI.BRO, () => { ground.box(gx, 0.1, z + 21.1, 16.8, 0.09, 8.2, 0x8f8a84); ground.box(hx, 0.1, z + 21.2, 2, 0.09, 6.8, 0xa49a8c); }); const sx = x - 4.2, sz = z + 23.2, tex = [signTex('LEDIG', 'Fredheim. Nøkkelen ligger under matta.', '#f4f1e8', '#a8322a', 512, 174), signTex('FREDHEIM', 'Jonas & Lydia', '#2c3a3e', '#ffe0a0', 512, 174)]; solid.ved(sx, 0.72, sz - 0.1, () => TI.stolpeskilt(solid, 2.9, 0.98)); const m = board(sx, 1.44, sz, 2.9, 0.98, 0, tex[0]); G.fredheim = (solgt) => { m.material.map = m.material.emissiveMap = tex[+solgt]; }; glow(sx, sz + 1.5, 4, 0xffc890, 0.5);
    for (const q of [x - 23.6, x + 23.7]) hedges.push({ x: q, z: z + 15.5, s: 1 }); for (const [a, b, s] of [[-20.6, 21.5, 0.62], [-7, 21.8, 0.42]]) { spruce.push({ x: x + a, z: z + b, r: s, s }); addBoxCollider(x + a, z + b, 0.5, 0.5, 6); } benches.push({ x: hx - 4, z: z + 18.6, r: 0, c: EIK }); birch.push({ x: x + 0.4, z: z + 1.5, r: 2, s: 1.05 }); addBoxCollider(x + 0.4, z + 1.5, 0.5, 0.5, 6);
    doors.push({ key: 'garasje', x: gx, z: gf + 1.25, id: 'garasje', name: 'Garasjen på Fredheim', egen: true });
  };

  // To blokker er blitt butikker, og ett kvartal med tårn er blitt bibliotek. De bruker opp like mange tilfeldige tall som før, så resten av byen står stille.
  const RUSED = [22, 25, 12, 52];
  // --- Kvartalene ---
  const plen = (x, z) => { // høyden på plenen her, eller null der det ikke gror
    const bi = Math.round(x / PITCH + 3.5), bj = Math.round(z / PITCH + 3.5), dx = Math.abs(x - blockPos(bi)), dz = Math.abs(z - blockPos(bj)); if (bi < 0 || bj < 0 || bi > 7 || bj > 7) { const h = z < -290 && Math.hypot(x - ISLE.x, z - ISLE.z) < 80 ? terrainH(x, z) : -9; return h > 0.4 && !blocked(x, z) ? h : null; }
    if (dx > 24.3 || dz > 24.3 || !lawns.has(bi + ',' + bj) || blocked(x, z)) return null; if (bi === 4 && bj === 3 && (dx < 1.7 || dz < 1.7 || Math.hypot(dx, dz) < 9.3)) return null; return 0.16; };
  for (let bi = 0; bi < 8; bi++) for (let bj = 0; bj < 8; bj++) {
    const x = blockPos(bi), z = blockPos(bj), id = bi + ',' + bj;
    ground.box(x, -0.3, z, 58, 0.45, 58, 0xa2a4a5); // fortau med kantstein
    for (const e of [-1, 1]) { paint.quad([x - 29, 0.156, z + e * 28.8 + 0.2], [x + 29, 0.156, z + e * 28.8 + 0.2], [x + 29, 0.156, z + e * 28.8 - 0.2], [x - 29, 0.156, z + e * 28.8 - 0.2], 0xc9cbca); paint.quad([x + e * 28.8 - 0.2, 0.156, z + 29], [x + e * 28.8 + 0.2, 0.156, z + 29], [x + e * 28.8 + 0.2, 0.156, z - 29], [x + e * 28.8 - 0.2, 0.156, z - 29], 0xc9cbca); }
    const down = Math.abs(bi - 3.5) < 2 && Math.abs(bj - 3.5) < 2;
    const lot = (c) => { ground.box(x, 0, z, 49, 0.17, 49, c); C.set(c); if (C.g > C.r * 1.12) lawns.add(id); };
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (const k of [-12, 12]) { const s = a || b; lamps.push({ x: x + (a ? a * 28 : id === '0,4' && b > 0 && k * s > 0 ? 21.5 : k * s), z: z + (b ? b * 28 : k * s), r: Math.atan2(a, b) }); }
    if (R() < 0.7) bins.push({ x: x + 27, z: z + 20 * (R() - 0.5), c: pick([0x2f6e4a, 0x3a5f8a, 0xc4652f], R) });
    if (R() < 0.5) benches.push({ x: x + 20 * (R() - 0.5), z: z + 26.6, r: 0, c: 0x8a5a36 });

    if (id === '3,3') { // Allmennkirken: tre tårn, ett for hver i Treenigheten
      lot(0xb9b8b0); const cx = x, cz = z - 4; byggDomkirke(cx, cz, nightMats);
      glow(cx, cz + 28, 13, 0xffd0a0, 0.9); glow(cx, cz + 25, 7, 0xffb070, 0.7); for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) glow(cx + s * (k === 1 ? 20 : 13), cz - 14 + k * 8 + (k > 1 ? 3 : 0), 4.5, [0xff8a5a, 0x6fc0ff, 0xffd060, 0xc08aff][k], 0.7); halo(cx + s * 11.2, 45.4, cz + 18.2, 4, 0xffd98a); }
      cross(neon, cx, 66.2, cz - 4, 3.2, 0xffe08a); halo(cx, 68, cz - 4, 10, 0xffd98a); halo(cx, 15.1, cz + 22.8, 9, 0xffb890);
      for (let k = 0; k < 3; k++) solid.box(cx, 0.1, cz + 23 + k * 0.5, 10 - k, 0.5 - k * 0.14, 1.2, 0xbcb6a8);
      addBoxCollider(cx, cz + 3, 20.6, 30); addBoxCollider(cx, cz - 4, 36.6, 12.4); addBoxCollider(cx, cz + 18, 30.6, 8.8); addBoxCollider(cx, cz - 12.4, 14, 13.6);
      board(cx, 3.06, cz + 22.47, 3.4, 0.42, 0, signTex('ALLMENNKIRKEN', '', '#4a4538', '#ffd98a', 1024, 128), 1.1);
      for (const s of [-1, 1]) { tree(cx + s * 21, cz + 12, 'b'); tree(cx + s * 21, cz - 18, 'g'); }
      TI.ting('skrift', [{ x: x - 16, z: z + 23 }], TI.skriftestol, true); neon.rund(x - 16, 2.52, z + 24.02, 0.9, 0.05, 0.04, 0xb06cff, 0.015); glow(x - 16, z + 26, 5, 0xa060ff, 0.8); halo(x - 16, 1.8, z + 24.3, 3, 0xa060ff); addBoxCollider(x - 16, z + 23, 2.6, 2); solid.lay = 0;
    } else if (id === '4,3') { // Edens hage
      lot(0x5d9748); ground.cyl(x, 0.1, z, 9, 9, 0.12, 72, 0xd8cdb4); ground.box(x, 0.1, z, 3, 0.11, 49, 0xd8cdb4); ground.box(x, 0.1, z, 49, 0.11, 3, 0xd8cdb4);
      TI.ting('fontene', [{ x, z }], TI.fontene, null, { r: 6 }); TI.fontenevann(x, 0.15, z); addBoxCollider(x, z, 8, 8, 2);
      for (let k = 0; k < 16; k++) { const a = R() * TAU, r = 14 + R() * 9; const tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; if (Math.abs(tx - x) > 3 && Math.abs(tz - z) > 3) tree(tx, tz, 'b'); }
      glow(x, z, 12, 0x58c8e8, 0.8); halo(x, 1.4, z, 7, 0x4fb8d8); const ax = x + 14, az = z + 14; eden.push({ x: ax, z: az, r: 1, s: 1.8, c: 0xffffff, apple: 1 }); addBoxCollider(ax, az, 0.9, 0.9); board(ax, 1.5, az + 2.2, 3.4, 1, 0, signTex('IKKE SPIS EPLENE', 'Hilsen Gud', '#f7f2dd', '#7a2020', 512, 150)); solid.ved(ax, 1.5, az + 2.12, () => TI.stolpeskilt(solid, 3.4, 1));
    } else if (id === '3,4') { // Torget
      med(ground, TI.BRO, () => lot(0xb7a58f)); const boder = [[], [], []], pynt = []; for (let k = 0; k < 6; k++) { const sx = x - 15 + (k % 3) * 15, sz = z + (k < 3 ? -13 : 15), c = [0xd84a4a, 0x3f7d58, 0xe0a83a][k % 3]; boder[k % 3].push({ x: sx, z: sz }); snowRoof(sx, 2.8, sz, 5.4, 1.2, 3.4, 'x', 0.2); neon.ror([[sx - 2.3, 2.74, sz], [sx + 2.3, 2.74, sz]], 0.035, 6, 0xffd890); addBoxCollider(sx, sz, 5, 2.6, 2); } boder.forEach((l, k) => TI.ting(`bod${k}`, l, (f, n) => TI.bod(f, n, k, [0xc23a3a, 0x3a7a54, 0xdc9a34][k]), true, { r: 4, k: 0.42, grovskygge: true }));
      spruce.push({ x, z, r: 0, s: 3.2 }); addBoxCollider(x, z, 2, 2); for (let k = 0; k < 90; k++) { const t = k / 90, a = k * 0.62, r = (1 - t) * 5.9 + 0.3; TI.paere(neon, x + Math.cos(a) * r, 4.1 + t * 17, z + Math.sin(a) * r, 0.1, [0xffd166, 0xff5d5d, 0x7cf5a5, 0x7cc8ff][k % 4]); pynt.push({ x: x + Math.cos(a + 0.31) * r * 1.01, z: z + Math.sin(a + 0.31) * r * 1.01, y: 3.75 + t * 17, s: 1.25 - t * 0.4, c: [0xd01c2c, 0xe6b040, 0xd01c2c, 0xdfe4ec][k % 4] }); halo(x + Math.cos(a) * r, 4.1 + t * 17, z + Math.sin(a) * r, 1.5, [0xffc050, 0xff5040, 0x50e888, 0x60b0ff][k % 4], 0.5); } glow(x, z, 15, 0xffc070, 1); halo(x, 23, z, 12, 0xffd070); cross(neon, x, 21, z, 2.4, 0xffe08a); TI.ting('kule', pynt, TI.julekule, true, { r: 1, h: 0, k: 0.5, skygge: false });
    } else if (id === '4,4') { // Mammon Tower
      lot(0x2f3136); office.seed = 0.371; { const v = F.velg({ x, z, w: 30, d: 30, h: 52.8, col: 0xffcf5a, look: [6, 'fliser', null], dor: false, tak: false, fin: 0xb8860b }); office.lay = v.lay; office.win = v.win; F.velg({ x, z, w: 22, d: 22, h: 39.6, base: 52.9, col: 0xffd873, look: [6, 'fliser', null], dor: false, tak: false, fin: 0xb8860b }); } for (const [a, b] of [[0, 20], [0, -20], [20, 0], [-20, 0]]) glow(x + a, z + b, 13, 0xffc030, 0.85); halo(x, 109, z, 22, 0xffc840); office.box(x, 0.15, z, 30, 52.8, 30, 0xffcf5a, { uv: [13.2, 13.2], noTop: true }); office.box(x, 52.9, z, 22, 39.6, 22, 0xffd873, { uv: [13.2, 13.2], noTop: true }); solid.box(x, 52.8, z, 31, 1, 31, 0xd4a017); solid.box(x, 92.4, z, 23, 1, 23, 0xd4a017); solid.cyl(x, 93.4, z, 6, 0, 16, 4, 0xffd23f); solid.box(x, 0.15, z, 31, 5, 31, 0x1e1e22); addBoxCollider(x, z, 31, 31, 120);
      for (const [dx, dz, r] of [[0, 15.7, 0], [0, -15.7, Math.PI], [15.7, 0, Math.PI / 2], [-15.7, 0, -Math.PI / 2]]) board(x + dx, 3, z + dz, 24, 4, r, signTex('MAMMON EIENDOM AS', 'Alt har en pris', '#15120a', '#ffd23f', 1024, 170), 1.5);
      for (let k = -1; k <= 1; k++) neon.box(x + k * 7, 0.15, z + 15.6, 3, 0.3, 0.1, 0xffd23f);
    } else if (id === '6,3') { // Bensinstasjon
      lot(0x6a6d72); const pumper = []; solid.box(x, 0.15, z - 14, 24, 5, 12, 0xf2f2f2, { top: 0x666a70 }); addBoxCollider(x, z - 14, 24, 12, 6); shopWin(x, 0.6, z - 7.9, 18, 2.8); glow(x, z + 6, 17, 0xfff0d8, 1); glow(x, z + 8, 12, 0xff6050, 0.45); snowG.box(x, 6.5, z + 6, 28, 0.24, 12, 0xffffff); snowG.box(x, 5.15, z - 14, 24, 0.24, 12, 0xffffff); board(x, 4.6, z - 7.8, 14, 2, 0, signTex('SIRKEL NÅDE', '', '#d02a2a', '#fff', 1024, 146), 1.3);
      solid.med(TI.GLATT, () => { solid.rund(x, 5.6, z + 6, 28, 0.9, 12, 0xd02a2a, 0.14, 1); solid.rund(x, 5.86, z + 6, 28.06, 0.16, 12.06, 0xf6f4ee, 0.06, 1); solid.rund(x, 5.575, z + 6, 27.4, 0.06, 11.4, 0xeceae4, 0.02, 1); }); for (let q = 0; q < 10; q++) { neon.rund(x - 11 + (q % 5) * 5.5, 5.55, z + 4 + (q > 4 ? 4 : 0), 1.7, 0.05, 0.7, 0xfff4dd, 0.02); } for (const s of [-10, 10]) { solid.med(TI.GLATT, () => solid.drei(x + s, 0.15, z + 6, [[0.34, 0], [0.34, 0.9, 1, 0xd02a2a], [0.3, 0.94, 1], [0.3, 5.3], [0.45, 5.46]], 18, 0xf6f6f4)); addBoxCollider(x + s, z + 6, 0.8, 0.8); pumper.push({ x: x + s * 0.4, z: z + 6 }); for (const e of [-1, 1]) neon.rund(x + s * 0.4, 1.5, z + 6 + e * 0.345, 0.66, 0.3, 0.02, 0x7cf5a5, 0.008); addBoxCollider(x + s * 0.4, z + 6, 1.1, 0.7, 2); } TI.ting('pumpe', pumper, TI.pumpe, true, { r: 1.5 });
    } else if (id === '1,5') { lot(0x55585e); store(x, z - 5, 'BØNNPRIS', 'Alltid billig i ånden', '#ffd400', '#c4161c'); } else if (id === '5,5') { lot(0x55585e); store(x, z - 5, 'REMI 3:16', 'Det frelste er ofte det beste', '#123a8c', '#ffffff'); } else if (id === '2,2') { lot(0x55585e); store(x, z - 5, 'KANA VINMONOPOL', 'Du tar med vannet, vi fikser resten', '#5b0f2e', '#f4d9a0'); } else if (id === '5,2') { lot(0x55585e); store(x, z - 5, 'NÅDESEN', 'Pølse, avis og tilgivelse', '#e8edf2', '#1f5f9e'); } else if (id === '7,5') { // Aldershjem
      lot(0x79a35c); wall = 0xd9b48a; wood.lay = LAY.panel; solid.roof = LAY.takstein; for (let f = 0; f < 3; f++) winRow(x, z - 8, 42, 14, 1.6 + f * 3.2, 3); wood.box(x, 0.15, z - 8, 42, 10.4, 14, 0xd9b48a, { uv: [6, 3], noTop: true }); solid.gable(x, 10.5, z - 8, 42, 4, 14, 0x5a3b32, 'x', 0xd9b48a); snowRoof(x, 10.5, z - 8, 42, 4, 14, 'x', 0.5, true); glow(x, z + 4, 14, 0xffc890, 0.7); addBoxCollider(x, z - 8, 42, 14); board(x, 11.3, z - 0.6, 18, 2, 0, signTex('METUSALEM OMSORGSSENTER', 'Aldersgrense 969 år', '#f7f2dd', '#4a3a6a', 1024, 114)); for (let k = 0; k < 6; k++) tree(x - 20 + k * 8, z + 19, 'b');
    } else if (id === '1,3') { for (let k = 0; k < RUSED[0]; k++) R(); lot(0x55585e); store(x, z - 5, 'FIKENBLADET', 'Klær siden 1. Mosebok', '#1f4a35', '#f7e6c0');
    } else if (id === '1,4') { // Damaskus Bil, med verkstedport og oppstillingsplass
      for (let k = 0; k < RUSED[1]; k++) R(); lot(0x55585e); store(x, z - 5, 'DAMASKUS BIL', 'Veien begynner her', '#14161c', '#ff5db1');
      solid.box(x + 12, 0.15, z - 3.76, 6.4, 4, 0.16, 0xffc04d); solid.box(x + 12, 0.15, z - 3.7, 5.8, 3.7, 0.16, 0x9aa0a8); for (let k = 1; k < 9; k++) solid.box(x + 12, 0.15 + k * 0.41, z - 3.6, 5.8, 0.04, 0.04, 0x6a7078); neon.box(x + 12, 4.3, z - 3.6, 5.6, 0.16, 0.1, 0xff5db1);
      board(x + 12, 3.0, z - 3.56, 3.2, 0.7, 0, signTex('VERKSTED', '', '#14161c', '#ffc04d', 512, 112)); paint.quad([x + 9.2, 0.182, z + 8], [x + 14.8, 0.182, z + 8], [x + 14.8, 0.182, z - 2.6], [x + 9.2, 0.182, z - 2.6], 0xffc04d); paint.quad([x + 9.4, 0.186, z + 7.8], [x + 14.6, 0.186, z + 7.8], [x + 14.6, 0.186, z - 2.4], [x + 9.4, 0.186, z - 2.4], 0x5e6168);
    } else if (id === '2,3') { // Nådevik bibliotek: teglbygg med søylegang, og en stabel bøker på plassen foran
      for (let k = 0; k < RUSED[2]; k++) R(); for (let k = 0; k < RUSED[3]; k++) R2(); med(ground, TI.BRO, () => lot(0xb7a58f)); const f = z + 4, cz = z - 6, T = 0x9c4f38, S = 0xe9dfc8, C = 0x4b7f70; F.bib({ x, z: cz, f, S }); solid.roof = LAY.skifer;
      med(solid, LAY.tegl, () => solid.box(x, 0.15, cz, 36, 9, 20, T)); solid.box(x, 0.15, cz, 36.5, 1.1, 20.5, 0xb9b0a0); solid.box(x, 8.7, cz, 36.9, 0.6, 20.9, S); med(solid, LAY.tegl, () => solid.gable(x, 9.3, cz, 36, 5, 20, C, 'x', T)); snowRoof(x, 9.3, cz, 36, 5, 20, 'x'); addBoxCollider(x, cz, 36.5, 20.5);
      for (const s of [-1, 1]) for (const zz of [f + 0.02, cz - 10.02]) solid.box(x + s * 17.7, 1.2, zz, 0.9, 7.5, 0.3, S);
      const pane = (a, y, b, w, h, side) => { win.fw = [9, w, h, 7]; win.seed = Math.abs(Math.sin(a * 7 + b * 3 + y)); const uv = [0.25, 0, 0.5, 1]; if (side) win.quad([a, y, b + side * w / 2], [a, y, b - side * w / 2], [a, y + h, b - side * w / 2], [a, y + h, b + side * w / 2], 0xffffff, uv); else win.quad([a - w / 2, y, b], [a + w / 2, y, b], [a + w / 2, y + h, b], [a - w / 2, y + h, b], 0xffffff, uv); };
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const a = x + s * (8.9 + k * 3.3); solid.box(a, 1.7, f, 2.3, 0.25, 0.4, S); solid.box(a, 6.6, f, 2.5, 0.35, 0.4, S); solid.box(a, 6.95, f, 0.5, 0.5, 0.44, S); pane(a, 1.95, f + 0.06, 1.9, 4.65); glow(a, f + 2.5, 4, 0xffc478, 0.6); }
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const b = cz - 7 + k * 4.6; solid.box(x + s * 18, 6.6, b, 0.4, 0.35, 2.5, S); pane(x + s * 18.06, 1.95, b, 1.9, 4.65, s); }
      // Søylegangen med gavl og en oppslått bok av gull
      solid.box(x, 0.12, f + 1.9, 15, 0.08, 4.2, S); solid.box(x, 6.6, f + 1.8, 14.6, 1.6, 4, S); solid.gable(x, 8.2, f + 1.8, 14.6, 3.2, 4, C, 'z', S, 0.35); snowRoof(x, 8.2, f + 1.8, 14.6, 3.2, 4, 'z', 0.35);
      for (const s of [-1, 1]) for (const a of [3, 6.3]) { const p = x + s * a; solid.box(p, 0.15, f + 3.1, 1.2, 0.3, 1.2, S); solid.cyl(p, 0.45, f + 3.1, 0.5, 0.41, 5.8, 14, 0xf4ecd8); solid.box(p, 6.25, f + 3.1, 1.2, 0.35, 1.2, S); addBoxCollider(p, f + 3.1, 1.1, 1.1); }
      for (const s of [-1, 1]) { neon.quad([x + (s < 0 ? -1.5 : 0), s < 0 ? 9 : 8.75, f + 3.86], [x + (s < 0 ? 0 : 1.5), s < 0 ? 8.75 : 9, f + 3.86], [x + (s < 0 ? 0 : 1.5), s < 0 ? 9.85 : 10.1, f + 3.86], [x + (s < 0 ? -1.5 : 0), s < 0 ? 10.1 : 9.85, f + 3.86], 0xffe08a); } neon.box(x, 8.75, f + 3.86, 0.08, 1.1, 0.06, 0x8a5a20); halo(x, 9.4, f + 4, 6, 0xffd070);
      board(x, 6.72, f + 3.84, 13.6, 1.36, 0, signTex('NÅDEVIK BIBLIOTEK', '', '#2c2140', '#ffe08a', 1024, 102), 1.4);
      solid.box(x, 0.15, f + 0.06, 3.2, 4.3, 0.2, S); for (const s of [-1, 1]) { solid.box(x + s * 0.68, 0.15, f + 0.16, 1.3, 3.5, 0.12, 0x5b3a22); solid.box(x + s * 0.68, 1.9, f + 0.23, 0.9, 1.4, 0.04, 0x7a5230); solid.box(x + s * 0.12, 1.45, f + 0.25, 0.07, 0.4, 0.07, 0xd9b45a); wreath(x + s * 0.68, 2.6, f + 0.28, 1); neon.box(x + s * 2.3, 2.7, f + 0.3, 0.26, 0.5, 0.26, 0xffcf8a); halo(x + s * 2.3, 2.95, f + 0.5, 2, 0xffb868); } neon.box(x, 3.78, f + 0.17, 2.5, 0.36, 0.06, 0xffd890); glow(x, f + 3, 8, 0xffc478, 0.9); glow(x, f + 9, 9, 0xffc478, 0.5);
      TI.ting('boker', [{ x: x - 14, z: z + 15 }], TI.boker, null); addBoxCollider(x - 14, z + 15, 4.2, 3, 2.6); glow(x - 14, z + 18, 5, 0xffc478, 0.6);
      for (const s of [-1, 1]) { spruce.push({ x: x + s * 21, z: z + 7, r: s, s: 0.75 }); addBoxCollider(x + s * 21, z + 7, 0.5, 0.5, 6); benches.push({ x: x + s * 8 + (s < 0 ? 1 : 0), z: z + 19, r: 0, c: 0x8a5a36 }); } board(x + 14, 1.5, z + 15, 4.4, 1.5, 0, signTex('ÅPENT FOR ALLE', 'Hysj er bare et forslag', '#f7f2dd', '#7a2020', 512, 174)); solid.ved(x + 14, 0.78, z + 14.9, () => TI.stolpeskilt(solid, 4.4, 1.46));
    } else if (id === '1,1') { // Bedehuset
      lot(0x6f9c55); house(x, z - 6, 16, 26, 'z', 0xf6f3ea, 2); cross(neon, x, 11.6, z + 7.3, 2.4, 0xffe08a); halo(x, 13, z + 7.5, 6, 0xffd98a); glow(x, z + 12, 10, 0xffc890, 0.8); board(x, 5.5, z + 7.2, 9, 1.3, 0, signTex('BEDEHUSET EBENESER', 'Ingen dans etter 21:00', '#ffffff', '#222222', 1024, 148)); board(x, 3.45, z + 7.24, 5.2, 0.95, 0, signTex('AMEN-NATION', '', '#2f3a24', '#ffd166', 512, 94)); for (let k = 0; k < 9; k++) tree(x + (k % 2 ? 19 : -19) + R() * 3, z - 20 + k * 4.6);
    } else if (id === '7,0') { // Himmelspretten
      lot(0x6f9c55); ramps.push({ x: x - 4, z, sx: 1, sz: 0, len: 34, w: 9, h: 9.5 }); board(x - 20, 4.6, z + 9, 9, 2.4, -Math.PI / 2, signTex('HIMMELSPRETTEN', 'Hopp på eget ansvar', '#1c66b8', '#fff', 1024, 270)); solid.med(TI.GLATT, () => { for (const e of [-1, 1]) solid.drei(x - 19.8, 0.1, z + 9 + e * 3, [[0.3, 0], [0.3, 0.1, 1], [0.12, 0.16], [0.1, 5.9]], 12, 0x555b62); solid.rund(x - 19.88, 3.32, z + 9, 0.16, 2.6, 9.2, 0x3a3e44, 0.05); });
    } else if (bj === 7 && bi < 4) { // Bryggen
      lot(0x9d9486); const cols = [0xb03a2e, 0xe0a83a, 0xf0ead8, 0xc4652f, 0x7a2f26, 0xd9c08a, 0x5f7f6a];
      for (let k = 0; k < 5; k++) { const hx = x - 19.2 + k * 9.6, c = cols[(k + bi * 3) % 7]; house(hx, z + 9, 9.2, 22, 'z', c, 3, 0); house(hx, z - 15, 9.2, 14, 'z', cols[(k + bi * 2 + 3) % 7], 2, 1); }
    } else if (bj === 7) { // Solstranda: pastell og neon
      lot(0xe6d8bd); const cols = [0xffb3c7, 0xa8e6e1, 0xffe0a3, 0xc9b6ff], nc = [0xff3fa4, 0x25e6e6, 0xffc53d, 0xa65bff], names = [['PARADIS HOTELL', 'Uten slange'], ['JORDAN SPA', 'Full neddykking'], ['CLUB KAPERNAUM', 'Åpent til siste salme'], ['MOTELL MANNA', 'Frokost fra oven']][bi - 4];
      for (let k = 0; k < 3; k++) { const hx = x - 16.5 + k * 16.5, h = [13.2, 19.8, 16.5][(k + bi) % 3], c = (k + bi) % 4; { const v = F.velg({ x: hx, z: z + 4, w: 14, d: 22, h, col: cols[c], apt: true, look: [k === 1 ? 3 : 2, 'puss', null], ph: (k + bi) % 2 ? 0 : 3, balk: [0, 2], dor: false }); apt.lay = v.lay; apt.win = v.win; } apt.seed = R2(); glow(hx, z + 20, 11, nc[c], 0.85); glow(hx, z + 27, 9, nc[(c + 1) % 4], 0.7); halo(hx, h * 0.5, z + 16, 12, nc[c]); halo(hx, h + 3, z + 15.6, 9, nc[(c + 1) % 4]); snowG.box(hx, h + 1, z + 4, 14.3, 0.24, 22.3, 0xffffff); apt.box(hx, 0.15, z + 4, 14, h, 22, cols[c], { uv: [13.2, 13.2], noTop: true }); solid.box(hx, h, z + 4, 14.5, 1, 22.5, 0xffffff); addBoxCollider(hx, z + 4, 14.3, 22.3, h + 1); solid.box(hx, h, z + 14.6, 3, 5, 1.4, cols[(c + 1) % 4]); for (let f = 1; f < h / 3.3; f++) neon.box(hx, f * 3.3 + 0.1, z + 15.06, 14.1, 0.14, 0.14, nc[c]); for (const s of [-1.6, 1.6]) neon.box(hx + s, 0.3, z + 15.2, 0.16, h + 4.6, 0.16, nc[(c + 1) % 4]); }
      board(x, 5.6, z + 15.4, 15, 2.6, 0, signTex(names[0], names[1], '#1a1030', '#ff8ad1', 1024, 178), 1.6); for (let k = 0; k < 5; k++) palms.push({ x: x - 22 + k * 11, z: z + 22.5, r: R() * 6, s: 0.9 + R() * 0.3 });
    } else if (down) {
      lot(0x8f9296); const cols = [0xffffff, 0xd8e6f2, 0xe9d9c4, 0xbfd0de];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const h = 13.2 * (1 + Math.floor(R() * 3)) + 6.6; tower(x + a * 12.4, z + b * 12.4, 20, 20, h, pick(cols, R), R() < 0.6 ? office : apt, [b > 0 ? 0 : 2, a > 0 ? 1 : 3]); }
    } else if (bj <= 1 || (bi === 0 && bj < 5) || (bi === 7 && bj < 3)) { // Villastrøk. I ett av kvartalene står Fredheim foran i stedet for tre vanlige hus
      const own = id === '0,4', n0 = [R.n, R2.n]; lot(0x6f9c55); for (let k = 0; k < (own ? 3 : 6); k++) { const hx = x - 16 + (k % 3) * 16, up = k < 3; house(hx, z + (up ? -13 : 13), 9 + R() * 1.5, 8.5, R() < 0.6 ? 'x' : 'z', pick(HOUSE, R), R() < 0.65 ? 2 : 1, up ? 1 : 0); if (k % 3) hedges.push({ x: hx - 8, z: z + (up ? -15 : 15), s: 1 }); }
      if (own) { for (const [g, n, m] of [[R, n0[0], BRUKT[0]], [R2, n0[1], BRUKT[1]]]) while (g.n < n + m) g(); fredheim(x, z); } else for (let k = 0; k < 6; k++) tree(x - 21 + k * 8.4, z + (R() - 0.5) * 4);
    } else { // Blandede blokker
      lot(0x7f9a68); const cols = [0xf0e2c8, 0xe8c9b0, 0xd7dfd2, 0xf2ead8, 0xcfd6de, 0xe3b9a0]; const h = [9.9, 13.2, 16.5][Math.floor(R() * 3)], c = pick(cols, R);
      if (R() < 0.5) { tower(x, z - 16, 44, 13, h, c, apt); tower(x, z + 16, 44, 13, h, pick(cols, R), apt); for (let k = 0; k < 5; k++) tree(x - 18 + k * 9, z + (R() - 0.5) * 6); } else { tower(x - 16, z, 13, 44, h, c, apt); tower(x + 14, z - 13, 18, 16, h + 3.3, pick(cols, R), apt); tower(x + 14, z + 13, 18, 16, h, pick(cols, R), apt); for (let k = 0; k < 4; k++) tree(x - 3 + R() * 3, z - 18 + k * 12); }
      if (R() < 0.6) { const [a, b, q, w] = pick([['HAR DU HUSKET Å ANGRE?', 'Åpen skriftestol hele døgnet', '#1b1430', '#ff8ad1'], ['TESTAMENT S', '0–100 på tre dager', '#e9edf0', '#c4161c'], ['VI SELGER DEG HIMMELEN', 'Fra 12 mill. + omk. | Mammon Eiendom', '#15120a', '#ffd23f'], ['VAFLER FREDAG 18:00', 'Kom som du er. Ta med syltetøy.', '#8c2f39', '#ffe9c9'], ['SMÅGRUPPE?', 'Vi har plass til én til', '#17616b', '#e8fff8'], ['DUGNAD LØRDAG', 'Deltakelse er frivillig. Gud ser deg.', '#2d5a2d', '#ffffff']], R); board(x, h + 4.6, z + 22.8, 15, 4, 0, signTex(a, b, q, w, 1024, 273), 1.2); solid.med(TI.GLATT, () => { for (const e of [-1, 1]) { solid.drei(x + e * 5.6, 0.15, z + 22.55, [[0.42, 0], [0.42, 0.12, 1], [0.2, 0.2], [0.17, h + 2.6]], 12, 0x4e555b); for (let q = 1; q * 4 < h; q++) solid.ror([[x + e * 5.6, q * 4, z + 22.55], [x + e * 5.6, q * 4, z + 22.4 - 0.3]], 0.05, 5, 0x3a3e44); } solid.ror([[x - 5.6, h + 1.9, z + 22.55], [x + 5.6, h + 1.9, z + 22.55]], 0.09, 8, 0x4e555b); solid.rund(x, h + 2.4, z + 22.6, 15.5, 4.45, 0.24, 0x3a3e44, 0.08); solid.ror([[x - 7.2, h + 2.2, z + 23.4], [x + 7.2, h + 2.2, z + 23.4]], 0.05, 6, 0x3a3e44); for (let q = -2; q <= 2; q++) { solid.ror([[x + q * 3, h + 2.35, z + 22.7], [x + q * 3, h + 2.2, z + 23.4]], 0.035, 5, 0x3a3e44); solid.rund(x + q * 3, h + 2.2, z + 23.4, 0.7, 0.12, 0.2, 0x2a2e34, 0.03); } }); }
    }
  }
  // Kollektivet der Jonas og Lydia bor
  board(PLACES.home.x, 3.6, 58.75, 6, 1, 0, signTex('KOLLEKTIVET', '', '#1b1430', '#ffd166', 512, 86)); solid.box(PLACES.home.x, 0.1, 58.65, 6.2, 0.2, 0.1, 0x555555);

  // --- Stavkirken ---
  wall = 0x4a2c18; wood.lay = LAY.spiler; solid.roof = LAY.skifer;
  { const x = ISLE.x, z = ISLE.z, b = 7, D = 0x4a2c18, K = 0x2c1a10; F.stav({ x, z, b }); solid.box(x, b - 0.5, z, 15, 1, 21, 0x77736a);
    wood.box(x, b, z, 13, 3.4, 19, D, { uv: [6, 3], noTop: true }); solid.gable(x, b + 3.2, z, 13, 3.2, 19, K, 'z', D, 0.9); snowRoof(x, b + 3.2, z, 13, 3.2, 19, 'z', 0.9); snowRoof(x, b + 8.3, z, 8, 5, 14, 'z', 0.8); snowRoof(x, b + 14.2, z, 4.4, 3, 4.4, 'z', 0.6); halo(x, b + 25.6, z, 7, 0xffd98a); for (const s of [-1, 1]) { neon.box(x + s * 1.7, b + 2, z + 9.9, 0.22, 0.34, 0.22, 0xffc070); halo(x + s * 1.7, b + 2.2, z + 10.2, 2.2, 0xffa850); } wood.box(x, b + 4.5, z, 8, 4, 14, D, { uv: [6, 3], noTop: true }); solid.gable(x, b + 8.3, z, 8, 5, 14, K, 'z', D, 0.8); wood.box(x, b + 11, z, 4.4, 3.4, 4.4, D, { uv: [6, 3], noTop: true }); solid.gable(x, b + 14.2, z, 4.4, 3, 4.4, K, 'z', D, 0.6); solid.box(x, b + 17, z, 1.8, 1.8, 1.8, D); solid.cyl(x, b + 18.6, z, 1.7, 0, 6, 4, K, Math.PI / 4); cross(neon, x, b + 24.2, z, 2, 0xffe08a);
    for (const [yy, l] of [[8.3 + 5, 7.8], [14.2 + 3, 2.8]]) for (const s of [-1, 1]) { solid.box(x, b + yy - 0.2, z + s * l, 0.3, 1.5, 0.3, K); solid.box(x, b + yy + 1.1, z + s * (l + 0.5), 0.26, 0.34, 1.3, K); }
    med(solid, LAY.spiler, () => solid.box(x, b, z + 9.6, 2.4, 3, 0.3, 0x8a5a36)); for (const s of [-1, 1]) { window(x + s * 3.8, b + 1.2, z + 9.5, 0); for (let k = -2; k <= 2; k++) window(x + s * 6.5, b + 1.2, z + k * 3.4, s > 0 ? 1 : 3, 0.8, 1.2); } addBoxCollider(x, z, 14, 20, 40);
    for (let k = 0; k < 46; k++) { const a = R() * TAU, r = 30 + R() * 32, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; if (Math.abs(tx) > 11 || tz < z) { spruce.push({ x: tx, z: tz, y: terrainH(tx, tz) - 0.1, r: R() * 6, s: 0.8 + R() * 0.9 }); addBoxCollider(tx, tz, 0.5, 0.5, 14); } } }

  // --- Arken ---
  { TI.ting('ark', [{ x: PIER.x + 8, z: 377.5, y: 0 }], TI.arkskrog, true, { r: 28, h: 2, k: 2.6, lett: false });
    const ax = PIER.x + 32 - 24, az = 377.5; wood.lay = LAY.panel; wood.box(ax, 3.4, az, 28, 5, 9, 0x9a6a3c, { uv: [6, 3], noTop: true }); solid.gable(ax, 8.4, az, 28, 3, 9, 0x4a2c18, 'x', 0x9a6a3c); snowRoof(ax, 8.4, az, 28, 3, 9, 'x', 0.5, true); glow(PIER.x, 372, 12, 0xffc070, 0.9);
    // Porten: lav bue av tømmer, to dører med jernbeslag på vidt gap, lykter, landgang og varmt lys innenfra
    { const dx = PIER.x, dz = 370.35, T = 0x3e2614, P2 = 0x8a5a32, I2 = 0x24221f; addBoxCollider(ax, 378.2, 52, 15.4, 12);
      // Et malt blikk inn i skroget: spant, planker, båser og lanterner som blir mindre innover
      const inn = canvasTex(300, 300, (c) => { c.fillStyle = '#2a160a'; c.fillRect(0, 0, 300, 300); for (let k = 0; k <= 7; k++) { const t = 1 - k / 9.5, w = 150 * t, y0 = 170 - 170 * t, y1 = 170 + 130 * t, L = 24 + k * 7; c.fillStyle = `hsl(28,58%,${L * 0.62}%)`; c.fillRect(150 - w, y0, w * 2, y1 - y0); c.fillStyle = `hsl(36,60%,${L * 0.8}%)`; c.fillRect(150 - w, 170 + 130 * t * 0.86, w * 2, 130 * t * 0.14 + 1); c.fillStyle = `hsl(25,55%,${L * 0.34}%)`; const b = 13 * t; c.fillRect(150 - w, y0, b, y1 - y0); c.fillRect(150 + w - b, y0, b, y1 - y0); c.fillRect(150 - w, y0, w * 2, b * 0.9); for (const q of [0.3, 0.55]) { c.fillRect(150 - w, 170 + 130 * t * q, w * 0.4, b * 0.5); c.fillRect(150 + w * 0.6, 170 + 130 * t * q, w * 0.4, b * 0.5); } }
        c.fillStyle = '#8a2030'; c.beginPath(); c.moveTo(104, 300); c.lineTo(196, 300); c.lineTo(160, 204); c.lineTo(140, 204); c.fill(); c.fillStyle = '#8a2030'; c.fillRect(124, 146, 52, 24); for (const [y, r] of [[52, 13], [100, 8], [128, 5]]) { const g = c.createRadialGradient(150, y, 1, 150, y, r * 4.5); g.addColorStop(0, 'rgba(255,226,150,1)'); g.addColorStop(0.25, 'rgba(255,190,90,.75)'); g.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = g; c.fillRect(150 - r * 5, y - r * 5, r * 10, r * 10); } });
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.05), new THREE.MeshBasicMaterial({ map: inn })); pm.position.set(dx, 1.73, dz - 0.04); pm.rotation.y = Math.PI; pm.userData.mirror = 1; scene.add(pm); solid.box(dx, 0.2, dz - 0.08, 3, 0.12, 0.1, T);
      solid.lay = TI.PLANK; for (const s of [-1, 1]) { solid.rund(dx + s * 1.68, 0.2, dz - 0.14, 0.38, 3.1, 0.42, T); solid.rund(dx + s * 1.68, 0.2, dz - 0.16, 0.52, 0.3, 0.54, 0x5a3a20); solid.rund(dx + s * 1.68, 1.95, dz - 0.36, 0.42, 0.08, 0.02, I2);
        for (let k = 0; k < 6; k++) solid.rund(dx + s * (1.5 + k * 0.012), 0.26, dz - 0.42 - k * 0.235, 0.1, 2.76 - k * 0.012, 0.22, k % 2 ? P2 : 0x7c4f2a); for (const y of [0.7, 2.3]) { solid.rund(dx + s * 1.44, y, dz - 1, 0.03, 0.13, 1.3, I2); solid.rund(dx + s * 1.6, y, dz - 1, 0.03, 0.13, 1.3, I2); } solid.cyl(dx + s * 1.42, 1.3, dz - 1.5, 0.07, 0.07, 0.18, 8, 0xc9a04a);
        solid.rund(dx + s * 2.25, 2.5, dz - 0.28, 0.08, 0.08, 0.6, I2); solid.rund(dx + s * 2.25, 1.98, dz - 0.52, 0.3, 0.05, 0.3, I2); neon.rund(dx + s * 2.25, 2.03, dz - 0.52, 0.22, 0.34, 0.22, 0xffcf8a); solid.rund(dx + s * 2.25, 2.37, dz - 0.52, 0.3, 0.06, 0.3, I2); halo(dx + s * 2.25, 2.2, dz - 0.6, 1.8, 0xffb060); glow(dx + s * 2, dz - 1.6, 5, 0xffb060, 0.7);
        for (const z of [-0.6, -3.4]) solid.cyl(dx + s * 2.05, 0.2, dz + z - 1.4, 0.07, 0.06, 1.05, 12, T); solid.rund(dx + s * 2.05, 1.1, dz - 3.4, 0.05, 0.05, 2.8, 0xc8b088); }
      for (let k = 0; k < 7; k++) { const a = (k - 3) / 3; solid.rund(dx + a * 1.62, 3.12 + (1 - a * a) * 0.36, dz - 0.16, 0.6, 0.34, 0.46, k % 2 ? T : 0x4a2e18); } solid.rund(dx, 3.42, dz - 0.36, 0.34, 0.42, 0.16, 0xc9a04a);
      for (let k = 0; k < 8; k++) solid.rund(dx, 0.2, dz - 0.5 - k * 0.5, 3.9, 0.06, 0.46, k % 2 ? 0x9a6a3c : 0x8a5d34); solid.lay = 0; wreath(dx, 3.0, dz - 0.44, -1); } const blykt = []; for (let k = 0; k < 8; k++) { const px = PIER.x + (k % 2 ? 4.7 : -4.7), pz = PIER.z0 + 8 + k * 12.4; blykt.push({ x: px, z: pz, y: 0.2 }); neon.drei(px, 2.8, pz, [[0.1, 0], [0.14, 0.05], [0.15, 0.3], [0.12, 0.34]], 10, 0xffcf8a); halo(px, 2.95, pz, 2.4, 0xffb060); glow(PIER.x + (k % 2 ? 2 : -2), pz, 8, 0xffb060, 0.75); } winRow(ax, az, 28, 9, 4.8, 3.4, [0, 2]); TI.ting('bryggelykt', blykt, TI.bryggelykt, null, { r: 1.8, h: 1.5, maks: 200 }); solid.ved(ax + 8.6, 1.5, 370.28, () => TI.stolpeskilt(solid, 12, 2, 0x4a2e18), Math.PI); board(ax + 8.6, 1.5, 370.2, 12, 2, Math.PI, signTex('ARKEN', 'To av hvert slag. Følg køen.', '#5a3519', '#ffe9c9', 1024, 170)); }
  const puler = []; for (let z = PIER.z0 + 4; z < PIER.z1; z += 14) for (const s of [-1, 1]) puler.push({ x: PIER.x + s * 4.8, z, y: -5 }); TI.ting('pullert', puler, TI.pullert, true, { r: 3.5, h: 3 });
  for (let k = 0; k < 9; k++) { palms.push({ x: 20 + k * 31 + R() * 6, z: 299 + R() * 3, y: -0.05, r: R() * 6, s: 1 + R() * 0.35 }); parasols.push({ x: 30 + k * 28 + R() * 8, z: 309 + R() * 5, y: -0.1, c: [0xff5d8f, 0x25c9e6, 0xffd166, 0xffffff][k % 4] }); }
  palms.forEach((p) => addBoxCollider(p.x, p.z, 0.5, 0.5, 6)); TI.ting('handkle', parasols.flatMap((p, k) => [{ x: p.x + 1.3, z: p.z + 0.9, y: groundH(p.x + 1.3, p.z + 0.9), r: 0.3 + k, c: [0x25a9c6, 0xffc850, 0xff5d8f, 0x4fb87a][k % 4] }, { x: p.x - 1.2, z: p.z + 0.5, y: groundH(p.x - 1.2, p.z + 0.5), r: -0.2 - k * 0.4, c: [0xff7a5d, 0x5d8fff, 0xf4e4b0][k % 3] }]), TI.handkle, null, { r: 1.2, h: 0, maks: 90, skygge: false }); TI.ting('strandting', parasols.filter((p, k) => k % 2).map((p, k) => ({ x: p.x + 0.4, z: p.z + 2.6, y: groundH(p.x + 0.4, p.z + 2.6), r: k * 2 })), TI.strandting, null, { r: 1.4, h: 0, maks: 90 }); TI.ting('volley', [{ x: 103, z: 306.5, y: groundH(103, 306.5) - 0.02 }], TI.volleynett, null, { r: 5, h: 1.4, maks: 140 });
  hedges.forEach((h) => { addBoxCollider(h.x, h.z, 0.8, 14, 1.3); });

  // --- Ramper i gatene ---
  for (const [x, z, sx, sz] of [[-216, -108, 0, -1], [216, 108, 0, 1], [-108, 288, -1, 0], [108, -216, 1, 0], [-288, 108, 0, 1]]) ramps.push({ x, z, sx, sz, len: 11, w: 5.5, h: 2.6 });
  for (const r of ramps) { const n = 10; for (let k = 0; k < n; k++) { const e = (t) => { const f = (t - 0.5) * r.len; return [r.x + f * r.sx, r.h * t * (0.45 + 0.55 * t) + 0.04, r.z + f * r.sz]; }, a = e(k / n), b = e((k + 1) / n), w = r.w / 2, L = (p, s, y = p[1]) => [p[0] + s * w * r.sz, y, p[2] - s * w * r.sx]; solid.med(TI.PLANK, () => { solid.quad(L(a, -1), L(b, -1), L(b, 1), L(a, 1), k % 2 ? 0xe6b428 : 0xd8d2c4); solid.quad(L(a, 1, a[1] - 0.06), L(b, 1, b[1] - 0.06), L(b, -1, b[1] - 0.06), L(a, -1, a[1] - 0.06), 0x6a4a30); for (const s of [-1, 1]) { const S = (p, y) => L(p, s * 0.985, y); solid.quad(S(a, 0), S(b, 0), S(b), S(a), k % 2 ? 0xc83c6c : 0xb8335f); solid.quad(S(b, 0), S(a, 0), S(a), S(b), 0x7a2a48); } }); if (k === n - 1) solid.med(TI.PLANK, () => { solid.quad(L(b, -1, 0), L(b, 1, 0), L(b, 1), L(b, -1), 0xc83c6c); solid.quad(L(b, 1, 0), L(b, -1, 0), L(b, -1), L(b, 1), 0xc83c6c); }); }
    solid.med(TI.GLATT, () => { const q = r.h > 5 ? 0.13 : 0.06, at = (t, s, y = r.h * t * (0.45 + 0.55 * t) + 0.04) => { const f = (t - 0.5) * r.len; return [r.x + f * r.sx + s * r.w / 2 * r.sz, y, r.z + f * r.sz - s * r.w / 2 * r.sx]; }, m = 14; for (const s of [-1, 1]) { solid.ror(Array.from({ length: m + 1 }, (_, k) => at(k / m, s)), q, 8, 0xf2f0ea); for (let k = 3; k <= 10; k++) solid.ror([at(k / 10, s * 1.012, 0), at(k / 10, s * 1.012)], q * 0.8, 7, 0xe8e6e0); if (r.h > 5) for (let k = 4; k < 10; k++) solid.ror([at(k / 10, s * 1.015, 0.1), at((k + 1) / 10, s * 1.015)], q * 0.5, 6, 0xf0d060); } solid.ror([at(1, -1), at(1, 1)], q, 8, 0xf2f0ea); if (r.h > 5) { for (let k = 0; k < 5; k++) solid.ror([at(1.002, -1 + k * 0.5, 0), at(1.002, -1 + k * 0.5)], q * 0.7, 7, 0xe8e6e0); for (let y = 2.4; y < r.h; y += 2.4) solid.ror([at(1.004, -1, y), at(1.004, 1, y)], q * 0.6, 6, 0xf0d060); } }); }

  // Baksiden og sidene av rampene er harde, men bare for den som er lavere enn kanten.
  for (const r of ramps) {
    const at = (t) => r.h * t * (0.45 + 0.55 * t), put = (t, side, w, d, h) => { const f = (t - 0.5) * r.len, s = side * r.w / 2; addBoxCollider(r.x + f * r.sx + s * r.sz, r.z + f * r.sz - s * r.sx, r.sx ? d : w, r.sx ? w : d, h); };
    put(1, 0, r.w, 0.2, at(1 - 3 / r.len) - 0.5);
    for (let t = 0.45; t < 1; t += 0.1) for (const s of [-1, 1]) put(t + 0.05, s, 0.2, r.len * 0.1, Math.max(0.2, at(t - 1.5 / r.len) - 0.5));
  }

  dressCity(kit); TI.ting('krans', kranser, TI.krans, true, { r: 0.6, h: 0, k: 0.6, maks: 120, skygge: false });

  // --- Materialer og masker ---
  const clad = canvasTex(64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); for (let k = 0; k < 8; k++) { c.fillStyle = `rgba(0,0,0,${0.02 + ((k * 5) % 3) * 0.025})`; c.fillRect(0, k * 8, 64, 8); c.fillStyle = 'rgba(0,0,0,.26)'; c.fillRect(0, k * 8, 64, 1.5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, k * 8 + 1.5, 64, 1); } }, true);
  const winDraw = (mask) => (c, w, h) => { for (let k = 0; k < 4; k++) { const x = k * 64; c.fillStyle = mask ? '#000' : '#fbfaf6'; c.fillRect(x, 0, 64, h); if (!mask) { c.fillStyle = '#d5d0c4'; c.fillRect(x, h - 6, 64, 6); c.fillRect(x, 0, 3, h); c.fillRect(x + 61, 0, 3, h); } c.fillStyle = mask ? '#fff' : '#2c3e50'; for (const [a, b] of k % 2 ? [[7, 7], [35, 7], [7, 36], [35, 36]] : [[7, 7], [35, 7]]) c.fillRect(x + a, b, 22, k % 2 ? (b > 7 ? 51 : 25) : 80); } };
  const winMat = fx(new THREE.MeshLambertMaterial({ map: canvasTex(256, 96, winDraw(false)), emissiveMap: canvasTex(256, 96, winDraw(true)), emissive: 0xffffff }), { win: 2 });
  const white = canvasTex(4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }, true), shopMat = fx(new THREE.MeshLambertMaterial({ map: white, emissiveMap: white, emissive: 0xffffff }), { win: 3 });
  const put = (m, mirror) => { m = tiles(m); if (mirror) m.userData.mirror = mirror; m.matrixAutoUpdate = false; scene.add(m); return m; }, L = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  put(road.mesh(fx(L(), { snow: 0.9, ground: 1 }), false)); put(ground.mesh(fx(L(), { snow: 0.97, ground: 2 }), false)); put(solid.mesh(fx(flat(), { det: 1, glans: 1 })), 1); put(wood.mesh(fx(flat({ map: clad }), { det: 1, nomap: 1 })), 1); put(office.mesh(facade('office')), 1); put(apt.mesh(facade('apt')), 1); put(win.mesh(winMat, false), 1); put(shop.mesh(shopMat, false), 1);
  put(paint.mesh(fx(L({ polygonOffset: true, polygonOffsetFactor: -2 }), { snow: 0.94, ground: 1 }), false)); G.snowCap = put(snowG.mesh(L(), false), 1); G.snowCap.matrixAutoUpdate = true; G.snowCap.traverse((o) => { if (o.material) o.material.color.setRGB(0.74, 0.8, 0.9); });
  G.neonMat = new THREE.MeshBasicMaterial({ vertexColors: true }); put(neon.mesh(G.neonMat, false), 1);

  // --- Vegetasjon og gatemøbler ---
  const mat = flat();
  // Bjørkene står nakne når snøen ligger, og får lauv når den er borte. Bare Edens hage er alltid grønn.
  const busker = [], bed = [], ex = blockPos(4), ez = blockPos(3); for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; bed.push({ x: ex + Math.sin(a) * 5.75, z: ez + Math.cos(a) * 5.75, r: a, y: 0.24 }); } for (const a of [-1, 1]) for (const b of [-1, 1]) for (let k = 0; k < 5; k++) busker.push({ x: ex + a * (2.6 + k * 0.95), z: ez + b * (10.6 - (k * (k + 2)) * 0.17), r: k * 2 + a + b, y: 0.17, s: 1 + (k % 2) * 0.2 });
  for (const t of birch) if (R2() < 0.42) { for (let k = 0; k < 9; k++) { const a = k * 2.4 + 0.5, h = 1.9 + k * 0.33, l = (1.3 - k * 0.09); halo(t.x + Math.cos(a) * l * 0.7 * t.s, (h + 0.7) * t.s, t.z + Math.sin(a) * l * 0.7 * t.s, 0.75, 0xffc878, 0.35); } glow(t.x, t.z, 5, 0xffb060, 0.5); }
  N.plant({ spruce, birch, eden, palms, hedges, busker, bed, plen }); let g;
plant(N.epler(), mat, eden.filter((e) => e.apple), false);
  TI.ting('parasoll', parasols, TI.parasoll, true, { r: 2, maks: 230 });
  knockable(TI.ting('lykt', lamps, TI.lykt, true, { h: 3.2, r: 3.6 }), lamps, 'lamp'); knockable(TI.ting('dunk', bins, TI.dunk, true, { r: 1, h: 0.6, maks: 190 }), bins, 'bin'); knockable(TI.ting('benk', benches, TI.benk, true, { r: 1.4, h: 0.5, maks: 190 }), benches, 'bench');
  { const kummer = [], sluker = [], kasser = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) { const p = roadPos(i), q = blockPos(j), s = (i * 5 + j * 3) % 7 - 3; if ((i + j) % 2 === 0) kummer.push({ x: p + 3.6, z: q + s * 4, y: 0.021, r: i }); if ((i + j) % 3) kummer.push({ x: q - s * 5, z: p - 3.4, y: 0.021, r: j }); for (const e of [-1, 1]) { sluker.push({ x: p + e * 6.72, z: q + e * 15, y: 0.021, r: Math.PI / 2 }); sluker.push({ x: q - e * 15, z: p + e * 6.72, y: 0.021 }); } }
    doors.filter((d) => /^hus/.test(d.key)).forEach((d, k) => { const o = d.back ? -1 : 1; kasser.push({ x: d.x + o * 1.12, z: d.z - o * 1.2, y: 1.15, r: d.back ? Math.PI : 0, c: [0xb02a30, 0x2f5a3c, 0x33424f, 0xe8e2d2][k % 4] }); }); TI.ting('postkasse', kasser, TI.postkasse, null, { r: 0.5, h: 0, maks: 70, skygge: false });
    TI.ting('kum', kummer, TI.kum, null, { r: 0.6, h: 0, maks: 60, skygge: false }); TI.ting('sluk', sluker, TI.sluk, null, { r: 0.6, h: 0, maks: 50, skygge: false }); }
  // Lys fra gatelyktene ligger i lyskartet og faller på vegger, folk og biler, uten hundrevis av ekte lyskilder.
  const heads = lamps.map((l) => ({ x: l.x + Math.sin(l.r) * 1.8, z: l.z + Math.cos(l.r) * 1.8 })); for (const h of heads) { glow(h.x, h.z, 13, 0xffb464, 0.95); halo(h.x, 6.1, h.z, 3.4, 0xffb45c); }
  bakeLights();
  G.bulbMat = new THREE.MeshBasicMaterial({ color: 0x888888 }); { const b = new TI.Form(); b.box(0, -0.02, 0, 0.27, 0.045, 0.78, 0xffffff, { bottom: true }); makeInst(b.build(), G.bulbMat, lamps.map((l, i) => ({ ...heads[i], y: 6.17, r: l.r })), false); }

  // --- Gullsalmebøker (samleobjekter) ---
  for (const [x, z] of [[-36, -62], [36, -14], [57, 57], [-14, 57], [180, -60], [-252, -252], [252, 62], [-180, -204], [0, -470], [18, -520], [-18, -515], [-144, 340], [-148.2, 366.5], [270, 306], [30, 305], [-280, 303], [-302, 0], [302, -144], [0, -330], [252, -223], [-108, 20], [108, 62], [-252, 82], [144, -273]]) books.push({ x, z, i: books.length });
}

// Lyskartet: hele byen sett ovenfra. RGB er lyset fra lykter, butikker og neon, A er skygge i krokene langs husveggene.
function bakeLights() {
  const N = 1024, cv = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); return [c, g]; }, [, g] = cv(N), sx = N / LM.w, sz = N / LM.d; g.globalCompositeOperation = 'lighter'; const c = new THREE.Color();
  const dots = new Map(); for (const [x, z, r, col, a] of glows) { // ferdige lysflekker stemples, det er mye raskere enn nye overganger
    const k = col + '|' + a; if (!dots.has(k)) { const [d, q] = cv(64), G2 = q.createRadialGradient(32, 32, 0, 32, 32, 32); c.set(col); const S = (m) => { const s = [c.r, c.g, c.b].map((v) => Math.round(Math.sqrt(v) * 255 * a * m)); return `rgb(${s})`; }; G2.addColorStop(0, S(0.8)); G2.addColorStop(0.25, S(0.62)); G2.addColorStop(0.55, S(0.3)); G2.addColorStop(0.8, S(0.09)); G2.addColorStop(1, '#000'); q.fillStyle = G2; q.fillRect(0, 0, 64, 64); dots.set(k, d); }
    g.drawImage(dots.get(k), (x - r - LM.x) * sx, (z - r - LM.z) * sz, r * 2 * sx, r * 2 * sz);
  }
  const [a, ag] = cv(512), [b, bg] = cv(256), [e, eg] = cv(96), [, dg] = cv(N); ag.fillStyle = '#fff'; const seen = new Set(); for (const l of hash.values()) for (const o of l) if (!seen.has(o) && o.h > 4 && o.x1 - o.x0 > 2.2) { seen.add(o); ag.fillRect(((o.x0 - LM.x) * 512) / LM.w, ((o.z0 - LM.z) * 512) / LM.d, ((o.x1 - o.x0) * 512) / LM.w, ((o.z1 - o.z0) * 512) / LM.d); }
  bg.drawImage(a, 0, 0, 256, 256); eg.imageSmoothingQuality = 'high'; eg.drawImage(b, 0, 0, 96, 96); dg.globalAlpha = 1; dg.drawImage(b, 0, 0, N, N); dg.globalAlpha = 0.55; dg.drawImage(e, 0, 0, N, N);
  const L = g.getImageData(0, 0, N, N).data, O = dg.getImageData(0, 0, N, N).data; for (let i = 0; i < L.length; i += 4) L[i + 3] = O[i];
  const t = new THREE.DataTexture(new Uint8Array(L.buffer), N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.lightMap.value = t;
}
let lastNight = -1;
const kit2 = { doors, tiles, nightMats, fresh: () => { lastNight = -1; } };
export function updateWorldLights() {
  N.oppdaterNatur();
  F.fasader(kit2); visDomkirke();
  const s = U.snow.value; G.snowCap.visible = s > 0.04; G.snowCap.position.y = (s - 1) * 0.3;
  const n = U.lamp.value; if (Math.abs(n - lastNight) < 0.01) return; lastNight = n;
  for (const [m, k, base = 0] of nightMats) m.emissiveIntensity = base + n * k * 0.85;
  G.bulbMat.color.setRGB(0.5 + n * 3, 0.5 + n * 2.1, 0.5 + n * 1.1);
  G.neonMat.color.setScalar(0.85 + n * 0.75);
}

// ---------- Kart ----------
export const MAP = { x0: -420, z0: -600, w: 840, h: 1020, s: 1 };
const lawns = new Set(); // kvartaler med gress
// Kartet tegnes én gang, i to eller tre ganger målestokken: skyggelagt terreng, dybde i fjorden, gater, hustak og trær.
export function drawMap(K = 2) {
  const { x0, z0, w: W, h: H } = MAP, lag = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), kl = (v) => Math.max(0, Math.min(1, v));
  const [tc, tg] = lag(W, H), img = tg.createImageData(W, H), T = new Float32Array((W + 1) * (H + 1)); for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) T[j * (W + 1) + i] = terrainH(i + x0, j + z0);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * (W + 1) + i, h = T[o], z = j + z0, lys = kl(0.5 + (T[o + 1] - h) * 0.3 + (T[o + W + 1] - h) * 0.3), dyp = Math.max(kl((WATER - h) / 9), kl(1 - (Math.min(i, W - i, j, H - j) - 2) / 60)); let q;
    const vann = mix([88, 168, 184], [22, 62, 98], Math.pow(dyp, 0.45)), land = h < -0.2 || z > 298 ? [222, 203, 158] : mix(mix([116, 146, 96], [92, 116, 84], kl(h / 14)), [196, 200, 204], kl((h - 22) / 26)); q = mix(vann, mix(land, lys > 0.5 ? [255, 250, 232] : [30, 44, 60], Math.abs(lys - 0.5) * 0.9), kl((h - WATER + 0.25) * 2)); img.data.set([...q, 255], (j * W + i) * 4);
  }
  tg.putImageData(img, 0, 0); const [c, g] = lag(W * K, H * K); g.imageSmoothingQuality = 'high'; g.drawImage(tc, 0, 0, W * K, H * K); g.setTransform(K, 0, 0, K, -x0 * K, -z0 * K);
  const rute = (x, z, w, d, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, z, w, d, r); g.fill(); }, skygge = (b, x, f = 'rgba(16,24,40,.45)') => { g.shadowColor = f; g.shadowBlur = b * K; g.shadowOffsetX = x * K; g.shadowOffsetY = x * K; }, KANT = '#8d9298', VEI = '#e9e4d6';
  // Gatene, Den smale vei og brygga
  skygge(6, 1); rute(-297, -297, 594, 594, 9, KANT); rute(-9, -452, 18, 160, 3, KANT); rute(PIER.x - 6, PIER.z0 - 4, 12, PIER.z1 - PIER.z0 + 4, 1, '#7a5a3c'); skygge(0, 0); rute(-295.4, -295.4, 590.8, 590.8, 8, VEI); rute(-7.2, -451, 14.4, 162, 2, VEI);
  g.fillStyle = '#b58a5e'; for (let z = PIER.z0; z < PIER.z1 - 1; z += 3) g.fillRect(PIER.x - 5, z, 10, 2.6);
  g.strokeStyle = '#d8a63a'; g.lineWidth = 0.7; g.setLineDash([3.4, 3.4]); g.beginPath(); for (let i = 0; i <= 8; i++) for (let j = 0; j < 8; j++) { const p = roadPos(i), a = blockPos(j) - 27, b = blockPos(j) + 27; g.moveTo(p, a); g.lineTo(p, b); g.moveTo(a, p); g.lineTo(b, p); } g.moveTo(0, -296); g.lineTo(0, -450); g.stroke(); g.setLineDash([]);
  // Kvartalene, farget etter strøk
  const rgb = (h) => `#${h.toString(16).padStart(6, '0')}`, [A, B] = [0x86a878, 0xa9adb2];
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
    const id = `${a},${b}`, x = blockPos(a), z = blockPos(b), sentrum = Math.abs(a - 3.5) < 2 && Math.abs(b - 3.5) < 2, f = lawns.has(id) ? A : b === 7 ? (a > 3 ? 0xe2cfae : 0xb9a995) : sentrum ? 0xb3b7bc : B;
    rute(x - 29, z - 29, 58, 58, 4, '#c4c6c4'); rute(x - 25, z - 25, 50, 50, 3, rgb(f)); if (id === '4,3') { g.strokeStyle = '#e6d8b8'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 25, z); g.lineTo(x + 25, z); g.moveTo(x, z - 25); g.lineTo(x, z + 25); g.stroke(); g.fillStyle = '#5fb4d0'; g.beginPath(); g.arc(x, z, 5, 0, 7); g.fill(); }
  }
  // Hustak med slagskygge og lys kant, og trær som små kroner
  const hus = new Set(), tre = new Set(); for (const l of hash.values()) for (const b of l) { const w = b.x1 - b.x0, d = b.z1 - b.z0; if (b.x0 < x0 || b.x1 > x0 + W) continue; if (w > 3 && d > 3 && b.h > 2.5) hus.add(b); else if (w < 0.95 && Math.abs(w - d) < 0.01) tre.add(b); }
  const TAK = [0x8f5a48, 0x6d737b, 0x7d6558, 0x5d6f80, 0x9a7a5a], SPES = { church: 0x5f9c86, stave: 0x5a3a24, bibliotek: 0x4b7f70, mammon: 0xd8ae3c, fredheim: 0x2f3d44, ark: 0x8a5a32 };
  for (const b of hus) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; let f = b.h < 49 && b.h > 7.5 || w * d > 420 ? 0xd5d3cc : TAK[Math.abs(Math.round(x * 3 + z * 7)) % 5];
    for (const [k, v] of Object.entries(SPES)) if (Math.abs(PLACES[k].x - x) < (k === 'ark' ? 40 : 25) && Math.abs(PLACES[k].z - z) < 22) f = v; for (const k of ['bonnpris', 'remi', 'kana', 'nadesen', 'klaer', 'bil', 'gas']) if (Math.abs(PLACES[k].x - x) < 20 && Math.abs(PLACES[k].z - z) < 26) f = 0xe8dcc2;
    skygge(2.4, 1.1); rute(b.x0, b.z0, w, d, 0.8, rgb(f)); skygge(0, 0); const v = w > d, t = Math.min(w, d); g.fillStyle = 'rgba(255,255,255,.16)'; v ? g.fillRect(b.x0, b.z0, w, d / 2) : g.fillRect(b.x0, b.z0, w / 2, d); g.strokeStyle = 'rgba(20,26,36,.35)'; g.lineWidth = 0.35; g.strokeRect(b.x0, b.z0, w, d); if (t < 13) { g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); v ? (g.moveTo(b.x0, z), g.lineTo(b.x1, z)) : (g.moveTo(x, b.z0), g.lineTo(x, b.z1)); g.stroke(); }
  }
  for (const b of tre) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, r = 1.7 + (Math.abs(Math.sin(x * 7 + z)) * 0.8); g.fillStyle = 'rgba(16,30,24,.3)'; g.beginPath(); g.arc(x + 0.6, z + 0.7, r, 0, 7); g.fill(); g.fillStyle = z > 270 ? '#5f9c5a' : '#4b7a50'; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,220,.2)'; g.beginPath(); g.arc(x - r * 0.25, z - r * 0.25, r * 0.5, 0, 7); g.fill(); }
  return c;
}
// GPS: langs veinettet fra a til b.
export function route(a, b) {
  if (Math.hypot(a.x - b.x, a.z - b.z) < 45) return [[a.x, a.z], [b.x, b.z]];
  const R = Array.from({ length: 9 }, (_, i) => roadPos(i)), end = R[8], near = (v) => R.reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p));
  // Fra stedet og rett ut på nærmeste vei: v går nord–sør, ellers øst–vest. Brygga og Den smale vei er forlengelser nordover og sørover.
  const out = (p) => { if (p.z < -end - 6) return { v: true, x: 0, z: p.z }; if (p.z > end && Math.abs(p.x - PIER.x) < 14) return { v: true, x: PIER.x, z: p.z }; const x = near(p.x), z = near(p.z), v = Math.abs(p.z) <= end && (Math.abs(p.x) > end || Math.abs(p.x - x) < Math.abs(p.z - z)); return v ? { v, x, z: p.z } : { v, x: clamp(p.x, -end, end), z }; };
  const A = out(a), B = out(b), via = (p, q) => R.reduce((m, r) => (Math.abs(r - p) + Math.abs(r - q) < Math.abs(m - p) + Math.abs(m - q) ? r : m)), mid = [];
  if (A.v && B.v) { if (A.x !== B.x) { const z = via(A.z, B.z); mid.push([A.x, z], [B.x, z]); } } else if (!A.v && !B.v) { if (A.z !== B.z) { const x = via(A.x, B.x); mid.push([x, A.z], [x, B.z]); } } else mid.push(A.v ? [A.x, B.z] : [B.x, A.z]);
  return [[a.x, a.z], [A.x, A.z], ...mid, [B.x, B.z], [b.x, b.z]];
}
