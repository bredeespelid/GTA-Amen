import * as THREE from 'three';
import { G, rng, mod, clamp, smooth, pick, TAU } from './util.js';
import { Geo, snowy, canvasTex, signTex, makeWater, U, puff } from './gfx.js';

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
const R = rng(316);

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
  ark: { x: PIER.x, z: 384, name: 'Arken' },
  home: { x: -120, z: 62, name: 'Kollektivet' },
  bonnpris: { x: -180, z: 122, name: 'Bønnpris' },
  remi: { x: 108, z: 122, name: 'REMI 3:16' },
  kana: { x: -108, z: -94, name: 'Kana Vinmonopol' },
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
function makeInst(geo, mat, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach((o, i) => { M.compose(new THREE.Vector3(o.x, o.y ?? 0.15, o.z), q.setFromAxisAngle(up, o.r || 0), new THREE.Vector3(o.s || 1, (o.s || 1) * (o.sy || 1), o.s || 1)); m.setMatrixAt(i, M); if (o.c !== undefined) m.setColorAt(i, c.set(o.c)); });
  m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; G.scene.add(m); return m;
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
function facade(kind) {
  const S = 256, C = S / 4, r = rng(kind.length * 77 + 5), lit = Array.from({ length: 16 }, () => r());
  const draw = (em) => (c) => {
    c.fillStyle = em ? '#000' : kind === 'office' ? '#8fa0b4' : '#e9e4da'; c.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const l = lit[y * 4 + x], X = x * C, Y = y * C;
      if (kind === 'office') {
        c.fillStyle = em ? (l > 0.55 ? ['#ffd9a0', '#ffeccc', '#bcd8ff'][Math.floor(l * 97) % 3] : '#05070a') : ['#44607c', '#4d6b88', '#3b5570'][Math.floor(l * 31) % 3];
        c.fillRect(X + 3, Y + 9, C - 6, C - 14);
        if (!em) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(X + 3, Y + 9, C - 6, 6); }
      } else {
        if (!em) { c.fillStyle = '#cfc8bb'; c.fillRect(X, Y + C - 5, C, 5); c.fillStyle = '#fff'; c.fillRect(X + 13, Y + 12, C - 26, C - 24); }
        c.fillStyle = em ? (l > 0.45 ? '#ffc878' : '#040404') : '#3a4c5e';
        c.fillRect(X + 16, Y + 15, 14, C - 30); c.fillRect(X + 34, Y + 15, 14, C - 30);
        if (!em && l > 0.5) { c.fillStyle = '#9aa3a8'; c.fillRect(X + 6, Y + C - 20, C - 12, 13); c.fillStyle = '#7d868c'; for (let k = 0; k < 6; k++) c.fillRect(X + 8 + k * 9, Y + C - 20, 2, 13); }
      }
    }
  };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: canvasTex(S, S, draw(false), true), emissiveMap: canvasTex(S, S, draw(true), true), emissive: 0xffffff, emissiveIntensity: 0, roughness: kind === 'office' ? 0.22 : 0.85, metalness: kind === 'office' ? 0.45 : 0 });
  nightMats.push([m, kind === 'office' ? 1.1 : 1.3]); return m;
}
const nightMats = [];
const flat = (o = {}) => snowy(new THREE.MeshLambertMaterial({ vertexColors: true, ...o }), 0.95);

export function buildWorld() {
  const scene = G.scene;
  const solid = new Geo(), wood = new Geo(), office = new Geo(), apt = new Geo(), win = new Geo(), paint = new Geo(), ground = new Geo(), road = new Geo(), neon = new Geo();
  const spruce = [], birch = [], palms = [], lamps = [], bins = [], benches = [], parasols = [], hedges = [];

  // --- Terreng ---
  const tg = new THREE.PlaneGeometry(860, 1080, 172, 216).rotateX(-Math.PI / 2); tg.translate(0, 0, -110);
  const tp = tg.attributes.position, tc = new Float32Array(tp.count * 3), C = new THREE.Color(), C2 = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i); let h = terrainH(x, z); const inside = Math.abs(x) < 292 && Math.abs(z) < 292;
    tp.setY(i, inside ? -0.25 : h);
    const sand = z > 285 || h < -0.35; C.set(sand ? 0xe2c795 : 0x5f8f45); if (h < -2) C.set(0x6b6a50); C.multiplyScalar(0.92 + R() * 0.12); tc.set([C.r, C.g, C.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.computeVertexNormals();
  const terr = new THREE.Mesh(tg, flat()); terr.receiveShadow = true; scene.add(terr);
  scene.add(G.water = makeWater());

  // --- Fjell rundt fjorden ---
  const mg = new THREE.PlaneGeometry(1, 1, 220, 12), mp = mg.attributes.position, mc = new Float32Array(mp.count * 3);
  const nz = (a, f) => Math.sin(a * f + f * 1.7) * 0.5 + Math.sin(a * f * 2.3 + f) * 0.3 + Math.sin(a * f * 5.1 + 2) * 0.2;
  for (let j = 0; j <= 12; j++) for (let i = 0; i <= 220; i++) {
    const k = j * 221 + i, a = (i / 220) * TAU, t = j / 12, rr = 760 + t * 900 + nz(a, 7) * 70;
    const open = smooth((Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) - 0.12) / 0.5);
    const ridge = 0.62 + 0.38 * nz(a, 5) + 0.16 * nz(a + t * 0.4, 23) + 0.08 * Math.sin(i * 2.7 + j * 1.9);
    const h = -14 + Math.pow(Math.sin(Math.min(t * 1.35, 1) * Math.PI / 2), 1.5) * 390 * Math.max(0.1, ridge) * (0.12 + 0.88 * open);
    mp.setXYZ(k, Math.cos(a) * rr, h, Math.sin(a) * rr);
    const s = h + nz(a, 31) * 30; C.set(s > 235 ? 0xe9eef6 : s > 130 ? 0x6f7377 : 0x2f5138); if (s > 95 && s <= 130) C.lerp(C2.set(0x5d6a55), 0.7); mc.set([C.r, C.g, C.b], k * 3);
  }
  mg.setAttribute('color', new THREE.BufferAttribute(mc, 3)); mg.computeVertexNormals();
  const mt = new THREE.Mesh(mg, snowy(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.8)); scene.add(mt);

  // --- Veier ---
  road.box(0, -0.4, 0, 2 * HALF + 2 * ROAD + 4, 0.4, 2 * HALF + 2 * ROAD + 4, 0x4b4e56);
  road.box(0, -0.39, -372, 14, 0.4, 158, 0x4b4e56); ground.box(PIER.x, -0.6, (PIER.z0 + PIER.z1) / 2, 10, 0.8, PIER.z1 - PIER.z0, 0x8a6b4a);
  const Y = 0.02, line = (x, z, w, d, c = 0xe8e6da) => paint.quad([x - w / 2, Y, z + d / 2], [x + w / 2, Y, z + d / 2], [x + w / 2, Y, z - d / 2], [x - w / 2, Y, z - d / 2], c);
  for (let i = 0; i <= 8; i++) for (let j = 0; j < 8; j++) {
    const p = roadPos(i), q = blockPos(j);
    for (let k = -4; k <= 4; k++) { line(p, q + k * 6, 0.18, 3, 0xf2c94c); line(q + k * 6, p, 3, 0.18, 0xf2c94c); }
    for (const e of [-1, 1]) for (let k = -3; k <= 3; k++) { line(p + k * 1.7, q + e * 26.4, 0.75, 2.6); line(q + e * 26.4, p + k * 1.7, 2.6, 0.75); }
  }
  for (let k = 0; k < 24; k++) line(0, -300 - k * 6, 0.18, 3, 0xf2c94c);
  for (let k = 0; k < 24; k++) { solid.box(-7.3, 0, -298 - k * 6, 0.3, 0.8, 5.6, 0xc9ccd0); solid.box(7.3, 0, -298 - k * 6, 0.3, 0.8, 5.6, 0xc9ccd0); }
  addBoxCollider(-7.3, -367, 0.4, 144, 1); addBoxCollider(7.3, -367, 0.4, 144, 1);

  // --- Byggeklosser ---
  const window = (x, y, z, face, w = 1.1, h = 1.35) => { // face: 0=+z 1=+x 2=-z 3=-x
    const v = Math.floor(R() * 4) / 4, uv = [v, 0, v + 0.25, 1], a = w / 2, o = 0.05;
    if (face === 0) win.quad([x - a, y, z + o], [x + a, y, z + o], [x + a, y + h, z + o], [x - a, y + h, z + o], 0xffffff, uv);
    if (face === 2) win.quad([x + a, y, z - o], [x - a, y, z - o], [x - a, y + h, z - o], [x + a, y + h, z - o], 0xffffff, uv);
    if (face === 1) win.quad([x + o, y, z + a], [x + o, y, z - a], [x + o, y + h, z - a], [x + o, y + h, z + a], 0xffffff, uv);
    if (face === 3) win.quad([x - o, y, z - a], [x - o, y, z + a], [x - o, y + h, z + a], [x - o, y + h, z - a], 0xffffff, uv);
  };
  const winRow = (x, z, w, d, y, gap = 2.4, faces = [0, 1, 2, 3]) => {
    for (const f of faces) { const L = f % 2 ? d : w, n = Math.max(1, Math.floor((L - 1) / gap)); for (let k = 0; k < n; k++) { const s = (k - (n - 1) / 2) * gap; if (f === 0) window(x + s, y, z + d / 2, 0); if (f === 2) window(x + s, y, z - d / 2, 2); if (f === 1) window(x + w / 2, y, z + s, 1); if (f === 3) window(x - w / 2, y, z + s, 3); } }
  };
  const HOUSE = [0xa8322a, 0xa8322a, 0xf1ede2, 0xf1ede2, 0xe0a83a, 0x55755c, 0x3f5f7d, 0xc9b58c];
  const house = (x, z, w, d, axis, col, fl = 2, doorFace = 0) => {
    const h = fl * 2.8 + 0.6; solid.box(x, 0.1, z, w + 0.2, 0.7, d + 0.2, 0x8d8f92); wood.box(x, 0.7, z, w, h - 0.6, d, col, { uv: [6, 3], noTop: true });
    const rh = (axis === 'x' ? d : w) * 0.36; const rc = pick([0x3a3d42, 0x5a3b32, 0x8a4232, 0x2e3a3a], R);
    solid.gable(x, h + 0.1, z, w, rh, d, rc, axis, col); solid.box(x + (axis === 'x' ? w * 0.22 : 0), h + rh * 0.45, z + (axis === 'x' ? 0 : d * 0.22), 0.9, rh * 0.75 + 0.6, 0.9, 0x9a5a48);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) solid.box(x + a * w / 2, 0.7, z + b * d / 2, 0.22, h - 0.6, 0.22, 0xffffff);
    for (let f = 0; f < fl; f++) winRow(x, z, w, d, 1.5 + f * 2.8);
    const s = doorFace ? -1 : 1; solid.box(x, 0.3, z + s * (d / 2 + 0.05), 1.3, 2.3, 0.16, 0x3c5a48); solid.box(x, 2.7, z + s * (d / 2 + 0.7), 2.4, 0.14, 1.5, 0x3a3d42); solid.box(x, 0.1, z + s * (d / 2 + 0.7), 2.4, 0.25, 1.5, 0xb0b2b5);
    addBoxCollider(x, z, w + 0.2, d + 0.2);
    if (Math.abs(x + 180) > 1 || Math.abs(z + 186) > 1) doors.push({ key: `hus${doors.length}`, x, z: z + s * (d / 2 + 1.25), id: 'stue', name: pick(['Hos familien Lunde', 'Hos Gunvor', 'Hos Solveig og Per', 'Hos enkefru Berg', 'Hos Tor-Arne', 'Hos fam. Nådeland'], R), back: s < 0 });
  };
  const tower = (x, z, w, d, h, col, G2 = office) => {
    G2.box(x, 0.15, z, w, h, d, col, { uv: [13.2, 13.2], noTop: true }); solid.box(x, h, z, w + 0.4, 0.9, d + 0.4, 0xb9bcc0, { top: 0x5a5e64 });
    solid.box(x + w * 0.2, h + 0.9, z - d * 0.15, w * 0.3, 2.4, d * 0.3, 0x8b9096); solid.box(x, 0.15, z, w + 0.3, 1, d + 0.3, 0x6c7076); addBoxCollider(x, z, w + 0.3, d + 0.3, h + 1);
  };
  const board = (x, y, z, w, h, r, tex, glow = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.15 }));
    m.position.set(x, y, z); m.rotation.y = r; scene.add(m); nightMats.push([m.material, glow, 0.15]); return m;
  };
  const cross = (g, x, y, z, s, col, axis = 'x') => { g.box(x, y, z, s * 0.14, s, s * 0.14, col); axis === 'x' ? g.box(x, y + s * 0.6, z, s * 0.62, s * 0.14, s * 0.14, col) : g.box(x, y + s * 0.6, z, s * 0.14, s * 0.14, s * 0.62, col); };
  const tree = (x, z, kind = R() < 0.6 ? 'g' : 'b') => { (kind === 'g' ? spruce : birch).push({ x, z, r: R() * 6, s: 0.8 + R() * 0.7 }); addBoxCollider(x, z, 0.5, 0.5, 6); };
  const store = (x, z, name, sub, bg, fg) => {
    solid.box(x, 0.15, z - 9, 34, 6, 20, 0xe7e4dc, { top: 0x6a6e74 }); solid.box(x, 5, z + 1.4, 35, 1.6, 0.8, bg); addBoxCollider(x, z - 9, 34, 20, 7);
    neon.box(x, 0.6, z + 1.06, 26, 3.4, 0.12, 0xffe2b0); for (let k = -4; k <= 4; k++) solid.box(x + k * 3.2, 0.5, z + 1.15, 0.14, 3.6, 0.14, 0x33373c);
    board(x, 6.9, z + 1.5, 18, 3.4, 0, signTex(name, sub, bg, fg, 1024, 194)); solid.box(x, 5, z + 1.2, 18.4, 3.8, 0.3, 0x33373c);
    for (let k = -4; k <= 4; k++) paint.quad([x + k * 5 - 0.07, 0.18, z + 22], [x + k * 5 + 0.07, 0.18, z + 22], [x + k * 5 + 0.07, 0.18, z + 14], [x + k * 5 - 0.07, 0.18, z + 14], 0xffffff);
  };

  // --- Kvartalene ---
  for (let bi = 0; bi < 8; bi++) for (let bj = 0; bj < 8; bj++) {
    const x = blockPos(bi), z = blockPos(bj), id = bi + ',' + bj;
    ground.box(x, -0.3, z, 58, 0.45, 58, 0xa7a8a6); // fortau
    const down = Math.abs(bi - 3.5) < 2 && Math.abs(bj - 3.5) < 2;
    const lot = (c) => ground.box(x, 0, z, 49, 0.17, 49, c);
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (const k of [-12, 12]) { const s = a || b; lamps.push({ x: x + (a ? a * 28 : k * s), z: z + (b ? b * 28 : k * s), r: Math.atan2(a, b) }); }
    if (R() < 0.7) bins.push({ x: x + 27, z: z + 20 * (R() - 0.5), c: pick([0x2f6e4a, 0x3a5f8a, 0xc4652f], R) });
    if (R() < 0.5) benches.push({ x: x + 20 * (R() - 0.5), z: z + 26.6, r: 0, c: 0x8a5a36 });

    if (id === '3,3') { // Allmennkirken: tre tårn, ett for hver i Treenigheten
      lot(0xcfc7b6); const st = 0xf0e9da, cx = x, cz = z - 4;
      solid.box(cx, 0.15, cz, 18, 14, 36, st); solid.gable(cx, 14.15, cz, 18, 8, 36, 0x4b6f63, 'z', st); solid.box(cx, 0.15, cz - 4, 34, 11, 12, st); solid.gable(cx, 11.15, cz - 4, 34, 5, 12, 0x4b6f63, 'x', st);
      for (const [tx, h, w] of [[0, 32, 8.4], [-10, 20, 6], [10, 20, 6]]) {
        solid.box(cx + tx, 0.15, cz + 18, w, h, w, st); solid.box(cx + tx, h, cz + 18, w + 0.8, 0.6, w + 0.8, 0xffffff); solid.cyl(cx + tx, h + 0.6, cz + 18, w * 0.72, 0, h * 0.62, 4, 0x3f8a74, Math.PI / 4);
        cross(neon, cx + tx, h * 1.6 + 0.2, cz + 18, tx ? 2.6 : 4, 0xffe08a); for (const f of [0, 1, 2, 3]) for (const yy of [0.45, 0.72]) window(cx + tx + (f === 1 ? w / 2 : f === 3 ? -w / 2 : 0), h * yy, cz + 18 + (f === 0 ? w / 2 : f === 2 ? -w / 2 : 0), f, 1.6, 3.2);
      }
      const rose = canvasTex(256, 256, (c) => { c.fillStyle = '#26203a'; c.fillRect(0, 0, 256, 256); const cols = ['#ff5d8f', '#ffd166', '#4cc9f0', '#80ed99', '#b388ff', '#ff9f43']; for (let r = 3; r > 0; r--) for (let k = 0; k < 12; k++) { c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, r * 40, (k / 12) * TAU + 0.04, ((k + 1) / 12) * TAU - 0.04); c.fillStyle = cols[(k + r * 2) % 6]; c.fill(); } c.beginPath(); c.arc(128, 128, 16, 0, TAU); c.fillStyle = '#fff'; c.fill(); });
      const rm = new THREE.Mesh(new THREE.CircleGeometry(2.9, 28), new THREE.MeshLambertMaterial({ map: rose, emissive: 0xffffff, emissiveMap: rose, emissiveIntensity: 0.5 })); rm.position.set(cx, 9.6, cz + 22.27); scene.add(rm); nightMats.push([rm.material, 1.6, 0.5]);
      solid.box(cx, 0.15, cz + 22.2, 3.6, 4.6, 0.2, 0x5b3a22); solid.box(cx, 4.7, cz + 22.3, 4.2, 0.4, 0.5, 0xffffff); for (let k = 0; k < 3; k++) solid.box(cx, 0.1, cz + 23 + k * 0.5, 9 - k, 0.5 - k * 0.14, 1.2, 0xbcb6a8);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) window(cx + s * 9, 3.5, cz - 14 + k * 8 + (k > 1 ? 3 : 0), s > 0 ? 1 : 3, 1.8, 6);
      addBoxCollider(cx, cz, 18, 36); addBoxCollider(cx, cz - 4, 34, 12); addBoxCollider(cx, cz + 18, 26, 8.6);
      board(cx, 6.3, cz + 22.36, 7.6, 1.2, 0, signTex('ALLMENNKIRKEN', '', '#1b1430', '#ff8ad1', 1024, 160), 1.5);
      for (const s of [-1, 1]) { tree(cx + s * 21, cz + 12, 'b'); tree(cx + s * 21, cz - 18, 'g'); }
      solid.box(x - 16, 0.15, z + 23, 2.6, 2.8, 2, 0x5b3a22); solid.gable(x - 16, 2.95, z + 23, 2.6, 0.9, 2, 0x3a2415, 'x'); neon.box(x - 16, 1, z + 24.02, 0.9, 1.4, 0.06, 0xb06cff); addBoxCollider(x - 16, z + 23, 2.6, 2);
    } else if (id === '4,3') { // Edens hage
      lot(0x5d9748); ground.cyl(x, 0.1, z, 9, 9, 0.12, 28, 0xd8cdb4); ground.box(x, 0.1, z, 3, 0.11, 49, 0xd8cdb4); ground.box(x, 0.1, z, 49, 0.11, 3, 0xd8cdb4);
      solid.cyl(x, 0.15, z, 5, 5, 0.8, 20, 0xbdb6a6); neon.cyl(x, 0.9, z, 4.6, 4.6, 0.08, 20, 0x3fb8d8); solid.cyl(x, 0.9, z, 0.9, 0.6, 2.4, 10, 0xbdb6a6); solid.cyl(x, 3.3, z, 1.8, 1.8, 0.25, 14, 0xbdb6a6); addBoxCollider(x, z, 8, 8, 2);
      for (let k = 0; k < 16; k++) { const a = R() * TAU, r = 14 + R() * 9; const tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; if (Math.abs(tx - x) > 3 && Math.abs(tz - z) > 3) tree(tx, tz, 'b'); }
      const ax = x + 14, az = z + 14; birch.push({ x: ax, z: az, r: 1, s: 1.8, c: 0xffffff }); addBoxCollider(ax, az, 0.9, 0.9); board(ax, 1.5, az + 2.2, 3.4, 1, 0, signTex('IKKE SPIS EPLENE', 'Hilsen Gud', '#f7f2dd', '#7a2020', 512, 150)); solid.box(ax, 0.1, az + 2.1, 0.14, 1.2, 0.1, 0x6b4a2c);
    } else if (id === '3,4') { // Torget
      lot(0xb7a58f); for (let k = 0; k < 6; k++) { const sx = x - 15 + (k % 3) * 15, sz = z + (k < 3 ? -13 : 15), c = [0xd84a4a, 0x3f7d58, 0xe0a83a][k % 3]; solid.box(sx, 0.15, sz, 5, 1.1, 2.6, 0x8a5a36); solid.gable(sx, 2.8, sz, 5.4, 1.2, 3.4, c, 'x', c, 0.2); for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) solid.box(sx + a * 2.4, 0.15, sz + b * 1.3, 0.12, 2.7, 0.12, 0xffffff); neon.box(sx, 2.7, sz, 4.6, 0.08, 0.1, 0xffd890); addBoxCollider(sx, sz, 5, 2.6, 2); }
      spruce.push({ x, z, r: 0, s: 3.2 }); addBoxCollider(x, z, 2, 2); for (let k = 0; k < 90; k++) { const t = k / 90, a = k * 0.62, r = (1 - t) * 5.9 + 0.3; neon.box(x + Math.cos(a) * r, 4 + t * 17, z + Math.sin(a) * r, 0.28, 0.28, 0.28, [0xffd166, 0xff5d5d, 0x7cf5a5, 0x7cc8ff][k % 4]); } cross(neon, x, 21, z, 2.4, 0xffe08a);
    } else if (id === '4,4') { // Mammon Tower
      lot(0x2f3136); office.box(x, 0.15, z, 30, 52.8, 30, 0xffcf5a, { uv: [13.2, 13.2], noTop: true }); office.box(x, 52.9, z, 22, 39.6, 22, 0xffd873, { uv: [13.2, 13.2], noTop: true }); solid.box(x, 52.8, z, 31, 1, 31, 0xd4a017); solid.box(x, 92.4, z, 23, 1, 23, 0xd4a017); solid.cyl(x, 93.4, z, 6, 0, 16, 4, 0xffd23f); solid.box(x, 0.15, z, 31, 5, 31, 0x1e1e22); addBoxCollider(x, z, 31, 31, 120);
      for (const [dx, dz, r] of [[0, 15.7, 0], [0, -15.7, Math.PI], [15.7, 0, Math.PI / 2], [-15.7, 0, -Math.PI / 2]]) board(x + dx, 3, z + dz, 24, 4, r, signTex('MAMMON EIENDOM AS', 'Alt har en pris', '#15120a', '#ffd23f', 1024, 170), 1.5);
      for (let k = -1; k <= 1; k++) neon.box(x + k * 7, 0.15, z + 15.6, 3, 0.3, 0.1, 0xffd23f);
    } else if (id === '6,3') { // Bensinstasjon
      lot(0x6a6d72); solid.box(x, 0.15, z - 14, 24, 5, 12, 0xf2f2f2, { top: 0x666a70 }); addBoxCollider(x, z - 14, 24, 12, 6); neon.box(x, 0.6, z - 7.94, 18, 2.8, 0.1, 0xffe2b0); board(x, 4.6, z - 7.8, 14, 2, 0, signTex('SIRKEL NÅDE', '', '#d02a2a', '#fff', 1024, 146), 1.3);
      solid.box(x, 5.6, z + 6, 28, 0.9, 12, 0xd02a2a, { bottom: true }); neon.box(x, 5.52, z + 6, 22, 0.06, 7, 0xfff4dd, { bottom: true }); for (const s of [-10, 10]) { solid.box(x + s, 0.15, z + 6, 0.6, 5.5, 0.6, 0xffffff); addBoxCollider(x + s, z + 6, 0.8, 0.8); solid.box(x + s * 0.4, 0.15, z + 6, 1.1, 1.9, 0.7, 0xf2f2f2); neon.box(x + s * 0.4, 1.3, z + 6.37, 0.7, 0.4, 0.02, 0x7cf5a5); addBoxCollider(x + s * 0.4, z + 6, 1.1, 0.7, 2); }
    } else if (id === '1,5') { lot(0x55585e); store(x, z - 5, 'BØNNPRIS', 'Alltid billig i ånden', '#ffd400', '#c4161c'); } else if (id === '5,5') { lot(0x55585e); store(x, z - 5, 'REMI 3:16', 'Det frelste er ofte det beste', '#123a8c', '#ffffff'); } else if (id === '2,2') { lot(0x55585e); store(x, z - 5, 'KANA VINMONOPOL', 'Du tar med vannet, vi fikser resten', '#5b0f2e', '#f4d9a0'); } else if (id === '5,2') { lot(0x55585e); store(x, z - 5, 'NÅDESEN', 'Pølse, avis og tilgivelse', '#e8edf2', '#1f5f9e'); } else if (id === '7,5') { // Aldershjem
      lot(0x79a35c); for (let f = 0; f < 3; f++) winRow(x, z - 8, 42, 14, 1.6 + f * 3.2, 3); wood.box(x, 0.15, z - 8, 42, 10.4, 14, 0xd9b48a, { uv: [6, 3], noTop: true }); solid.gable(x, 10.5, z - 8, 42, 4, 14, 0x5a3b32, 'x', 0xd9b48a); addBoxCollider(x, z - 8, 42, 14); board(x, 11.3, z - 0.6, 18, 2, 0, signTex('METUSALEM OMSORGSSENTER', 'Aldersgrense 969 år', '#f7f2dd', '#4a3a6a', 1024, 114)); for (let k = 0; k < 6; k++) tree(x - 20 + k * 8, z + 19, 'b');
    } else if (id === '1,1') { // Bedehuset
      lot(0x6f9c55); house(x, z - 6, 16, 26, 'z', 0xf6f3ea, 2); cross(neon, x, 11.6, z + 7.3, 2.4, 0xffe08a); board(x, 5.5, z + 7.2, 9, 1.3, 0, signTex('BEDEHUSET EBENESER', 'Ingen dans etter 21:00', '#ffffff', '#222222', 1024, 148)); board(x, 3.45, z + 7.24, 5.2, 0.95, 0, signTex('AMEN-NATION', '', '#2f3a24', '#ffd166', 512, 94)); for (let k = 0; k < 9; k++) tree(x + (k % 2 ? 19 : -19) + R() * 3, z - 20 + k * 4.6);
    } else if (id === '7,0') { // Himmelspretten
      lot(0x6f9c55); ramps.push({ x: x - 4, z, sx: 1, sz: 0, len: 34, w: 9, h: 9.5 }); board(x - 20, 4.6, z + 9, 9, 2.4, -Math.PI / 2, signTex('HIMMELSPRETTEN', 'Hopp på eget ansvar', '#1c66b8', '#fff', 1024, 270)); solid.box(x - 19.8, 0.1, z + 9, 0.2, 3.5, 0.3, 0x555555);
    } else if (bj === 7 && bi < 4) { // Bryggen
      lot(0x9d9486); const cols = [0xb03a2e, 0xe0a83a, 0xf0ead8, 0xc4652f, 0x7a2f26, 0xd9c08a, 0x5f7f6a];
      for (let k = 0; k < 5; k++) { const hx = x - 19.2 + k * 9.6, c = cols[(k + bi * 3) % 7]; house(hx, z + 9, 9.2, 22, 'z', c, 3, 0); house(hx, z - 15, 9.2, 14, 'z', cols[(k + bi * 2 + 3) % 7], 2, 1); }
    } else if (bj === 7) { // Solstranda: pastell og neon
      lot(0xe6d8bd); const cols = [0xffb3c7, 0xa8e6e1, 0xffe0a3, 0xc9b6ff], nc = [0xff3fa4, 0x25e6e6, 0xffc53d, 0xa65bff], names = [['PARADIS HOTELL', 'Uten slange'], ['JORDAN SPA', 'Full neddykking'], ['CLUB KAPERNAUM', 'Åpent til siste salme'], ['MOTELL MANNA', 'Frokost fra oven']][bi - 4];
      for (let k = 0; k < 3; k++) { const hx = x - 16.5 + k * 16.5, h = [13.2, 19.8, 16.5][(k + bi) % 3], c = (k + bi) % 4; apt.box(hx, 0.15, z + 4, 14, h, 22, cols[c], { uv: [13.2, 13.2], noTop: true }); solid.box(hx, h, z + 4, 14.5, 1, 22.5, 0xffffff); addBoxCollider(hx, z + 4, 14.3, 22.3, h + 1); solid.box(hx, h, z + 14.6, 3, 5, 1.4, cols[(c + 1) % 4]); for (let f = 1; f < h / 3.3; f++) neon.box(hx, f * 3.3 + 0.1, z + 15.06, 14.1, 0.14, 0.14, nc[c]); for (const s of [-1.6, 1.6]) neon.box(hx + s, 0.3, z + 15.2, 0.16, h + 4.6, 0.16, nc[(c + 1) % 4]); }
      board(x, 5.6, z + 15.4, 15, 2.6, 0, signTex(names[0], names[1], '#1a1030', '#ff8ad1', 1024, 178), 1.6); for (let k = 0; k < 5; k++) palms.push({ x: x - 22 + k * 11, z: z + 22.5, r: R() * 6, s: 0.9 + R() * 0.3 });
    } else if (down) {
      lot(0x8f9296); const cols = [0xffffff, 0xd8e6f2, 0xe9d9c4, 0xbfd0de];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const h = 13.2 * (1 + Math.floor(R() * 3)) + 6.6; tower(x + a * 12.4, z + b * 12.4, 20, 20, h, pick(cols, R), R() < 0.6 ? office : apt); }
    } else if (bj <= 1 || (bi === 0 && bj < 5) || (bi === 7 && bj < 3)) { // Villastrøk
      lot(0x6f9c55); for (let k = 0; k < 6; k++) { const hx = x - 16 + (k % 3) * 16, up = k < 3; house(hx, z + (up ? -13 : 13), 9 + R() * 1.5, 8.5, R() < 0.6 ? 'x' : 'z', pick(HOUSE, R), R() < 0.65 ? 2 : 1, up ? 1 : 0); if (k % 3) hedges.push({ x: hx - 8, z: z + (up ? -15 : 15), s: 1 }); }
      for (let k = 0; k < 6; k++) tree(x - 21 + k * 8.4, z + (R() - 0.5) * 4);
    } else { // Blandede blokker
      lot(0x7f9a68); const cols = [0xf0e2c8, 0xe8c9b0, 0xd7dfd2, 0xf2ead8, 0xcfd6de, 0xe3b9a0]; const h = [9.9, 13.2, 16.5][Math.floor(R() * 3)], c = pick(cols, R);
      if (R() < 0.5) { tower(x, z - 16, 44, 13, h, c, apt); tower(x, z + 16, 44, 13, h, pick(cols, R), apt); for (let k = 0; k < 5; k++) tree(x - 18 + k * 9, z + (R() - 0.5) * 6); } else { tower(x - 16, z, 13, 44, h, c, apt); tower(x + 14, z - 13, 18, 16, h + 3.3, pick(cols, R), apt); tower(x + 14, z + 13, 18, 16, h, pick(cols, R), apt); for (let k = 0; k < 4; k++) tree(x - 3 + R() * 3, z - 18 + k * 12); }
      if (R() < 0.6) { const [a, b, q, w] = pick([['HAR DU HUSKET Å ANGRE?', 'Åpen skriftestol hele døgnet', '#1b1430', '#ff8ad1'], ['TESTAMENT S', '0–100 på tre dager', '#e9edf0', '#c4161c'], ['VI SELGER DEG HIMMELEN', 'Fra 12 mill. + omk. | Mammon Eiendom', '#15120a', '#ffd23f'], ['VAFLER FREDAG 18:00', 'Kom som du er. Ta med syltetøy.', '#8c2f39', '#ffe9c9'], ['SMÅGRUPPE?', 'Vi har plass til én til', '#17616b', '#e8fff8'], ['DUGNAD LØRDAG', 'Deltakelse er frivillig. Gud ser deg.', '#2d5a2d', '#ffffff']], R); board(x, h + 4.6, z + 22.8, 15, 4, 0, signTex(a, b, q, w, 1024, 273), 1.2); solid.box(x, h * 0 + 0.15, z + 22.6, 0.4, h + 3, 0.2, 0x555b60); solid.box(x, h + 2.4, z + 22.6, 15.4, 4.4, 0.2, 0x3a3e44); }
    }
  }
  // Kollektivet der Jonas og Lydia bor
  board(PLACES.home.x, 3.6, 58.75, 6, 1, 0, signTex('KOLLEKTIVET', '', '#1b1430', '#ffd166', 512, 86)); solid.box(PLACES.home.x, 0.1, 58.65, 6.2, 0.2, 0.1, 0x555555);

  // --- Stavkirken ---
  { const x = ISLE.x, z = ISLE.z, b = 7, D = 0x4a2c18, K = 0x2c1a10; solid.box(x, b - 0.5, z, 15, 1, 21, 0x77736a);
    wood.box(x, b, z, 13, 3.4, 19, D, { uv: [6, 3], noTop: true }); solid.gable(x, b + 3.2, z, 13, 3.2, 19, K, 'z', D, 0.9); wood.box(x, b + 4.5, z, 8, 4, 14, D, { uv: [6, 3], noTop: true }); solid.gable(x, b + 8.3, z, 8, 5, 14, K, 'z', D, 0.8); wood.box(x, b + 11, z, 4.4, 3.4, 4.4, D, { uv: [6, 3], noTop: true }); solid.gable(x, b + 14.2, z, 4.4, 3, 4.4, K, 'z', D, 0.6); solid.box(x, b + 17, z, 1.8, 1.8, 1.8, D); solid.cyl(x, b + 18.6, z, 1.7, 0, 6, 4, K, Math.PI / 4); cross(neon, x, b + 24.2, z, 2, 0xffe08a);
    for (const [yy, l] of [[8.3 + 5, 7.8], [14.2 + 3, 2.8]]) for (const s of [-1, 1]) { solid.box(x, b + yy - 0.2, z + s * l, 0.3, 1.5, 0.3, K); solid.box(x, b + yy + 1.1, z + s * (l + 0.5), 0.26, 0.34, 1.3, K); }
    solid.box(x, b, z + 9.6, 2.4, 3, 0.3, 0x8a5a36); for (const s of [-1, 1]) { window(x + s * 3.8, b + 1.2, z + 9.5, 0); for (let k = -2; k <= 2; k++) window(x + s * 6.5, b + 1.2, z + k * 3.4, s > 0 ? 1 : 3, 0.8, 1.2); } addBoxCollider(x, z, 14, 20, 40);
    for (let k = 0; k < 46; k++) { const a = R() * TAU, r = 30 + R() * 32, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; if (Math.abs(tx) > 11 || tz < z) { spruce.push({ x: tx, z: tz, y: terrainH(tx, tz) - 0.1, r: R() * 6, s: 0.8 + R() * 0.9 }); addBoxCollider(tx, tz, 0.5, 0.5, 14); } } }

  // --- Arken ---
  { const s = new THREE.Shape(); s.moveTo(-24, 3); s.quadraticCurveTo(-23, -2, -17, -3); s.lineTo(17, -3); s.quadraticCurveTo(24, -2, 26, 4.5); s.lineTo(20, 3); s.closePath();
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 11, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 1.6, bevelSegments: 3 }), new THREE.MeshLambertMaterial({ color: 0x7a4e2b })); hull.position.set(PIER.x + 8.2, 0.6, 372); hull.rotation.y = 0; hull.castShadow = true; scene.add(hull);
    const ax = PIER.x + 32 - 24, az = 377.5; wood.box(ax, 3.4, az, 28, 5, 9, 0x9a6a3c, { uv: [6, 3], noTop: true }); solid.gable(ax, 8.4, az, 28, 3, 9, 0x4a2c18, 'x', 0x9a6a3c); winRow(ax, az, 28, 9, 4.8, 3.4, [0, 2]); hull.position.x = ax; board(ax, 1.6, 370.2, 12, 2, Math.PI, signTex('ARKEN', 'To av hvert slag. Følg køen.', '#5a3519', '#ffe9c9', 1024, 170)); }
  for (let z = PIER.z0 + 4; z < PIER.z1; z += 14) for (const s of [-1, 1]) solid.cyl(PIER.x + s * 4.8, -5, z, 0.25, 0.25, 6.2, 6, 0x5a4430);
  for (let k = 0; k < 9; k++) { palms.push({ x: 20 + k * 31 + R() * 6, z: 299 + R() * 3, y: -0.05, r: R() * 6, s: 1 + R() * 0.35 }); parasols.push({ x: 30 + k * 28 + R() * 8, z: 309 + R() * 5, y: -0.1, c: [0xff5d8f, 0x25c9e6, 0xffd166, 0xffffff][k % 4] }); }
  palms.forEach((p) => addBoxCollider(p.x, p.z, 0.5, 0.5, 6));
  hedges.forEach((h) => { solid.box(h.x, 0.15, h.z, 0.8, 1.1, 14, 0x3f6e38); addBoxCollider(h.x, h.z, 0.8, 14, 1.3); });

  // --- Ramper i gatene ---
  for (const [x, z, sx, sz] of [[-216, -108, 0, -1], [216, 108, 0, 1], [-108, 288, -1, 0], [108, -216, 1, 0], [-288, 108, 0, 1]]) ramps.push({ x, z, sx, sz, len: 11, w: 5.5, h: 2.6 });
  for (const r of ramps) { const n = 10; for (let k = 0; k < n; k++) { const e = (t) => { const f = (t - 0.5) * r.len; return [r.x + f * r.sx, r.h * t * (0.45 + 0.55 * t) + 0.04, r.z + f * r.sz]; }, a = e(k / n), b = e((k + 1) / n), w = r.w / 2, L = (p, s, y = p[1]) => [p[0] + s * w * r.sz, y, p[2] - s * w * r.sx]; solid.quad(L(a, -1), L(b, -1), L(b, 1), L(a, 1), k % 2 ? 0xe0b020 : 0xc8c8c8); solid.quad(L(a, 1), L(b, 1), L(b, -1), L(a, -1), k % 2 ? 0xe0b020 : 0xc8c8c8); for (const s of [-1, 1]) { solid.quad(L(a, s, 0), L(b, s, 0), L(b, s), L(a, s), 0xd84a7a); solid.quad(L(b, s, 0), L(a, s, 0), L(a, s), L(b, s), 0xd84a7a); } if (k === n - 1) { solid.quad(L(b, -1, 0), L(b, 1, 0), L(b, 1), L(b, -1), 0xd84a7a); solid.quad(L(b, 1, 0), L(b, -1, 0), L(b, -1), L(b, 1), 0xd84a7a); } } }

  // Baksiden og sidene av rampene er harde, men bare for den som er lavere enn kanten.
  for (const r of ramps) {
    const at = (t) => r.h * t * (0.45 + 0.55 * t), put = (t, side, w, d, h) => { const f = (t - 0.5) * r.len, s = side * r.w / 2; addBoxCollider(r.x + f * r.sx + s * r.sz, r.z + f * r.sz - s * r.sx, r.sx ? d : w, r.sx ? w : d, h); };
    put(1, 0, r.w, 0.2, at(1 - 3 / r.len) - 0.5);
    for (let t = 0.45; t < 1; t += 0.1) for (const s of [-1, 1]) put(t + 0.05, s, 0.2, r.len * 0.1, Math.max(0.2, at(t - 1.5 / r.len) - 0.5));
  }

  // --- Materialer og masker ---
  const clad = canvasTex(64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(0,0,0,.2)'; for (let k = 0; k < 8; k++) c.fillRect(0, k * 8, 64, 1.5); }, true);
  const winDraw = (em) => (c, w, h) => { for (let k = 0; k < 4; k++) { const x = k * 64, l = [1, 0, 1, 0.5][k]; c.fillStyle = em ? '#000' : '#fff'; c.fillRect(x, 0, 64, h); c.fillStyle = em ? (l === 1 ? '#ffc878' : l ? '#a8703a' : '#050505') : '#33475a'; for (const [a, b] of [[7, 7], [35, 7], [7, 42], [35, 42]]) c.fillRect(x + a, b, 22, b > 7 ? 47 : 29); } };
  const winMat = new THREE.MeshStandardMaterial({ map: canvasTex(256, 96, winDraw(false)), emissiveMap: canvasTex(256, 96, winDraw(true)), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 }); nightMats.push([winMat, 1.4]);
  scene.add(road.mesh(snowy(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.22), false), ground.mesh(snowy(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.8), false), solid.mesh(flat({ side: THREE.FrontSide })), wood.mesh(flat({ map: clad })), office.mesh(facade('office')), apt.mesh(facade('apt')), win.mesh(winMat, false));
  scene.add(paint.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }), false));
  G.neonMat = new THREE.MeshBasicMaterial({ vertexColors: true }); scene.add(neon.mesh(G.neonMat, false));

  // --- Vegetasjon og gatemøbler ---
  const mat = flat();
  let g = new Geo(); g.cyl(0, 0, 0, 0.22, 0.14, 1.6, 6, 0x5a4030); for (let k = 0; k < 4; k++) g.cyl(0, 1 + k * 1.25, 0, 1.9 - k * 0.42, 0, 2.3 - k * 0.15, 8, [0x24492f, 0x2a5436, 0x2f5e3c, 0x356844][k], k); makeInst(g.build(), mat, spruce);
  g = new Geo(); g.cyl(0, 0, 0, 0.16, 0.1, 2.8, 6, 0xe8e6e0); g.box(0, 1.1, 0.1, 0.16, 0.12, 0.1, 0x333333);
  const leaf = g.build(), blobs = []; for (const [x, y, z, r] of [[0, 3.8, 0, 1.35], [0.8, 3.2, 0.3, 0.9], [-0.7, 3.4, -0.4, 0.95], [0.1, 4.7, 0.1, 0.9]]) { const s = new THREE.IcosahedronGeometry(r, 1); s.translate(x, y, z); blobs.push(s); }
  const bg = blobs.map((s) => { const n = s.attributes.position.count, c = new Float32Array(n * 3); C.set(0x6fae48).multiplyScalar(0.85 + R() * 0.25); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); s.setAttribute('color', new THREE.BufferAttribute(c, 3)); return s; });
  makeInst(leaf, mat, birch); bg.forEach((s) => makeInst(s, mat, birch));
  g = new Geo(); for (let k = 0; k < 7; k++) g.cyl(Math.sin(k * 0.25) * 0.35, k * 0.85, 0, 0.2 - k * 0.012, 0.16 - k * 0.01, 0.9, 7, k % 2 ? 0x9a7a52 : 0x8a6b46); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, dx = Math.cos(a), dz = Math.sin(a), px = 0.35; let r0 = 0, y0 = 5.95; for (let s = 1; s <= 4; s++) { const r1 = s * 0.75, y1 = 5.95 + 0.75 * Math.sin(s * 0.55) - s * s * 0.09, w0 = s === 1 ? 0.1 : 0.42 - s * 0.05, w1 = s === 4 ? 0.02 : 0.38 - s * 0.05; const P = (r, y, w) => [px + dx * r - dz * w, y, dz * r + dx * w]; g.quad(P(r0, y0, w0), P(r1, y1, w1), P(r1, y1, -w1), P(r0, y0, -w0), 0x3f9a55); g.quad(P(r0, y0, -w0), P(r1, y1, -w1), P(r1, y1, w1), P(r0, y0, w0), 0x357f49); r0 = r1; y0 = y1; } } makeInst(g.build(), mat, palms);
  g = new Geo(); g.cyl(0, 0, 0, 0.05, 0.05, 2.3, 6, 0xffffff); g.cyl(0, 2, 0, 1.6, 0, 0.7, 10, 0xffffff); makeInst(g.build(), mat, parasols);
  g = new Geo(); g.cyl(0, 0, 0, 0.12, 0.08, 6.4, 7, 0x4a5058); g.box(0, 6.3, 0.9, 0.12, 0.12, 2, 0x4a5058); g.box(0, 6.2, 1.8, 0.34, 0.14, 0.9, 0x33383e); knockable(makeInst(g.build(), mat, lamps), lamps, 'lamp');
  g = new Geo(); g.cyl(0, 0, 0, 0.35, 0.42, 1.1, 10, 0xffffff); g.cyl(0, 1.1, 0, 0.45, 0.3, 0.18, 10, 0xcccccc); knockable(makeInst(g.build(), mat, bins), bins, 'bin');
  g = new Geo(); g.box(0, 0.45, 0, 2, 0.1, 0.5, 0xffffff); g.box(0, 0.6, -0.25, 2, 0.5, 0.08, 0xffffff); g.box(-0.8, 0, 0, 0.1, 0.5, 0.45, 0x777777); g.box(0.8, 0, 0, 0.1, 0.5, 0.45, 0x777777); knockable(makeInst(g.build(), mat, benches), benches, 'bench');
  // Lys fra gatelyktene: falske lyssirkler i stedet for hundrevis av ekte lyskilder.
  const glowT = canvasTex(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,205,130,1)'); r.addColorStop(0.5, 'rgba(255,190,110,.35)'); r.addColorStop(1, 'rgba(255,180,100,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
  const heads = lamps.map((l) => ({ x: l.x + Math.sin(l.r) * 1.8, z: l.z + Math.cos(l.r) * 1.8 }));
  G.poolMat = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const pool = makeInst(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), G.poolMat, heads.map((h) => ({ ...h, y: 0.2 })), false); pool.receiveShadow = false; pool.renderOrder = 2; G.pools = pool;
  G.bulbMat = new THREE.MeshBasicMaterial({ color: 0x888888 }); makeInst(new THREE.BoxGeometry(0.26, 0.05, 0.75), G.bulbMat, lamps.map((l, i) => ({ ...heads[i], y: 6.17, r: l.r })), false);

  // --- Gullsalmebøker (samleobjekter) ---
  for (const [x, z] of [[-36, -62], [36, -14], [57, 57], [-14, 57], [180, -60], [-252, -252], [252, 62], [-180, -204], [0, -470], [18, -520], [-18, -515], [-144, 340], [-140, 389], [270, 306], [30, 305], [-280, 303], [-302, 0], [302, -144], [0, -330], [252, -223], [-108, 20], [108, 62], [-252, 82], [144, -273]]) books.push({ x, z, i: books.length });
}

let lastNight = -1;
export function updateWorldLights() {
  const n = G.night; if (Math.abs(n - lastNight) < 0.01) return; lastNight = n;
  for (const [m, k, base = 0] of nightMats) m.emissiveIntensity = base + n * k;
  G.poolMat.opacity = n * 0.55; G.pools.visible = n > 0.02; G.bulbMat.color.setRGB(0.5 + n * 3, 0.5 + n * 2.2, 0.5 + n * 1.2);
  G.neonMat.color.setScalar(0.9 + n * 0.9);
}

// ---------- Kart ----------
export const MAP = { x0: -420, z0: -600, w: 840, h: 1020, s: 1 };
export function drawMap() {
  const c = document.createElement('canvas'); c.width = MAP.w; c.height = MAP.h; const g = c.getContext('2d');
  const img = g.createImageData(MAP.w, MAP.h);
  for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) { const x = i + MAP.x0, z = j + MAP.z0, h = terrainH(x, z), k = (j * MAP.w + i) * 4; const q = h < WATER ? [36, 74, 104] : h < -0.3 || z > 298 ? [196, 176, 132] : [74, 104, 78]; img.data.set([...q, 255], k); }
  g.putImageData(img, 0, 0); g.translate(-MAP.x0, -MAP.z0);
  g.fillStyle = '#c9ccd2'; g.fillRect(-295, -295, 590, 590); g.fillRect(-7, -450, 14, 160); g.fillStyle = '#a07a52'; g.fillRect(PIER.x - 5, PIER.z0, 10, PIER.z1 - PIER.z0);
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const id = a + ',' + b; g.fillStyle = id === '4,3' || id === '7,0' ? '#4f7f4a' : b === 7 && a > 3 ? '#8d7a78' : b < 2 ? '#5a7257' : '#5a6070'; g.fillRect(blockPos(a) - 29, blockPos(b) - 29, 58, 58); }
  const seen = new Set(); g.fillStyle = 'rgba(28,30,40,.5)'; for (const l of hash.values()) for (const b of l) if (!seen.has(b) && b.x1 - b.x0 > 3) { seen.add(b); g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); }
  return c;
}
// GPS: langs veinettet fra a til b.
export function route(a, b) {
  const near = (p) => { const i = clamp(Math.round(p.x / PITCH) + 4, 0, 8), j = clamp(Math.round(p.z / PITCH) + 4, 0, 8); return p.z < -300 ? [4, 0] : [i, j]; };
  const [ai, aj] = near(a), [bi, bj] = near(b), pts = [[a.x, a.z]];
  const vertical = Math.abs(a.x - roadPos(ai)) < Math.abs(a.z - roadPos(aj));
  if (Math.hypot(a.x - b.x, a.z - b.z) > 45) { pts.push([roadPos(ai), roadPos(aj)], vertical ? [roadPos(ai), roadPos(bj)] : [roadPos(bi), roadPos(aj)], [roadPos(bi), roadPos(bj)]); }
  pts.push([b.x, b.z]); return pts;
}
