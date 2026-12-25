import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { faceZ } from './face.js';
// Formene til kropp, klær, hender og sko. Klærne regnes ut fra den samme kroppsflaten, så jakker, skjerf og mønstre følger kroppen.
// Overkroppen har nullpunktet i hofta: x er til siden, y er opp og z er fram. Mål i meter.
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, gs = (x, y = 0) => Math.exp(-(x * x + y * y)), TAU = Math.PI * 2;

// Rutenett med u rundt og v langs formen. Vinklene snus om nødvendig, så utsiden alltid vender ut.
function grid(nu, nv, fn, wrap = true) {
  const P = [], C = [], I = [], w = wrap ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { const q = fn(i / nu, j / nv), c = q[3] ?? 1; P.push(q[0], q[1], q[2]); C.push(c, c, c); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = j * w + ((i + 1) % w), c = a + w, d = b + w; I.push(a, c, b, b, c, d); }
  let vol = 0; const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(); for (let k = 0; k < I.length; k += 3) { A.fromArray(P, I[k] * 3); B.fromArray(P, I[k + 1] * 3); D.fromArray(P, I[k + 2] * 3); vol += A.dot(B.cross(D)); }
  if (vol < 0) for (let k = 0; k < I.length; k += 3) [I[k], I[k + 1]] = [I[k + 1], I[k]];
  return done(P, C, I);
}
function done(P, C, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
const tint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i)) : f; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const curve = (R, y) => { let i = 0; while (i < R.length - 2 && y > R[i + 1][0]) i++; const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)], t = Math.min(1, Math.max(0, (y - b[0]) / (c[0] - b[0]))); return [1, 2, 3].map((k) => { const m = (c[k] - a[k]) / (c[0] - a[0] || 1) * (c[0] - b[0]), n = (d[k] - b[k]) / (d[0] - b[0] || 1) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * n; }); };

// Kroppen: [høyde, halv bredde, dybde foran, dybde bak]
const MAN = [[-0.06, 0.16, 0.105, 0.116], [0.02, 0.17, 0.112, 0.126], [0.12, 0.164, 0.112, 0.102], [0.22, 0.17, 0.117, 0.098], [0.32, 0.186, 0.126, 0.11], [0.4, 0.198, 0.127, 0.118], [0.46, 0.202, 0.114, 0.115], [0.5, 0.192, 0.096, 0.105], [0.53, 0.162, 0.08, 0.092], [0.555, 0.118, 0.069, 0.08], [0.58, 0.084, 0.061, 0.07], [0.605, 0.068, 0.057, 0.065]];
const HER = [[-0.06, 0.168, 0.106, 0.122], [0.02, 0.176, 0.112, 0.132], [0.12, 0.15, 0.104, 0.102], [0.2, 0.142, 0.1, 0.09], [0.3, 0.16, 0.108, 0.1], [0.4, 0.178, 0.108, 0.108], [0.46, 0.184, 0.1, 0.106], [0.5, 0.174, 0.088, 0.098], [0.53, 0.146, 0.075, 0.087], [0.555, 0.108, 0.066, 0.076], [0.58, 0.08, 0.058, 0.067], [0.605, 0.065, 0.054, 0.062]];
const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function skinAt(t, y, off, her) {
  const [w, f, b] = curve(her ? HER : MAN, y), s = Math.sin(t), c = Math.cos(t), e = 0.86, x = pw(s, e) * w, a = Math.abs(x); let z = pw(c, e) * (c > 0 ? f : b);
  if (c > 0) z += her ? 0.036 * gs((a - 0.074) / 0.056, (y - 0.365) / (y < 0.365 ? 0.045 : 0.07)) * Math.min(1, c * 2.5) : 0.007 * gs((a - 0.08) / 0.06, (y - 0.395) / 0.05); else z += 0.007 * gs(x / 0.022) * sm(0.02, 0.15, y) * sm(0.52, 0.45, y);
  const l = Math.hypot(x / w, z / f) || 1; return [x + (off * x) / w / l, y, z + (off * z) / f / l];
}
// Skygge under armene, under brystet og i foldene
const shade = (t, y, her) => { const s = Math.abs(Math.sin(t)), fold = Math.sin(y * 74 + Math.sin(t * 3) * 2.2) * 0.5 + Math.sin(y * 41 - t * 4) * 0.5; return 1 - 0.3 * s ** 6 * sm(0.5, 0.42, y) * sm(0.02, 0.2, y) - (her ? 0.1 * gs((y - 0.3) / 0.03) * Math.max(0, Math.cos(t)) : 0) + 0.035 * fold * sm(0.34, 0.12, y) - 0.12 * sm(0.03, -0.05, y); };
export const torso = (her) => grid(30, 26, (u, v) => { const t = u * TAU, y = -0.05 + v * 0.655, f = 0.0035 * (Math.sin(y * 74 + Math.sin(t * 3) * 2.2) + 0.6 * Math.sin(y * 41 - t * 4)) * sm(0.34, 0.14, y) * sm(-0.03, 0.04, y); return [...skinAt(t, y, f, her), shade(t, y, her)]; });
// Halslinning
export const crew = (her) => grid(26, 7, (u, v) => { const t = u * TAU, a = v * TAU, dip = 0.02 * sm(-0.2, 1, Math.cos(t)), y = 0.582 - dip, p = skinAt(t, y, 0.004 + Math.cos(a) * 0.008, her); return [p[0], y + Math.sin(a) * 0.009, p[2], 0.9]; });

// En flate som ligger utenpå kroppen, med tykkelse langs kanten. a og b er vinkelen den går fra og til.
const cloth = (nu, nv, y0, y1, a, b, off, her, sh = 1, thick = 0.012) => grid(nu + 2, nv, (u, v) => {
  const i = Math.round(u * (nu + 2)), y = y0 + v * (y1 - y0), s = Math.min(1, Math.max(0, (i - 1) / nu)), t = a(y) + (b(y) - a(y)) * s, o = (typeof off === 'function' ? off(t, y, s) : off) - (i === 0 || i === nu + 2 ? thick : 0), p = skinAt(t, y, o, her); return [...p, (typeof sh === 'function' ? sh(t, y, s) : sh) * (i === 0 || i === nu + 2 ? 0.75 : 1)];
}, false);
const hem = (y) => 0.02 * sm(0.12, -0.1, y);
export function blazer(her) { // dressjakke med slag og krage
  const o = (y) => -0.006 + 0.7 * sm(0.17, 0.585, y) + 0.2 * sm(0.05, -0.12, y), L = []; L.push(cloth(28, 24, -0.12, 0.6, o, (y) => TAU - o(y), (t, y) => 0.015 + hem(y) + 0.002 * Math.sin(y * 30 + t * 3), her, (t, y) => shade(t, y, her)));
  for (const s of [1, -1]) {
    const w = (y) => (y < 0.462 ? 0.06 + 0.5 * sm(0.17, 0.46, y) : 0.4 + 0.25 * sm(0.47, 0.58, y)), A = (y) => s * (o(y) - 0.03), B = (y) => s * (o(y) + w(y));
    L.push(cloth(5, 20, 0.175, 0.458, A, B, (t, y, q) => 0.026 + 0.007 * Math.sin(q * Math.PI), her, 0.93, 0.01), cloth(5, 8, 0.468, 0.6, A, B, (t, y, q) => 0.026 + 0.007 * Math.sin(q * Math.PI), her, 0.88, 0.01));
    L.push(cloth(6, 3, 0.05, 0.078, () => s * 0.62, () => s * 1.12, 0.036, her, 0.85)); // lommeklaff
  }
  L.push(cloth(14, 5, 0.565, 0.615, () => 1.1, () => TAU - 1.1, (t, y) => 0.02 + (0.615 - y) * 0.25, her, 0.9)); return mergeGeometries(L);
}
export function parka(her) { // åpen jakke med ståkrage og ribb nederst
  const o = (y) => 0.2 + 0.36 * sm(0.3, 0.6, y), L = []; L.push(cloth(28, 24, -0.05, 0.6, o, (y) => TAU - o(y), (t, y) => 0.02 + 0.016 * sm(0.04, 0.12, y) * sm(0.5, 0.3, y) + 0.003 * Math.sin(y * 34 + Math.sin(t * 4)), her, (t, y) => shade(t, y, her) * (y < 0.0 ? 0.8 : 1)));
  L.push(cloth(20, 5, 0.56, 0.635, () => 0.58, () => TAU - 0.58, (t, y) => 0.022 + (y - 0.56) * 0.22, her, 0.88)); for (const s of [1, -1]) L.push(cloth(5, 8, 0.06, 0.17, (y) => s * (0.62 + (y - 0.06) * 2), (y) => s * (0.7 + (y - 0.06) * 2), 0.042, her, 0.7)); return mergeGeometries(L);
}
export const wings = () => mergeGeometries([1, -1].map((s) => cloth(5, 5, 0.535, 0.6, (y) => s * (0.02 + 0.1 * sm(0.6, 0.535, y)), (y) => s * (0.95 + 0.1 * sm(0.6, 0.535, y)), (t, y) => 0.012 + (0.6 - y) * 0.2, false, (t, y) => 0.92 + (y - 0.53) * 1.1, 0.006)));
export const tie = () => mergeGeometries([cloth(4, 14, 0.13, 0.555, (y) => -(y < 0.165 ? 0.3 * sm(0.125, 0.165, y) : 0.3 - 0.17 * sm(0.16, 0.54, y)) - 0.0, (y) => (y < 0.165 ? 0.3 * sm(0.125, 0.165, y) : 0.3 - 0.17 * sm(0.16, 0.54, y)), 0.011, false, (t, y) => (Math.sin((y + t * 0.09) * 150) > 0.55 ? 1.25 : 0.95)), cloth(4, 4, 0.545, 0.585, (y) => -0.16 - (y - 0.545) * 3, (y) => 0.16 + (y - 0.545) * 3, 0.022, false, 1)]);
export function scarf() {
  const ring = grid(28, 9, (u, v) => { const t = u * TAU, a = v * TAU, r = 0.03 + 0.005 * Math.sin(t * 5 + 1), p = skinAt(t, 0.585, 0.024 + Math.cos(a) * r, false), k = Math.sin(a * 2 + t * 6); return [p[0], 0.592 - 0.03 * sm(0, 1, Math.cos(t)) + Math.sin(a) * r * 1.15, p[2], 0.9 + 0.1 * k]; });
  const tail = (x0, x1, y0, off) => cloth(5, 18, y0, 0.57, (y) => Math.asin((x0 - (0.57 - y) * 0.05) / 0.2), (y) => Math.asin((x1 + (0.57 - y) * 0.02) / 0.2), (t, y, s) => off + 0.012 * Math.sin(s * Math.PI) + 0.003 * Math.sin(s * 19), false, (t, y, s) => (y < y0 + 0.03 ? (Math.round(s * 5) % 2 ? 0.6 : 1) : 0.92 + 0.08 * Math.sin(s * 25)), 0.016);
  return mergeGeometries([ring, tail(0.012, 0.088, 0.2, 0.05), tail(-0.05, 0.02, 0.29, 0.038)]);
}
export const hood = () => grid(22, 10, (u, v) => { const t = 0.55 + u * (TAU - 1.1), a = v * TAU, b = sm(0.3, -0.9, Math.cos(t)), r = 0.018 + 0.03 * b, p = skinAt(t, 0.575, 0.016 + r * 0.7 + Math.cos(a) * r, false); return [p[0], 0.572 - b * 0.02 + Math.sin(a) * r * 1.3, p[2], 0.86 + 0.14 * Math.sin(a)]; }, false);
export const pocket = () => cloth(8, 6, 0.06, 0.18, (y) => -0.72 + sm(0.1, 0.18, y) * 0.25, (y) => 0.72 - sm(0.1, 0.18, y) * 0.25, 0.012, false, 0.9);
// Strikkemønster rundt bryst og skuldre, i to farger
export function knit(which, her) {
  const P = [], C = [], I = [], n = 26, dia = (t, y, a, h) => { const k = P.length / 3; for (const [dt, dy] of [[0, -h], [a, 0], [0, h], [-a, 0], [0, 0]]) { P.push(...skinAt(t + dt, y + dy, 0.0035, her)); C.push(1, 1, 1); } I.push(k + 4, k, k + 1, k + 4, k + 1, k + 2, k + 4, k + 2, k + 3, k + 4, k + 3, k); };
  const line = (y, h) => { for (let i = 0; i < 40; i++) { const k = P.length / 3, a = (i / 40) * TAU, b = ((i + 1) / 40) * TAU; for (const [t, q] of [[a, y], [b, y], [b, y + h], [a, y + h]]) { P.push(...skinAt(t, q, 0.0035, her)); C.push(1, 1, 1); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } }, st = TAU / n;
  if (which === 0) { line(0.468, 0.007); line(0.352, 0.007); for (let i = 0; i < n; i++) { dia(i * st, 0.414, st * 0.36, 0.034); dia((i + 0.5) * st, 0.484, st * 0.2, 0.007); } for (let j = 0; j < 4; j++) for (let i = 0; i < 20; i++) dia((i + (j % 2) / 2) * TAU / 20, 0.08 + j * 0.062, 0.022, 0.004); } else { for (let i = 0; i < n; i++) { dia((i + 0.5) * st, 0.446, st * 0.2, 0.013); dia((i + 0.5) * st, 0.382, st * 0.2, 0.013); dia(i * st, 0.338, st * 0.26, 0.009); } line(0.32, 0.005); line(0.006, 0.02); }
  return done(P, C, I);
}
// Skjørt og kapper med legg. Samme mål som en kjegle: 0,5 nederst og 0,32 øverst.
export const pleats = (n = 13, d = 0.045) => grid(n * 6, 10, (u, v) => { const t = u * TAU, h = 1 - v, w = Math.cos(t * n) * 0.7 + Math.cos(t * n * 2 + 0.7) * 0.18 + Math.sin(t * 3) * 0.25, r = 0.32 + 0.18 * h ** 0.85 + w * d * h ** 0.8; return [Math.sin(t) * r, v - 0.5, Math.cos(t) * r, 0.9 + w * 0.16 * h ** 0.5]; });
// Stola og forkle henger foran kjolen. Under livet følger de vidden i kappen eller skjørtet.
const drape = (y, top, h, d) => (0.32 + 0.18 * Math.min(1, Math.max(0, (top - y) / h)) ** 0.85) * d;
export const stole = () => mergeGeometries([1, -1].map((s) => grid(5, 26, (u, v) => { const y = 0.592 - v * 1.05, x = s * (0.03 + 0.012 * sm(0.5, 0.2, y) + u * 0.066), z = y > 0.5 ? skinAt(Math.asin(Math.min(1, Math.abs(x) / 0.1)), y, 0, false)[2] : skinAt(Math.asin(Math.abs(x) / 0.2), Math.max(y, -0.04), 0, false)[2]; return [x, y, Math.max(z, y < 0.09 ? drape(y, 0.09, 0.74, 0.56) : 0) + 0.022, u === 0 || u === 1 || (y < -0.4 && y > -0.43) ? 0.72 : 1]; }, false)));
export const apron = () => grid(20, 14, (u, v) => { const y = 0.1 - v * 0.6, a = (u - 0.5) * (1 + v * 0.35), x = a * 0.3, r = drape(y, 0.1, 0.72, 0.64); return [x, y, Math.sqrt(Math.max(0.001, r * r - x * x * 0.8)) + 0.014 + 0.006 * Math.cos(u * 40) * v, (v > 0.84 && v < 0.93 ? 0.8 : 1) * (0.95 + 0.05 * Math.cos(u * 40))]; }, false);
export const ruff = () => grid(150, 5, (u, v) => { const t = u * TAU, r = 0.062 + v * 0.105, w = Math.cos(t * 25); return [Math.sin(t) * r, 0.6 + 0.017 * w * Math.min(1, v * 2) - 0.022 * v * Math.cos(t), Math.cos(t) * r * 0.96, 0.88 + 0.12 * w]; });
// Armer og bein: [høyde, radius], samme ytre mål som en kapsel
const limb = (R, wob = 0, freq = 26) => grid(14, 18, (u, v) => { const t = u * TAU, y = 0.5 - v; let i = 0; while (i < R.length - 2 && y < R[i + 1][0]) i++; const q = Math.min(1, Math.max(0, (R[i][0] - y) / (R[i][0] - R[i + 1][0]))), f = wob * Math.sin(y * freq + Math.sin(t * 2) * 1.5) * sm(0.5, 0.3, Math.abs(y)), r = R[i][1] + (R[i + 1][1] - R[i][1]) * q + f; return [Math.sin(t) * r, y, Math.cos(t) * r, 0.96 + f * 3.4]; });
const dome = (r) => [[0.5, 0], [0.49, r * 0.36], [0.465, r * 0.62], [0.43, r * 0.82], [0.38, r * 0.95]];
export const LIMBS = {
  arm: () => limb([...dome(0.5), [0.28, 0.5], [0.05, 0.465], [-0.2, 0.42], [-0.44, 0.4], [-0.48, 0.34], [-0.5, 0]], 0.012),
  fore: () => limb([...dome(0.48), [0.26, 0.5], [0.05, 0.47], [-0.2, 0.41], [-0.36, 0.37], [-0.41, 0.36], [-0.42, 0.28], [-0.5, 0.26]], 0.012),
  thigh: () => limb([...dome(0.5), [0.2, 0.5], [-0.1, 0.465], [-0.3, 0.43], [-0.45, 0.405], [-0.485, 0.35], [-0.5, 0]], 0.01),
  calf: () => limb([...dome(0.5), [0.26, 0.5], [0.12, 0.5], [-0.1, 0.42], [-0.28, 0.32], [-0.4, 0.29], [-0.5, 0.3]], 0),
  trouser: () => limb([...dome(0.5), [0.3, 0.505], [0, 0.52], [-0.3, 0.55], [-0.4, 0.57], [-0.405, 0.6], [-0.445, 0.6], [-0.45, 0.4], [-0.5, 0.28]], 0.016, 30),
  neck: () => limb([[0.5, 0.42], [0.3, 0.44], [0, 0.45], [-0.25, 0.46], [-0.4, 0.5], [-0.5, 0.52]], 0),
};
// Hånd med fire fingre og tommel, lett bøyd. Nullpunktet er i håndleddet, og s er hvilken side av kroppen den hører til.
export function hand(s) {
  const L = [], seg = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.CapsuleGeometry(r, d.length(), 2, 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); L.push(tint(g, (x, y) => 0.98 + s * x * 2.2 - Math.max(0, -0.1 - y) * 0.6)); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  L.push(grid(14, 10, (u, v) => { const t = u * TAU, y = 0.012 - v * 0.105, k = Math.sin(Math.min(1, v * 1.08 + 0.12) * Math.PI) ** 0.35, w = 0.0225 + 0.0175 * sm(0, 0.65, v), d = 0.0195 - 0.005 * v; return [pw(Math.sin(t), 0.8) * d * k, y, pw(Math.cos(t), 0.8) * w * k + 0.001, 0.98 + s * Math.sin(t) * 0.05]; }));
  [[0.0275, 0.083, 0.063, 0.0088], [0.0092, 0.087, 0.07, 0.0092], [-0.0092, 0.085, 0.065, 0.0087], [-0.0265, 0.079, 0.05, 0.0078]].forEach(([z, y, len, r], i) => { let p = V(0, -y + 0.008, z), a = 0.12 + i * 0.05; for (const [f, da] of [[0.46, 0.3], [0.31, 0.38], [0.23, 0.25]]) { const q = p.clone().add(V(-s * Math.sin(a) * len * f, -Math.cos(a) * len * f, z * 0.05)); seg(p, q, r); p = q; r *= 0.93; a += da + i * 0.05; } });
  const a = V(-s * 0.005, -0.022, 0.02), b = V(-s * 0.014, -0.05, 0.041), c = V(-s * 0.021, -0.078, 0.046); seg(a, b, 0.0125); seg(b, c, 0.0098); return mergeGeometries(L);
}
// Sko: overdel og såle hver for seg, så de kan ha hver sin farge
const last = (z) => [sm(-0.088, -0.05, z) * (0.037 + 0.011 * gs((z - 0.125) / 0.05)) * Math.sqrt(Math.max(0, 1 - sm(0.12, 0.212, z) ** 2)), -0.004 - 0.028 * sm(0.03, 0.12, z) - 0.016 * sm(0.12, 0.2, z)];
export const shoe = () => grid(14, 16, (u, v) => { const t = u * TAU, z = -0.088 + v * 0.3, [w, h] = last(z), c = Math.cos(t), e = Math.max(0.02, Math.min(1, Math.min(v, 1 - v) * 7) ** 0.5); return [pw(Math.sin(t), 0.8) * w, -0.056 + (pw(c, 0.75) * 0.5 + 0.5) * (h + 0.056 + 0.034 * gs((z + 0.02) / 0.05)) * e, z, 0.93 + 0.07 * c - 0.3 * gs((z - 0.075) / 0.004) * sm(0.6, 1, c)]; });
export const sole = () => grid(18, 5, (u, v) => { const t = u * TAU, z = 0.062 + Math.cos(t) * 0.154, w = last(Math.min(0.205, Math.max(-0.076, z)))[0] + 0.004, k = [0, 1, 1, 1, 0.96, 0][Math.round(v * 5)], y = [-0.07, -0.07, -0.062, -0.052, -0.049, -0.049][Math.round(v * 5)]; return [Math.sign(Math.sin(t)) * w * Math.abs(Math.sin(t)) ** 0.3 * k, y, 0.062 + (z - 0.062) * k, 0.97]; });
// Øyenbryn: en myk bue som følger pannen. Nullpunktet er midt i brynet.
export const BROW = [0.056, 0.062];
export const brow = (s) => grid(8, 12, (u, v) => { const x = 0.026 + v * 0.063, y = 0.0595 + 0.0085 * Math.sin(Math.min(1, v * 1.25) * 2.1) - 0.0085 * v * v, k = Math.sin(Math.min(1, v * 0.9 + 0.12) * Math.PI) ** 0.55 * (1 - v * 0.42), t = u * TAU; return [s * (x - BROW[0]), y - BROW[1] + Math.sin(t) * 0.0063 * k, faceZ(x, y) - faceZ(...BROW) + 0.001 + Math.cos(t) * 0.0042 * k, 0.9 + 0.16 * Math.sin(v * 62 + u * 6)]; });
export const visor = () => grid(12, 6, (u, v) => { const t = -1.15 + u * 2.3, r = 0.13 + 0.085 * v * Math.cos(t * 0.95), y = -0.018 * v - 0.028 * Math.sin(t) ** 2; return [Math.sin(t) * (0.142 + 0.012 * v), y, Math.cos(t) * r + 0.012, v > 0.9 ? 0.85 : 1]; }, false);
