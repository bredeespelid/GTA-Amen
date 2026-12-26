// Alt som gror: trær med stamme, greiner og bladklaser, busker, hekker, blomster og gresset rundt føttene.
// Bladene er kort klippet ut av tekstur/natur.jpg (farge øverst, maske under). Normalene er bøyd ut fra krona, så den lyssettes som én myk form.
// Alt tegnes instansiert gjennom Flokk: en tett utgave nær kameraet og en lett lenger unna, og bare det som er i bildet.
import * as THREE from 'three';
import { G, rng, clamp, TAU } from './util.js';
import { U, fx, snowy, quality } from './shade.js';

// ---------- Bildet ----------
const A = 1024, H = 1280, C8 = (x, y, w, h) => [(x + 3) / A, (y + 3) / H, (x + w - 3) / A, (y + h - 3) / H]; // [u0, topp, u1, bunn]
export const RUTE = { lauv: C8(0, 0, 512, 512), gran: C8(512, 0, 512, 512), kvist: C8(0, 512, 256, 512), busk: C8(256, 512, 256, 256), bjork: C8(256, 768, 256, 256), palme: C8(512, 512, 512, 192), gress: C8(512, 704, 256, 192), blomst: C8(768, 704, 128, 128), blomst2: C8(896, 704, 128, 128), bregne: C8(512, 896, 512, 128), bark: [C8(0, 1024, 256, 256), C8(256, 1024, 256, 256), C8(512, 1024, 256, 256), C8(768, 1024, 256, 256)] };
const tex = new THREE.DataTexture(new Uint8Array([90, 110, 70, 255]), 1, 1); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
export const mats = []; let inne = false;
const fyll = (d) => { // egne mipnivåer: masken gjøres litt sterkere for hvert nivå, ellers blir krona tynnere og tynnere på avstand
  const m = [{ data: d, width: A, height: H }]; let w = A, h = H, s = d; for (let l = 1; w > 1 || h > 1; l++) { const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1), o = new Uint8Array(a * b * 4), k = l < 6 ? 1.16 : 1; for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const i = (y * 2 * w + x * 2) * 4, j = i + (w > 1 ? 4 : 0), q = i + (h > 1 ? w * 4 : 0), r = q + (w > 1 ? 4 : 0), p = (y * a + x) * 4; for (let c = 0; c < 3; c++) o[p + c] = (s[i + c] + s[j + c] + s[q + c] + s[r + c]) >> 2; o[p + 3] = Math.min(255, ((s[i + 3] + s[j + 3] + s[q + 3] + s[r + 3]) / 4) * (y * 1024 / b * 1.25 > 512 && y * 1.25 < b && x * 4 < a ? (l < 3 ? 1.9 : 1.15) : k)); } m.push({ data: o, width: a, height: b }); w = a; h = b; s = o; }
  tex.dispose(); tex.image = { data: d, width: A, height: H }; tex.mipmaps = m; tex.generateMipmaps = false; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8; tex.needsUpdate = true; inne = true; for (const q of mats) q.visible = true;
};
// Trærne holdes skjult til bildet er hentet. Feiler det, males bladene som enkle flekker, så byen aldri står naken.
export const klar = new Promise((ok) => { const i = new Image(); const les = (tegn, h) => { const c = document.createElement('canvas'); c.width = A; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); tegn(g); return g.getImageData(0, 0, A, h).data; };
  i.onload = () => { const s = les((g) => g.drawImage(i, 0, 0), 2304), d = new Uint8Array(A * H * 4); d.set(s.subarray(0, d.length)); for (let p = 0; p < A * 1024; p++) d[p * 4 + 3] = s[(p + A * H) * 4]; fyll(d); ok(); };
  i.onerror = () => { const r = rng(5), s = les((g) => { for (const [k, c] of [['lauv', '#4f7f38'], ['gran', '#5a7a48'], ['busk', '#45702f'], ['bjork', '#7f9a48'], ['kvist', '#5a4a44'], ['palme', '#5c8038'], ['gress', '#5f8f45'], ['blomst', '#f4f0e8'], ['blomst2', '#f4f0e8'], ['bregne', '#3c6a30']]) { const [a, b, e, f] = RUTE[k]; g.fillStyle = c; for (let n = 0; n < 240; n++) { const x = a + (e - a) * (0.1 + r() * 0.8), y = b + (f - b) * (0.1 + r() * 0.8); g.beginPath(); g.ellipse(x * A, y * H, 6 + r() * 12, 3 + r() * 5, r() * 6, 0, 7); g.fill(); } } ['#4a3a30', '#5a4a38', '#d8d4cc', '#8a7a60'].forEach((c, n) => { g.fillStyle = c; g.fillRect(n * 256, 1024, 256, 256); }); }, H); fyll(new Uint8Array(s)); ok(); };
  i.src = 'tekstur/natur.jpg'; });
export function bladmat(o = {}, snow = 0.9) { const m = fx(snowy(new THREE.MeshLambertMaterial({ vertexColors: true, map: tex, alphaTest: 0.42, side: THREE.DoubleSide }), snow), { lauv: 1, sway: 0.0022, ...o }); m.alphaToCoverage = true; m.visible = inne; mats.push(m); return m; }

// ---------- Bygging ----------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OPP = V(0, 1, 0), col = new THREE.Color();
class Plante {
  constructor(seed) { this.p = []; this.n = []; this.u = []; this.c = []; this.b = []; this.i = []; this.r = rng(seed); }
  v(p, n, u, v, c, k, b = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c.r * k, c.g * k, c.b * k); this.b.push(b); return this.p.length / 3 - 1; }
  // Et rør langs punktene med bark fra bildet. Barken speiles annenhver runde, så den kan gjentas uten skjøt.
  stamme(P, R, ant, bark, c = 0xffffff, rund = 1, ao = [0.6, 1]) {
    const [u0, v0, u1, v1] = RUTE.bark[bark]; let forrige = null, lengde = 0; const f = new THREE.Color(c); P.forEach((p, j) => { const d = (P[j + 1] || p).clone().sub(P[j - 1] || p).normalize(), s = V(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), t = V().crossVectors(d, s); if (j) lengde += p.distanceTo(P[j - 1]) * rund; const m = lengde % 2, vv = v0 + (v1 - v0) * (m > 1 ? 2 - m : m), rad = [];
      for (let k = 0; k <= ant; k++) { const a = (k / ant) * TAU, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)), q = (k / ant) * 2; rad.push(this.v(p.clone().addScaledVector(n, R[j]), n, u0 + (u1 - u0) * (q > 1 ? 2 - q : q), vv, f, ao[0] + (ao[1] - ao[0]) * Math.min(1, j / (P.length - 1) * 2))); }
      if (forrige) for (let k = 0; k < ant; k++) this.i.push(forrige[k], forrige[k + 1], rad[k + 1], forrige[k], rad[k + 1], rad[k]); forrige = rad; }); return this;
  }
  // Et kort med festet i o. d: retningen ut langs kortet, s: retningen på tvers. brett: hvor mye sidene henger, heng: hvor mye tuppen synker. nf(punkt, t) gir normalen.
  kort(o, d, s, L, B, rute, { seg = 1, brett = 0, heng = 0, c = 0xffffff, k0 = 0.5, k1 = 1, nf, ligg = false, vaier = 1, sno = 0 } = {}) {
    const [u0, v0, u1, v1] = rute, f = new THREE.Color(c), ned = V().crossVectors(d, s).normalize(); if (ned.y > 0) ned.negate(); const K = brett ? [-1, 0, 1] : [-1, 1], rader = []; const side = s.clone();
    for (let j = 0; j <= seg; j++) { const t = j / seg, m = o.clone().addScaledVector(d, L * t); m.y -= heng * L * t * t; if (sno) side.copy(s).applyAxisAngle(d, sno * t); rader.push(K.map((e) => { const p = m.clone().addScaledVector(side, e * B * 0.5).addScaledVector(ned, Math.abs(e) * brett * B * 0.5), n = nf ? nf(p, t, e) : ned.clone().negate(), q = e * 0.5 + 0.5; return ligg ? this.v(p, n, u0 + (u1 - u0) * t, v0 + (v1 - v0) * q, f, k0 + (k1 - k0) * t, t * vaier) : this.v(p, n, u0 + (u1 - u0) * q, v1 + (v0 - v1) * t, f, k0 + (k1 - k0) * t, t * vaier); })); }
    for (let j = 0; j < seg; j++) for (let e = 0; e < K.length - 1; e++) this.i.push(rader[j][e], rader[j][e + 1], rader[j + 1][e + 1], rader[j][e], rader[j + 1][e + 1], rader[j + 1][e]); return this;
  }
  build() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aB', F(this.b, 1)); g.setIndex(this.i); return g; }
}

// Grana er like høy (6,6) og bred (1,9) som før, så pynt og lys på julegrana treffer. tett: antall kranser, seg: ledd per grein.
export function gran(seed, tett = 14, seg = 2, ant = 1, topp = 6.35) {
  const t = new Plante(seed), r = t.r, sk = V((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12); t.stamme([V(0, -0.2, 0), V(0, 0.25, 0), V(sk.x * 0.4, 1.6, sk.z * 0.4), V(sk.x, 6.3, sk.z)], [0.27, 0.19, 0.14, 0.015], seg > 1 ? 7 : 4, 0, 0xd8ccc0, 1.1);
  for (let l = 0; l < tett; l++) { const q = l / (tett - 1), y = 0.95 + (1 - (1 - q) ** 1.12) * (topp - 0.95), rad = 1.86 * (1 - (y - 0.95) / (topp - 0.6)) ** 0.88 + 0.1, n = Math.max(3, Math.round((8.2 - 4 * q) * ant)), v0 = r() * TAU;
    for (let k = 0; k < n; k++) { const a = v0 + (k / n) * TAU + (r() - 0.5) * 0.35, L = rad * (0.86 + r() * 0.26), stig = -0.16 + q * 0.75 + (r() - 0.5) * 0.14, d = V(Math.sin(a) * Math.cos(stig), Math.sin(stig), Math.cos(a) * Math.cos(stig)), s = V(Math.cos(a), 0, -Math.sin(a)).applyAxisAngle(d, (r() - 0.5) * 0.5), ut = V(Math.sin(a), 0, Math.cos(a)), lys = 0.85 + r() * 0.3;
      t.kort(V(sk.x * q, y + (r() - 0.5) * 0.12, sk.z * q), d, s, L, Math.max(0.42, L * (0.92 + r() * 0.2)) / Math.max(0.75, ant * 0.85), RUTE.gran, { seg, brett: 0.42, heng: 0.2 * (1 - q), c: [0x7fae80, 0x86b07a, 0x78a884][(r() * 3) | 0], k0: 0.2 * lys, k1: lys, nf: (p, u, e) => ut.clone().multiplyScalar(0.6 + 0.3 * u).addScaledVector(OPP, 0.62 - 0.2 * Math.abs(e)).addScaledVector(s, e * 0.4).normalize() }); } }
  for (let k = 0; k < 2; k++) { const s = V(k ? 1 : 0, 0, k ? 0 : 1); t.kort(V(sk.x, 5.95, sk.z), OPP, s, 0.72, 0.42, RUTE.gran, { c: 0x86b07a, k0: 0.8, k1: 1.1, nf: () => V(0.2, 1, 0.2).normalize() }); } return t.build();
}
const hopper = (t, KL, n, st, rute, o) => { // bladklaser på overflaten av en krone satt sammen av kuler
  const r = t.r, mid = V(); let W = 0; for (const [x, y, z, R] of KL) { mid.addScaledVector(V(x, y, z), R); W += R; } mid.multiplyScalar(1 / W); let y0 = 1e9, y1 = -1e9; for (const k of KL) { y0 = Math.min(y0, k[1] - k[3]); y1 = Math.max(y1, k[1] + k[3]); }
  for (let i = 0, prov = 0; i < n && prov < n * 9; prov++) { const k = KL[(r() * KL.length) | 0], a = r() * TAU, c = r() * 2 - 1, w = Math.sqrt(1 - c * c), d = V(Math.sin(a) * w, c, Math.cos(a) * w), p = V(k[0], k[1], k[2]).addScaledVector(d, k[3] * (0.72 + r() * 0.28)); if (KL.some((q) => q !== k && Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2]) < q[3] * 0.72)) continue; i++;
    const ut = p.clone().sub(mid).normalize(), opp = d.clone().multiplyScalar(0.9).addScaledVector(OPP, o.opp ?? 0.45).add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.2)).normalize(), s = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(opp).normalize(), L = st * (0.8 + r() * 0.45), h = (p.y - y0) / (y1 - y0), lys = (0.7 + 0.62 * h) * (0.84 + r() * 0.32);
    t.kort(p.clone().addScaledVector(opp, -L * 0.45), opp, s, L, L * (o.b ?? 1), rute, { brett: o.brett ?? 0.35, c: o.c[(r() * o.c.length) | 0], k0: lys * 0.7, k1: lys * 1.15, nf: (q) => q.clone().sub(mid).normalize().multiplyScalar(0.75).addScaledVector(ut, 0.4).add(V(0, 0.25, 0)).normalize() }); } };
const KRONER = [[[0, 3.85, 0, 1.3], [0.85, 3.2, 0.3, 0.95], [-0.75, 3.4, -0.4, 1], [0.1, 4.7, 0.1, 0.95], [-0.25, 3.3, 0.85, 0.8], [0.35, 3.45, -0.95, 0.78]], [[0.1, 3.7, 0.1, 1.35], [-0.9, 3.35, 0.35, 0.9], [0.7, 3.7, -0.5, 1], [-0.2, 4.6, -0.2, 1], [0.45, 3.2, 0.85, 0.75]]];
export function lauvtre(seed, nr, naer = true) {
  const t = new Plante(seed), r = t.r, K = KRONER[nr % 2], N = naer ? 8 : 4; t.stamme([V(0, -0.2, 0), V(0, 0.12, 0), V(0.03, 0.6, 0.01), V(-0.03, 1.6, 0.03), V(0.02, 2.7, 0), V(0, 3.8, 0)], [0.36, 0.25, 0.175, 0.14, 0.11, 0.05], N, 1, 0xe8dcd0, 1);
  for (const [i, k] of K.entries()) { if (!naer && i > 3) break; const y = 1.75 + i * 0.16, e = V(k[0], k[1] + k[3] * 0.3, k[2]); if (Math.hypot(e.x, e.z) < 0.2) continue; const m = V(e.x * 0.5, y + (e.y - y) * 0.36, e.z * 0.5); t.stamme([V(0, y, 0), m, e], [0.085, 0.06, 0.02], naer ? 5 : 3, 1, 0xd0c4b8, 1, [0.6, 0.5]); if (naer) for (const q of [-0.5, 0.5]) { const f = V(e.x * 0.9 - e.z * q, e.y + 0.1 + r() * 0.3, e.z * 0.9 + e.x * q); t.stamme([m, f], [0.04, 0.012], 4, 1, 0xc0b4a8, 1, [0.5, 0.5]); } }
  hopper(t, K, naer ? 84 : 30, naer ? 1.12 : 1.85, RUTE.lauv, { c: [0xffeedc, 0xf6e6d0, 0xfff4d8, 0xf0e0cc], brett: naer ? 0.35 : 0 }); return t.build();
}
const BG = (r) => Array.from({ length: 12 }, (_, k) => { const a = k * 2.4 + (r() - 0.5) * 0.5, y = 1.75 + k * 0.265, l = (1.55 - k * 0.1) * (0.9 + r() * 0.2); return { a, y, l, e: V(Math.cos(a) * l * 0.78, y + l * 0.95, Math.sin(a) * l * 0.78) }; });
export function bjork(seed, naer = true) { // naken: hvit stamme, greiner og et slør av tynne kvister
  const t = new Plante(seed), r = t.r, sv = r() * 0.16; t.stamme([V(0, -0.2, 0), V(0, 0.1, 0), V(0.05 + sv, 1.2, 0), V(0.05, 2.5, sv), V(-0.04, 3.9, 0.05), V(0, 5.15, 0.08)], [0.24, 0.17, 0.13, 0.1, 0.055, 0.012], naer ? 8 : 4, 2, 0xffffff, 0.9, [0.62, 1]);
  for (const { a, y, l, e } of BG(r)) { const o = V(0.04, y, 0), m = V(Math.cos(a) * l * 0.42, y + l * 0.62, Math.sin(a) * l * 0.42); if (naer) t.stamme([o, m, e], [0.045, 0.028, 0.01], 4, 2, 0xa8948a, 1.5, [0.8, 0.62]); const s = V(-Math.sin(a), 0, Math.cos(a)), nf = () => V(Math.cos(a) * 0.7, 0.6, Math.sin(a) * 0.7).normalize(), o2 = { c: 0xcfc0ba, k0: 0.9, k1: 1.15, nf, brett: 0.3, vaier: 1.6 }, d = V(Math.cos(a) * 0.75, 0.55, Math.sin(a) * 0.75).normalize();
    if (naer) { t.kort(m.clone().lerp(o, 0.35), d.clone().applyAxisAngle(OPP, 0.5), s, l * 0.95 + 0.25, 0.62, RUTE.kvist, { ...o2, seg: 2, heng: 0.32 }); t.kort(m, d.clone().applyAxisAngle(OPP, -0.45), s.clone().applyAxisAngle(d, 0.9), l * 0.9 + 0.25, 0.6, RUTE.kvist, { ...o2, seg: 2, heng: 0.36 }); t.kort(e.clone().lerp(m, 0.3), d.clone().add(V(0, 0.5, 0)).normalize(), s.clone().applyAxisAngle(d, 1.7), 0.85, 0.5, RUTE.kvist, { ...o2, heng: 0.2 }); } else t.kort(o, d, s, l * 1.5, l * 0.95, RUTE.kvist, { ...o2, brett: 0, k0: 0.75, k1: 1 }); }
  for (let k = 0; k < (naer ? 3 : 1); k++) t.kort(V(0, 4.3, 0.05), V((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize(), V(Math.cos(k * 1.05), 0, Math.sin(k * 1.05)), 1.25, 0.62, RUTE.kvist, { c: 0xcfc0ba, k0: 0.9, k1: 1.1, nf: () => V(0.3, 0.9, 0.2).normalize() }); return t.build();
}
export function bjorkeblad(seed, naer = true) { // lauvet om sommeren, på de samme greinene
  const t = new Plante(seed), r = t.r, K = []; r(); r(); r(); for (const { e, y, l } of BG(r)) K.push([e.x * 0.95, e.y * 0.94 + y * 0.06, e.z * 0.95, 0.42 + l * 0.24]); K.push([0, 4.7, 0.05, 0.55], [0, 3.6, 0, 0.7]); hopper(t, K, naer ? 110 : 30, naer ? 0.98 : 1.75, RUTE.bjork, { c: [0xfff0d8, 0xf0e4c0, 0xfff4d0], opp: -0.35, brett: naer ? 0.4 : 0 }); return t.build();
}
export function palmetre(seed, naer = true) {
  const t = new Plante(seed), r = t.r, P = [], R = [], n = naer ? 12 : 4; for (let k = 0; k <= n; k++) { const q = k / n; P.push(V(Math.sin(q * 1.5) * 0.35, -0.2 + q * 6.15, 0)); R.push(k === 0 ? 0.3 : (0.2 - q * 0.075) * (naer && k % 2 ? 1.07 : 0.97)); } t.stamme(P, R, naer ? 9 : 5, 3, 0xe8d8c0, 0.8, [0.75, 0.95]); const o = V(0.35, 5.95, 0), N = naer ? 19 : 9;
  for (let k = 0; k < N; k++) { const a = k * 2.4 + r() * 0.3, q = k / N, st = 1.0 - q * 1.35, L = 2.95 * (0.9 + r() * 0.2), d = V(Math.sin(a) * Math.cos(st), Math.sin(st), Math.cos(a) * Math.cos(st)), s = V(Math.cos(a), 0, -Math.sin(a)); t.kort(o.clone().addScaledVector(d, 0.05), d, s, L, naer ? 1.25 : 1.6, RUTE.palme, { seg: naer ? 6 : 3, brett: naer ? 0.4 : 0.2, heng: 0.42 + 0.22 * (1 - q), ligg: true, sno: (r() - 0.5) * 0.7, c: q > 0.85 ? 0xd8c890 : 0xe8f4c8, k0: 0.55, k1: 1.05, vaier: 1.8, nf: (p, u, e) => V(Math.sin(a) * 0.45, 0.8, Math.cos(a) * 0.45).addScaledVector(s, e * 0.45).normalize() }); }
  if (naer) for (let k = 0; k < 5; k++) { const a = k * 1.3; t.stamme([V(0.35 + Math.sin(a) * 0.17, 5.72, Math.cos(a) * 0.17), V(0.35 + Math.sin(a) * 0.19, 5.62, Math.cos(a) * 0.19), V(0.35 + Math.sin(a) * 0.19, 5.5, Math.cos(a) * 0.19), V(0.35 + Math.sin(a) * 0.17, 5.4, Math.cos(a) * 0.17)], [0.02, 0.11, 0.1, 0.02], 7, 1, 0x9a7a50, 1, [0.8, 0.8]); } return t.build();
}
export function buskplante(seed, naer = true) { const t = new Plante(seed); hopper(t, [[0, 0.42, 0, 0.44], [0.3, 0.34, 0.12, 0.34], [-0.26, 0.36, -0.14, 0.36], [0.02, 0.32, -0.3, 0.3], [-0.06, 0.3, 0.32, 0.3]], naer ? 46 : 14, naer ? 0.42 : 0.75, RUTE.busk, { c: [0xe4d4c4, 0xd4c8b4, 0xf0dcc8], brett: naer ? 0.3 : 0 }); return t.build(); }
// Hekk i kubb på én meter, like bred og høy som før (0,8 × 1,1).
export function hekk(seed, naer = true) {
  const t = new Plante(seed), r = t.r, f = new THREE.Color(0x4a6a38), [u0, v0, u1, v1] = RUTE.bark[1]; const kjerne = [[V(0.3, 0, 0.5), V(0.3, 0, -0.5), V(0.3, 0.92, -0.5), V(0.3, 0.92, 0.5), V(1, 0, 0)], [V(-0.3, 0, -0.5), V(-0.3, 0, 0.5), V(-0.3, 0.92, 0.5), V(-0.3, 0.92, -0.5), V(-1, 0, 0)], [V(-0.3, 0.92, 0.5), V(0.3, 0.92, 0.5), V(0.3, 0.92, -0.5), V(-0.3, 0.92, -0.5), V(0, 1, 0)], ...[-1, 1].map((e) => [V(-0.3 * e, 0, 0.5 * e), V(0.3 * e, 0, 0.5 * e), V(0.3 * e, 0.92, 0.5 * e), V(-0.3 * e, 0.92, 0.5 * e), V(0, 0, e)])]; for (const [a, b, c, d, n] of kjerne) { const k = [a, b, c, d].map((p) => t.v(p, n, (u0 + u1) / 2, (v0 + v1) / 2, f, 0.7)); t.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  const n = naer ? 42 : 10, L = naer ? 0.44 : 0.72; for (let i = 0; i < n; i++) { const q = (i + r()) / n * 2.7, z = r() - 0.5, [x, y, ut] = q < 1 ? [0.33, 0.16 + q * 0.78, V(1, 0.25, 0)] : q < 1.7 ? [(1.35 - q) * 0.95, 0.96, V((1.35 - q) * 1.2, 1, 0)] : [-0.33, 0.16 + (q - 1.7) * 0.78, V(-1, 0.25, 0)]; ut.normalize(); const opp = V(ut.x * 0.6, 0.8 + r() * 0.4, (r() - 0.5) * 1.3).normalize(), s = V(-ut.y, 0.1, r() - 0.5).cross(opp).normalize(), k = (0.5 + y * 0.55) * (0.85 + r() * 0.3); t.kort(V(x, y, z).addScaledVector(opp, -L * 0.55), opp, V().crossVectors(ut, opp).normalize().lerp(s, 0.25).normalize(), L, L * 1.1, RUTE.busk, { c: [0xc4c0a8, 0xb4b498, 0xd4ccb4][(r() * 3) | 0], k0: k * 0.6, k1: k, nf: () => ut.clone().add(V(0, 0.2, (r() - 0.5) * 0.4)).normalize(), vaier: 0.5 }); } return t.build();
}
export function gresstue(seed, n = 3, h = 0.15) { const t = new Plante(seed), r = t.r; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI + r() * 0.5; t.kort(V((r() - 0.5) * 0.25, -0.02, (r() - 0.5) * 0.25), V((r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4).normalize(), V(Math.cos(a), 0, Math.sin(a)), h * (0.8 + r() * 0.5), 0.34, RUTE.gress, { c: 0xf4e8d0, k0: 0.85, k1: 1.06, nf: () => V(0, 1, 0) }); } return t.build(); }
export function blomsterbed(seed) { // en kvadratmeter bed: grønne blader og blomster i flere farger
  const t = new Plante(seed), r = t.r, F = [0xff5a6e, 0xffd24a, 0xffffff, 0xd86ae0, 0xff8a3a]; for (let k = 0; k < 13; k++) { const a = r() * TAU, d = V(Math.sin(a), 0.7 + r(), Math.cos(a)).normalize(); t.kort(V((r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8), d, V(Math.cos(a), 0, -Math.sin(a)), 0.24 + r() * 0.12, 0.26, k % 3 ? RUTE.busk : RUTE.gress, { c: 0xc8e0b8, k0: 0.4, k1: 0.95, nf: () => V(0, 1, 0) }); }
  for (let k = 0; k < 24; k++) { const p = V((r() - 0.5) * 0.96, 0.24 + r() * 0.16, (r() - 0.5) * 0.96), a = r() * TAU, d = V(Math.sin(a), 0.5, Math.cos(a)).normalize(), w = 0.16 + r() * 0.07; t.kort(p.clone().addScaledVector(d, -w / 2), d, V(Math.cos(a), 0, -Math.sin(a)), w, w, r() < 0.5 ? RUTE.blomst : RUTE.blomst2, { c: F[(r() * 5) | 0], k0: 1, k1: 1, nf: () => V(Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3).normalize(), vaier: 0.5 }); } return t.build();
}

export function epler() { // tolv røde og ett av gull, med stilk
  const g = new THREE.SphereGeometry(0.1, 9, 7), t = new Plante(3), c = new THREE.Color(); for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 1.25 + (k % 3) * 0.12, o = V(Math.cos(a) * r, 2.66 + (k % 7) * 0.33, Math.sin(a) * r), P = g.attributes.position, Nn = g.attributes.normal, b = t.p.length / 3; c.set(k === 5 ? 0xffc42a : k % 2 ? 0xc41826 : 0xd8322a); for (let i = 0; i < P.count; i++) { const n = V().fromBufferAttribute(Nn, i), p = V().fromBufferAttribute(P, i), top = Math.max(0, n.y); p.y -= top ** 6 * 0.035; t.v(p.add(o), n, 0, 0, c, 0.72 + 0.35 * top); } for (const i of g.index.array) t.i.push(b + i); t.stamme([o.clone().add(V(0, 0.06, 0)), o.clone().add(V(0.02, 0.16, 0))], [0.012, 0.008], 4, 1, 0x6a4a30); } return t.build();
}

// ---------- Flokk: mange like ting, tett utgave nær og lett lenger unna ----------
// naer og fjern er geometrier (fjern kan mangle). k: hvor langt den tette rekker, ganget med U.lod. maks: lenger unna enn dette tegnes ingenting.
const flokker = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), PM = new THREE.Matrix4(), FR = new THREE.Frustum(), KULE = new THREE.Sphere(), C1 = new THREE.Color();
export const lodmat = (lag, k) => [lag(k), lag(-k)]; // to materialer som blender over i hverandre
export class Flokk {
  constructor(list, naer, fjern, [m1, m2], { k = 1, maks = 1e9, r = 3, h = 2, skygge = true, vis = null, fjernskygge = false } = {}) {
    Object.assign(this, { list, n: list.length, k, maks, r, h, vis, m: new Float32Array(list.length * 16), x: new Float32Array(list.length), z: new Float32Array(list.length), y: new Float32Array(list.length), dirty: true, userData: {} }); const farge = list.some((o) => o.c !== undefined); this.c = farge ? new Float32Array(this.n * 3) : null;
    list.forEach((o, i) => { this.setMatrixAt(i, M.compose(P.set(o.x, o.y ?? 0.15, o.z), Q.setFromAxisAngle(OPP, o.r || 0), S.set(o.s || 1, (o.s || 1) * (o.sy || 1), o.s || 1))); if (farge) C1.set(o.c ?? 0xffffff).toArray(this.c, i * 3); });
    const lag = (g, m, sk) => { if (!g) return null; const q = new THREE.InstancedMesh(g, m, this.n); q.count = 0; q.frustumCulled = false; q.castShadow = sk; q.receiveShadow = true; q.userData.mirror = 2; if (farge) q.setColorAt(0, C1); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.scene.add(q); return q; };
    this.a = lag(naer, m1, skygge); this.b = lag(fjern, m2, fjernskygge); this.fjernskygge = skygge; flokker.push(this);
    const self = this; this.instanceMatrix = { set needsUpdate(v) { self.dirty = true; } }; // samme grep som InstancedMesh, for ting som kan veltes
  }
  setMatrixAt(i, m) { m.toArray(this.m, i * 16); this.x[i] = m.elements[12]; this.y[i] = m.elements[13]; this.z[i] = m.elements[14]; this.dirty = true; }
  oppdater(cx, cz, lod, hoy) {
    const inn = this.vis && !this.vis(), D = lod * this.k, d1 = this.b ? D + 0.5 : this.maks, d0 = D * 0.92 - 0.5, sk = this.fjernskygge && hoy; let a = 0, b = 0; const A1 = this.a.instanceMatrix.array, B1 = this.b?.instanceMatrix.array; if (this.b) this.b.castShadow = sk;
    if (!inn) for (let i = 0; i < this.n; i++) { const dx = this.x[i] - cx, dz = this.z[i] - cz, d = Math.sqrt(dx * dx + dz * dz); if (d > this.maks) continue; KULE.center.set(this.x[i], this.y[i] + this.h, this.z[i]); KULE.radius = this.r + (d < 90 ? 14 : 2); if (!FR.intersectsSphere(KULE)) continue; const o = i * 16;
      if (d < d1) { for (let q = 0; q < 16; q++) A1[a * 16 + q] = this.m[o + q]; if (this.c) this.a.instanceColor.array.set(this.c.subarray(i * 3, i * 3 + 3), a * 3); a++; } if (B1 && d > d0) { for (let q = 0; q < 16; q++) B1[b * 16 + q] = this.m[o + q]; if (this.c) this.b.instanceColor.array.set(this.c.subarray(i * 3, i * 3 + 3), b * 3); b++; } }
    for (const [m, n] of [[this.a, a], [this.b, b]]) if (m) { m.count = n; m.visible = n > 0; if (n) for (const [t, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (t) { t.clearUpdateRanges(); t.addUpdateRange(0, n * w); t.needsUpdate = true; } } this.dirty = false;
  }
}

// ---------- Gresset rundt føttene ----------
let gress, plen = () => false; const GR = 13, GS = 0.4;
function gresset(x, z) { // fast rutenett: samme tue står alltid på samme sted
  const m = gress; let n = 0; const s = U.snow.value; if (s < 0.75) for (let a = Math.floor((x - GR) / GS); a <= (x + GR) / GS; a++) for (let b = Math.floor((z - GR) / GS); b <= (z + GR) / GS; b++) { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453, f = h - Math.floor(h), px = (a + f) * GS, pz = (b + ((f * 7.7) % 1)) * GS, d = Math.hypot(px - x, pz - z); if (d > GR || n >= m.instanceMatrix.count) continue; const y = plen(px, pz); if (y === null) continue; const k = Math.min(1, (GR - d) / 5) * (0.7 + f * 0.6) * (1 - s); m.setMatrixAt(n++, M.compose(P.set(px, y, pz), Q.setFromAxisAngle(OPP, f * 40), S.setScalar(k))); }
  m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true;
}

// ---------- Planting ----------
// Listene kommer fra byplanen i world.js. Her velges utgave, og ingenting flyttes.
export function plant(L) {
  const par = (o, s) => lodmat((k) => bladmat({ lod: k, ...o }, s), 1), del = (l, n) => Array.from({ length: n }, (_, k) => l.filter((_, i) => i % n === k)), barskog = par({}, 0.95), krone = par({}, 0.9), bark = par({}, 0.7), palme = par({ sway: 0.0045 }, 0.8), lav = par({ sway: 0 }, 0.95);
  const jul = L.spruce.filter((s) => s.s > 3), g = L.spruce.filter((s) => s.s <= 3); del(g, 2).forEach((l, i) => l.length && new Flokk(l, gran(11 + i, 14 + i, 2), gran(21 + i, 8, 1, 0.8), barskog, { r: 4, h: 4 }));
  new Flokk(jul, gran(5, 25, 3, 1.75), gran(6, 15, 1, 1.2), lodmat((k) => bladmat({ lod: k, sway: 0.0004 }, 0.95), 2.2), { k: 2.2, r: 12, h: 10 });
  del(L.birch, 2).forEach((l, i) => { new Flokk(l, bjork(31 + i), bjork(31 + i, false), bark, { r: 4, h: 3 }); new Flokk(l, bjorkeblad(31 + i), bjorkeblad(31 + i, false), krone, { r: 4, h: 3, vis: () => U.snow.value < 0.5 }); });
  del(L.eden, 2).forEach((l, i) => new Flokk(l, lauvtre(41 + i, i), lauvtre(51 + i, i, false), krone, { r: 4, h: 4 })); new Flokk(L.palms, palmetre(61), palmetre(62, false), palme, { r: 4, h: 4 });
  const hk = []; for (const h of L.hedges) for (let k = 0; k < 14; k++) hk.push({ x: h.x, z: h.z - 6.5 + k, r: k % 2 ? Math.PI : 0, sy: 1.05 }); for (const h of L.hedges) for (const e of [-1, 1]) L.busker.push({ x: h.x, z: h.z + e * 6.85, s: 0.92, sy: 1.38, r: e }); if (hk.length) new Flokk(hk, hekk(71), hekk(72, false), lav, { k: 0.8, r: 1.2, h: 0.6 });
  if (L.busker.length) new Flokk(L.busker, buskplante(81), buskplante(82, false), lav, { k: 0.8, r: 1, h: 0.4 }); if (L.bed.length) new Flokk(L.bed, blomsterbed(91), null, [bladmat({ sway: 0 }), null], { k: 1, maks: 70, r: 1, h: 0.2, skygge: false, vis: () => U.snow.value < 0.6 });
  plen = L.plen; gress = new THREE.InstancedMesh(gresstue(95, 2), bladmat({ sway: 0 }, 0), 3000); gress.count = 0; gress.frustumCulled = false; gress.receiveShadow = true; G.scene.add(gress);
}
const sist = { x: 1e9, z: 0, y: 0, dx: 0, dy: 0, dz: 0, lod: 0, s: 0 }, DIR = new THREE.Vector3(), gs = { x: 1e9, z: 0, s: 0 };
export function oppdaterNatur() {
  if (!flokker.length) return; const c = G.camera, p = c.position, Qk = quality(); c.updateMatrixWorld(); c.getWorldDirection(DIR); const lod = (U.lod.value = Qk.lod), flytt = Math.abs(p.x - sist.x) + Math.abs(p.z - sist.z) + Math.abs(p.y - sist.y) > 0.4 || DIR.x * sist.dx + DIR.y * sist.dy + DIR.z * sist.dz < 0.9998 || lod !== sist.lod || c.aspect !== sist.a || Math.abs(U.snow.value - sist.s) > 0.1;
  if (flytt) { Object.assign(sist, { x: p.x, y: p.y, z: p.z, dx: DIR.x, dy: DIR.y, dz: DIR.z, lod, a: c.aspect, s: U.snow.value }); }
  if (flytt || flokker.some((f) => f.dirty)) { FR.setFromProjectionMatrix(PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); for (const f of flokker) if (flytt || f.dirty) f.oppdater(p.x, p.z, lod, p.y > 18); }
  if (Qk.lv && Math.hypot(p.x + DIR.x * 7 - gs.x, p.z + DIR.z * 7 - gs.z) + Math.abs(U.snow.value - gs.s) * 9 > 1.2) { gs.x = p.x + DIR.x * 7; gs.z = p.z + DIR.z * 7; gs.s = U.snow.value; gresset(gs.x, gs.z); } else if (!Qk.lv) gress.visible = false;
}
