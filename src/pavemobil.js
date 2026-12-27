// Pavemobilen: Salig Boble uten tak, med glasskuppel, gulllister og to små flagg. Den bygges av modellen når den er hentet, både den nære og den lette.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { påBil } from './bilmodell.js';

const GULL = 0xe0a92e, HVIT = 0xf4f1e8, s01 = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
const Z0 = -0.21, A = 0.625, B = 0.97, HØY = 1.02; // midten, halve bredden, halve lengden og høyden på kuppelen
const kant = (z) => 0.94 + 0.06 * s01((z - 0.4) / 0.38) + 0.2 * s01((-z - 0.55) / 0.65); // der karosseriet kuttes
const ring = (a, k = 1) => { const c = Math.cos(a), s = Math.sin(a), e = 0.56; return [Math.sign(c) * Math.abs(c) ** e * A * k, Z0 + Math.sign(s) * Math.abs(s) ** e * B * k]; }, inne = (x, z) => (Math.abs(x) / A) ** 3.57 + (Math.abs(z - Z0) / B) ** 3.57 < 1;
const farget = (g, c) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); return g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };
const rør = (P, r, c, lukket, n = 72, m = 10) => farget(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), lukket), n, r, m, lukket), c);
const flate = (na, nt, f, snu) => { // et nett av ringer rundt bilen
  const p = [], ix = []; for (let j = 0; j <= nt; j++) for (let i = 0; i <= na; i++) p.push(...f((i / na) * Math.PI * 2, j / nt)); for (let j = 0; j < nt; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; ix.push(...(snu ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= nt; j++) { const a = j * (na + 1), b = a + na, v = new THREE.Vector3().fromBufferAttribute(N, a).add(new THREE.Vector3().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
};
const boble = (a, t) => { const f = (t * Math.PI) / 2, [x, z] = ring(a, Math.cos(f) ** 0.62), h = Math.sin(f) ** 0.82, k = kant(ring(a)[1]); return [x, k + (0.94 + HØY - k) * h, z]; };
// Alt over kanten i kupeen klemmes ned til kanten. Det som havner inne i ringen fjernes, resten blir en smal hylle rundt kuppelen.
function kutt(g) {
  const P = g.attributes.position, ix = g.index.array, n = P.count, over = new Uint8Array(n); for (let i = 0; i < n; i++) { const z = P.getZ(i), y = P.getY(i); over[i] = z > -1.22 && z < 0.82 && y > kant(z) ? 1 : 0; }
  const alt = (i, y) => P.getY(i) > y && P.getZ(i) > -1.25 && P.getZ(i) < 1.08, gammelt = (i) => (g.attributes.aU.getX(i) < 0.5 && alt(i, 0.42)) || (g.attributes.aK.getX(i) < 0.5 && alt(i, 0.93) && P.getZ(i) > 0.6 && Math.abs(P.getX(i)) < 0.56); // det gamle interiøret og vindusviskerne
  const hel = [], ny = []; for (let t = 0; t < ix.length; t += 3) { const q = [ix[t], ix[t + 1], ix[t + 2]], s = over[q[0]] + over[q[1]] + over[q[2]]; if (q.every(gammelt)) continue; if (!s) hel.push(...q); else if (s < 3) hel.push(...q); else if (!q.every((i) => inne(P.getX(i), P.getZ(i))) && g.attributes.aU.getX(q[0]) > 0.5 && g.attributes.normal.getY(q[0]) > -0.2) ny.push(...q); }
  for (let i = 0; i < n; i++) if (over[i]) P.setY(i, kant(P.getZ(i))); g.setIndex(hel); const h = g.clone(); h.setIndex(ny); const N = h.attributes.normal, U = h.attributes.uv, C = h.attributes.aC, K = h.attributes.aK; for (const i of new Set(ny)) { N.setXYZ(i, 0, 1, 0); U.setXY(i, 1366 / 1536, 992 / 1024); C.setXYZW(i, 1, 1, 1, 1); K.setXYZW(i, 1, 0, 0.05, 0.25); }
  return ny.length ? mergeGeometries([g, h]) : g;
}
export function kuppel(m) {
  const nær = !!m.glass, R = (k = 1, dy = 0, n = 40) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, [x, z] = ring(a, k); return [x, kant(ring(a)[1]) + dy, z]; }), na = nær ? 64 : 32;
  m.kropp = kutt(m.kropp);
  // Kupeen: et hvitt kar med rødt teppe, to stoler med gull på ryggen, dashbord og ratt
  const kar = farget(flate(na, 2, (a, t) => { const [x, z] = ring(a, 1 - 0.05 * t); return [x, kant(ring(a)[1]) * (1 - t) + 0.4 * t, z]; }, false), 0xd9d3c4), gulv = farget(flate(na, 1, (a, t) => { const [x, z] = ring(a, 0.96 * (1 - t) + 0.001); return [x, 0.43, z]; }, false), 0x7d1220), I = [kar, gulv];
  const boks = (w, h, d, x, y, z, c, rx = 0) => { const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position, e = (v) => Math.sign(v) * Math.abs(v) ** 0.42; for (let i = 0; i < p.count; i++) p.setXYZ(i, (e(p.getX(i)) * w) / 2, (e(p.getY(i)) * h) / 2, (e(p.getZ(i)) * d) / 2); g.computeVertexNormals(); I.push(farget(g.rotateX(rx).translate(x, y, z), c)); };
  for (const s of [-1, 1]) { boks(0.44, 0.16, 0.46, s * 0.27, 0.6, -0.36, HVIT); boks(0.44, 0.62, 0.13, s * 0.27, 0.88, -0.64, HVIT, -0.12); boks(0.3, 0.07, 0.06, s * 0.27, 1.21, -0.68, GULL, -0.12); }
  boks(1.05, 0.2, 0.2, 0, 0.86, 0.56, HVIT); påBil(m, I, [0, 0, 0.7, 0], 0);
  const O = [rør(R(1, 0.012), 0.03, GULL, true, nær ? 140 : 60, nær ? 10 : 6), rør(R(1.035, -0.018), 0.022, GULL, true, nær ? 140 : 60, 6)], b = (x) => (0.94 + HØY) - 0.012 - x; // gullringen, og to tynne bøyler over glasset
  for (const a0 of [0, Math.PI / 2]) O.push(rør(Array.from({ length: 25 }, (_, i) => { const t = i / 12; return t <= 1 ? boble(a0, t) : boble(a0 + Math.PI, 2 - t); }), 0.011, GULL, false, nær ? 80 : 40, 6)); O.push(farget(new THREE.SphereGeometry(0.05, 14, 10).translate(0, b(0) + 0.03, Z0), GULL), farget(new THREE.BoxGeometry(0.026, 0.2, 0.026).translate(0, b(0) + 0.16, Z0), GULL), farget(new THREE.BoxGeometry(0.12, 0.026, 0.026).translate(0, b(0) + 0.19, Z0), GULL));
  const side = (z) => 0.664 - 0.16 * Math.min(1, Math.max(0, (z - 0.75) / 1.1)) ** 1.6 - 0.2 * Math.min(1, Math.max(0, (-z - 0.8) / 1.1)) ** 1.8; for (const s of [-1, 1]) O.push(rør([-0.98, -0.8, -0.5, -0.2, 0.2, 0.5, 0.75, 0.86].map((z) => [s * side(z), 0.886, z]), 0.016, GULL, false, 40, 6)); // gulllist langs siden
  const ratt = new THREE.TorusGeometry(0.16, 0.014, 8, 28).rotateX(-0.45).translate(0.27, 0.98, 0.4); O.push(farget(ratt, GULL));
  const fl = [], stang = []; for (const s of [-1, 1]) { const x = s * 0.6, z = 1.28, y = 0.72; stang.push(farget(new THREE.CylinderGeometry(0.008, 0.01, 0.52, 8).translate(x, y + 0.26, z), GULL), farget(new THREE.SphereGeometry(0.02, 10, 8).translate(x, y + 0.53, z), GULL)); // flagget er gult nærmest stanga og hvitt ytterst
    for (const [i0, c] of [[0, 0xf2c200], [1, 0xfbfaf5]]) for (const v of [0, 1]) { const g = new THREE.PlaneGeometry(0.15, 0.19, 6, 1), p = g.attributes.position; if (v) g.rotateY(Math.PI); for (let i = 0; i < p.count; i++) { const l = p.getX(i) + 0.075 + i0 * 0.15, yy = p.getY(i); p.setXYZ(i, x + Math.sin(l * 17) * 0.022 * (0.3 + l * 3) + (v ? -0.0015 : 0.0015), y + 0.41 + yy, z - l); } g.computeVertexNormals(); fl.push(farget(g, c)); } }
  påBil(m, [...O, ...stang], [0, 0, 0.2, 0.85]); påBil(m, fl, [0, 0.04, 0.8, 0]);
  const g = flate(na, nær ? 20 : 10, boble, false), n = g.attributes.position.count, C = new Uint8Array(n * 4), K = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { C.set([150, 180, 190, 26], i * 4); K.set([0, 0, 10, 0], i * 4); } // aU er 0, så snøen ikke legger seg på glasset
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(K, 4, true)); g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(n), 1)); m.glass = g;
}
