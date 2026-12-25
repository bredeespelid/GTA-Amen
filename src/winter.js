// Pynten i byen: lysgirlandere over gatene, trikkeskinner og kjøreledning, julemarked på Torget og flagg.
// Alt legges i de samme store geometriene som resten av byen, så det koster nesten ingen tegnekall.
// Torget er arena for flere oppdrag. Disse plassene skal stå fri: krybba (−54, 36), køen ved krybba (−44, 29–44), skyteplassen (−44, 61),
// vaffelboden og køen dens (−26 til −18, 34–37), og gangen fra Torget til kirken. Biblioteket har kvartalet vest for kirken for seg selv.
import { TAU } from './util.js';

// Trikkens løype: en ring rundt de fire sentrumskvartalene, i innerste kjørefelt, med klokka sett ovenfra.
const E = 68.6, RAD = 7; export const TRAM = [];
{ const c = E - RAD, st = [[-c, -E, 1, 0], [E, -c, 0, 1], [c, E, -1, 0], [-E, c, 0, -1]]; // start på hver side og retningen
  for (const [x, z, dx, dz] of st) { for (let k = 0; k < c * 2; k += 1) TRAM.push([x + dx * k, z + dz * k]); const ex = x + dx * c * 2, ez = z + dz * c * 2, cx = ex - dz * RAD, cz = ez + dx * RAD; for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI / 2; TRAM.push([cx + dz * RAD * Math.cos(a) + dx * RAD * Math.sin(a), cz - dx * RAD * Math.cos(a) + dz * RAD * Math.sin(a)]); } } }
let s = 0; TRAM.forEach((p, i) => { const q = TRAM[(i + 1) % TRAM.length]; p.s = s; p.d = Math.hypot(q[0] - p[0], q[1] - p[1]); s += p.d; }); export const TRAM_LEN = s;
export const tramAt = (d) => { d = ((d % TRAM_LEN) + TRAM_LEN) % TRAM_LEN; let a = 0, b = TRAM.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (TRAM[m].s <= d) a = m; else b = m - 1; } const p = TRAM[a], q = TRAM[(a + 1) % TRAM.length], t = (d - p.s) / p.d; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
export const STOPS = [[-36, -E, 'Allmennkirken'], [E, -30, 'Edens hage'], [36, E, 'Mammon Tower'], [-40, E, 'Torget']].map(([x, z, name]) => { let b = 0, m = 1e9; for (const p of TRAM) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < m) { m = d; b = p.s; } } return { x, z, name, s: b }; });
export const FLAGS = [[-52, -16.5, 7], [-20, -16.5, 7], [-139.6, 291.5, 6], [-148.4, 291.5, 6], [-58.5, 57.5, 7.5], [-13.5, 57.5, 7.5], [-8, -478, 8]], CAROUSEL = { x: -27.5, z: 45.2, r: 2.5 };
const BULB = [0xffc860, 0xffc860, 0xffe0a0, 0xffb050];

export function dressCity(k) {
  const { solid, neon, snowG, paint, glow, halo, wreath, R, addBoxCollider } = k;
  // En ledning med lys fra a til b som henger litt
  const wire = (a, b, sag, n, col = 0x22262c, th = 0.035) => { let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t], dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * th, nz = (dx / l) * th; solid.quad([p[0], p[1] - th, p[2]], [q[0], q[1] - th, q[2]], [q[0], q[1] + th, q[2]], [p[0], p[1] + th, p[2]], col); solid.quad([q[0], q[1] - th, q[2]], [p[0], p[1] - th, p[2]], [p[0], p[1] + th, p[2]], [q[0], q[1] + th, q[2]], col); solid.quad([p[0] - nx, p[1], p[2] - nz], [p[0] + nx, p[1], p[2] + nz], [q[0] + nx, q[1], q[2] + nz], [q[0] - nx, q[1], q[2] - nz], col); p = q; } };
  const lights = (a, b, sag, n, size = 1.1, cols = BULB) => { wire(a, b, sag, Math.max(4, n >> 1)); for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag - 0.12, z = a[2] + (b[2] - a[2]) * t, c = cols[i % cols.length]; neon.box(x, y - 0.07, z, 0.13, 0.16, 0.13, c, { bottom: true }); halo(x, y, z, size, c, 0.18); } };
  // Lysende figur i et loddrett plan. pts er en lukket kontur i meter.
  const outline = (x, y, z, ax, pts, c, w = 0.07) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w, P = (u, v) => (ax ? [x, y + v, z + u] : [x + u, y + v, z]), Q = [P(a[0] - nx, a[1] - ny), P(b[0] - nx, b[1] - ny), P(b[0] + nx, b[1] + ny), P(a[0] + nx, a[1] + ny)]; neon.quad(...Q, c); neon.quad(Q[1], Q[0], Q[3], Q[2], c); } };
  const star = (r) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, q = i % 2 ? r * 0.42 : r; return [Math.sin(a) * q, Math.cos(a) * q]; }), heart = (r) => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; return [(r * 16 * Math.sin(a) ** 3) / 16, (r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))) / 16]; }), angel = (r) => [[0, 1], [0.18, 0.72], [0.12, 0.5], [0.8, 0.75], [0.95, 0.3], [0.3, 0.1], [0.55, -0.9], [-0.55, -0.9], [-0.3, 0.1], [-0.95, 0.3], [-0.8, 0.75], [-0.12, 0.5], [-0.18, 0.72]].map(([a, b]) => [a * r, b * r]);

  // --- Girlandere over de to hovedgatene ---
  let n = 0; for (const v of [-120, -96, -48, -24, 24, 48, 96, 120]) for (const ax of [0, 1]) { // ax 0: over nord–sør-gata, 1: over øst–vest-gata
    const P = (u, y) => (ax ? [v, y, u] : [u, y, v]), kind = n++ % 3, col = [0xffc850, 0xff4a48, 0xfff0d0][kind]; lights(P(-8, 6.35), P(0, 6.9), 0.55, 8); lights(P(0, 6.9), P(8, 6.35), 0.55, 8);
    const [x, , z] = P(0, 0); outline(x, 6.1, z, ax, [star(0.95), heart(0.85), angel(1)][kind], col); if (kind === 0) outline(x, 6.1, z, ax, star(0.5), 0xffe9b0, 0.05); halo(x, 6.1, z, 4.6, col, 0.1); glow(x, z, 9, col, 0.42); }
  // Kranser med lys på lyktestolpene i sentrum
  for (const l of k.lamps) if (Math.abs(l.x) < 110 && Math.abs(l.z) < 110 && R() < 0.5) { const s = Math.cos(l.r) || Math.sin(l.r); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a) * 0.32, y = 3.6 + Math.sin(a) * 0.32; Math.abs(Math.cos(l.r)) > 0.5 ? solid.box(l.x + c, y - 0.1, l.z + s * 0.12, 0.24, 0.24, 0.16, 0x2a6236) : solid.box(l.x + s * 0.12, y - 0.1, l.z + c, 0.16, 0.24, 0.24, 0x2a6236); } halo(l.x, 3.6, l.z, 1.3, 0xff6a50, 0.3); }

  // --- Trikken: skinner, kjøreledning og holdeplasser ---
  for (const off of [-0.72, 0.72]) for (let i = 0; i < TRAM.length; i++) { const N = TRAM.length, a = TRAM[i], b = TRAM[(i + 1) % N], c = TRAM[(i + 2) % N], h = TRAM[(i + N - 1) % N], o = (p, q, r) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [r[0] - ((q[1] - p[1]) / l) * off, r[1] + ((q[0] - p[0]) / l) * off, -(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }, A = o(h, b, a), B = o(a, c, b), w = 0.06, y = 0.026; paint.quad([A[0] - A[2] * -w, y, A[1] + A[3] * w], [B[0] + B[2] * w, y, B[1] + B[3] * w], [B[0] - B[2] * w, y, B[1] - B[3] * w], [A[0] - A[2] * w, y, A[1] - A[3] * w], 0x8f959c); }
  for (let i = 0; i < TRAM.length; i += 8) { const a = TRAM[i], b = TRAM[Math.min(i + 8, TRAM.length) % TRAM.length]; wire([a[0], 5.62, a[1]], [b[0], 5.62, b[1]], 0, 1, 0x1c1f24, 0.025); }
  for (const v of [-48, -24, 24, 48]) for (const s of [-1, 1]) { wire([v, 6.3, s * 64], [v, 6.3, s * 80], 0.55, 4, 0x1c1f24, 0.022); wire([s * 64, 6.3, v], [s * 80, 6.3, v], 0.55, 4, 0x1c1f24, 0.022); }
  for (const t of STOPS) { const ax = Math.abs(t.x) > Math.abs(t.z), s = Math.sign(ax ? t.x : t.z), x = ax ? s * 64.3 : t.x, z = ax ? t.z : s * 64.3; solid.box(x, 0.15, z, 0.1, 3, 0.1, 0x3a3f45); neon.box(x, 2.6, z, ax ? 0.08 : 0.62, 0.62, ax ? 0.62 : 0.08, 0x3a7be0); neon.box(x, 2.75, z, ax ? 0.1 : 0.34, 0.1, ax ? 0.34 : 0.1, 0xffffff); neon.box(x, 2.62, z, ax ? 0.1 : 0.1, 0.36, 0.1, 0xffffff); halo(x, 2.9, z, 2.2, 0x5a9aff); glow(x, z, 5, 0x5a90ff, 0.5); addBoxCollider(x, z, 0.12, 0.12, 3); }

  // --- Julemarkedet på Torget ---
  const X = -36, Z = 36, stalls = []; for (let i = 0; i < 6; i++) stalls.push([X - 15 + (i % 3) * 15, Z + (i < 3 ? -13 : 15), i]);
  const G1 = [0xd84a4a, 0xf2ece0, 0xe0a83a, 0x3f7d58, 0x8a5a36, 0xb8322a];
  for (const [x, z, i] of stalls) { // varer på disken, lys langs taket og pepperkakehjerter i snorer
    for (let q = 0; q < 9; q++) { const w = 0.3 + R() * 0.2, h = 0.14 + R() * 0.3; solid.box(x - 2 + q * 0.5, 1.25, z + (R() - 0.5) * 1.4, w, h, w, G1[(i * 2 + q) % 6]); } for (const s of [-1, 1]) for (let q = 0; q < 8; q++) { const px = x - 2.4 + q * 0.69, c = [0xffc860, 0xff5a4a, 0xffc860, 0x7ce89a][q % 4]; neon.box(px, 2.42, z + s * 1.72, 0.1, 0.12, 0.1, c); halo(px, 2.48, z + s * 1.72, 0.8, c, 0.25); }
    for (const s of [-1, 1]) for (let q = 0; q < 4; q++) solid.box(x - 1.5 + q, 2, z + s * 1.5, 0.22, 0.24, 0.05, q % 2 ? 0x9a5a2c : 0xc62a35); glow(x, z, 7.5, 0xffb860, 0.95); glow(x, z, 4, 0xffd890, 0.8); wreath(x, 2.62, z + 1.75, 1); }
  for (const [x, z] of stalls) { const dx = X - x, dz = Z - z, l = Math.hypot(dx, dz); lights([x + (dx / l) * 1.2, 4, z + (dz / l) * 1.2], [X - (dx / l) * 2.6, 11.5, Z - (dz / l) * 2.6], 1.5, 14, 1.2, [0xffc860, 0xffe0a0]); }
  for (const [x, z] of [[-43.4, 51.6], [-28.5, 22.4]]) { solid.cyl(x, 0.15, z, 0.3, 0.45, 0.62, 10, 0x2a2622); neon.cyl(x, 0.7, z, 0.34, 0.34, 0.08, 10, 0xff7a20); halo(x, 1.15, z, 4.5, 0xff8830, 0.5); glow(x, z, 7, 0xff7a30, 0.95); addBoxCollider(x, z, 0.8, 0.8, 1); fires.push([x, z]); }
  for (const [x, z, c] of [[-33.6, 38.4, 0xc62a35], [-38.6, 38.2, 0x2f6a3a], [-33.4, 33.4, 0xc62a35]]) { solid.cyl(x, 0.15, z, 0.34, 0.24, 0.7, 9, 0x8a8f98); solid.cyl(x, 0.75, z, 0.24, 0.16, 0.34, 9, 0xeabb96); solid.cyl(x, 0.62, z + 0.12, 0.05, 0.22, 0.3, 8, 0xf4f0e6); solid.cyl(x, 1, z, 0.3, 0, 0.75, 9, c); } // nisser under grana
  for (let i = 0; i < 9; i++) { const a = 0.4 + i * 0.7, r = 2.1 + (i % 3) * 0.5, w = 0.4 + R() * 0.4, c = G1[i % 6], x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; solid.box(x, 0.15, z, w, w * 0.8, w, c); solid.box(x, 0.15, z, w + 0.02, w * 0.8 + 0.01, 0.09, G1[(i + 1) % 6]); solid.box(x, 0.15, z, 0.09, w * 0.8 + 0.01, w + 0.02, G1[(i + 1) % 6]); }
  snowG.cyl(X, 0.12, Z, 4.2, 2.6, 0.12, 14, 0xffffff);
  addBoxCollider(CAROUSEL.x, CAROUSEL.z, 4, 4, 4); glow(CAROUSEL.x, CAROUSEL.z, 8, 0xff9a70, 0.95); halo(CAROUSEL.x, 3.6, CAROUSEL.z, 6, 0xffb070); solid.cyl(CAROUSEL.x, 0.12, CAROUSEL.z, 2.6, 2.5, 0.2, 18, 0x8a2a35);
  for (const [x, z, h] of FLAGS) { const y = z < -400 ? 7 : z > 290 ? 0.2 : 0.15; solid.cyl(x, y, z, 0.07, 0.04, h, 7, 0xf4f4f2); solid.cyl(x, y + h, z, 0.1, 0, 0.18, 6, 0xffd23f); }

  // --- Bryggekanten: livbøyer, tauverk og en rekke lys langs Bryggen og Solstranda ---
  for (let x = -280; x <= 280; x += 28) if (Math.abs(x + 144) > 10) { solid.box(x, 0.02, 296.4, 0.14, 3, 0.14, 0x2f343a); if (x > -280) lights([x - 28, 2.95, 296.4], [x, 2.95, 296.4], 0.7, 9, 1, x < 0 ? BULB : [0xff70b0, 0x60d8e8, 0xffc860]); glow(x, 297, 7, x < 0 ? 0xffb060 : 0xff70b0, 0.6); }
}
export const fires = [];
