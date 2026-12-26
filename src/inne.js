// Tegningen av alt inne: overflater, lys, skygger under møblene, gjenskinn i gulvet, vinduer med utsikt og et ark med varer og bokrygger.
// Hvert rom er ett tegnekall. Formene settes sammen av Form, og roomkit.js bygger møblene av dem.
import * as THREE from 'three';
import { clamp } from './util.js'; import { engang } from './minne.js';
import { U, SKY_U, quality } from './shade.js';

// ---------- Overflater ----------
// Tallet er plassen i shaderen. Rekkefølgen etter navnet: nummer, ruhet, metall.
const FLATE = { malt: [0, 0.55, 0], lakk: [0, 0.22, 0], plast: [0, 0.38, 0], papir: [0, 0.9, 0], porselen: [0, 0.12, 0], glass: [0, 0.05, 0], metall: [0, 0.34, 1], krom: [0, 0.12, 1], speil: [0, 0.03, 1], gull: [0, 0.32, 0.72], jern: [0, 0.6, 1],
  tre: [1, 0.42, 0], matt: [1, 0.7, 0], stoff: [2, 0.95, 0], teppe: [3, 0.98, 0], puss: [4, 0.92, 0], skinn: [5, 0.42, 0], stein: [6, 0.85, 0], tapet: [7, 0.85, 0], gtre: [8, 0.75, 0], marmor: [9, 0.2, 0], gulv: [10, 0.36, 0], parkett: [11, 0.3, 0], ull: [12, 0.98, 0],
  panel: [13, 0.4, 0], perle: [14, 0.45, 0], logg: [15, 0.7, 0], flis: [16, 0.24, 0], himling: [17, 0.95, 0], glod: [18, 1, 0], rute: [19, 0.1, 0], glassmaleri: [20, 0.3, 0], skilt: [21, 0.6, 0], vare: [22, 0.45, 0], vann: [23, 0.03, 0], lov: [24, 0.5, 0], bord: [25, 0.6, 0], kake: [26, 0.8, 0], disko: [27, 0.15, 0] };
export const flate = (n) => FLATE[n];
// Gjetter overflaten av fargen: brunt er tre, blankt grått og gult er metall, resten er maling.
const minne = new Map();
function gjett(c) {
  let f = minne.get(c); if (f) return f; const r = c >> 16, g = (c >> 8) & 255, b = c & 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), s = (hi - lo) / (hi || 1);
  if (r > g && g > b && s > 0.28 && s < 0.78 && hi < 215 && g - b > 6 && (r - g) / (hi - lo) > 0.3 && (r - g) / (hi - lo) < 0.72) f = FLATE.tre;
  else if (r > g && g > b && s > 0.5 && hi > 175 && (r - g) / (hi - lo) < 0.42 && (r - g) / (hi - lo) > 0.16 && g < 215) f = FLATE.gull;
  else if (s < 0.1 && b >= r && hi > 120 && hi < 205) f = FLATE.metall; else if (hi < 60) f = FLATE.plast; else f = FLATE.malt;
  minne.set(c, f); return f;
}

// ---------- Former ----------
// Holder alt i et rom: posisjon, retning, farge, overflate og plass i arket. sett(x, z, vinkel) flytter origo for det som kommer etterpå.
export class Form {
  constructor(n = 6000) { this.fin = quality().lv > 0; this.p = new Float32Array(n * 3); this.n = new Int8Array(n * 4); this.c = new Uint8Array(n * 4); this.u = new Float32Array(n * 2); this.m = new Uint8Array(n * 4); this.k = 0; this.i = []; this.fot = []; this.sett(0, 0); this.o = 0; this.f = null; this.korn = 0; this.fro = 7; }
  sett(x, z, a = 0) { this.x = x; this.z = z; this.S = Math.abs(Math.sin(a)) < 1e-6 ? 0 : Math.sin(a); this.C = Math.abs(Math.cos(a)) < 1e-6 ? 0 : Math.cos(a); this.a = a; return this; }
  voks() { const g = (a) => { const b = new a.constructor(a.length * 2); b.set(a); return b; }; for (const q of 'pncum') this[q] = g(this[q]); }
  v(x, y, z, nx, ny, nz, c, u = 0, w = 0) {
    const k = this.k++, f = this.f2; if (k * 3 + 3 > this.p.length) this.voks(); const { S, C } = this; this.p[k * 3] = this.x + x * C + z * S; this.p[k * 3 + 1] = y; this.p[k * 3 + 2] = this.z - x * S + z * C;
    const l = 127 / (Math.hypot(nx, ny, nz) || 1); this.n[k * 4] = (nx * C + nz * S) * l; this.n[k * 4 + 1] = ny * l; this.n[k * 4 + 2] = (-nx * S + nz * C) * l; this.c[k * 4] = c >> 16; this.c[k * 4 + 1] = c >> 8; this.c[k * 4 + 2] = c; this.c[k * 4 + 3] = 255;
    this.u[k * 2] = u; this.u[k * 2 + 1] = w; this.m[k * 4] = f[0]; this.m[k * 4 + 1] = f[1] * 255; this.m[k * 4 + 2] = f[2] * 255; this.m[k * 4 + 3] = this.e; return k;
  }
  // Velger overflate for neste form. korn: hvilken vei årene går (0 x, 1 y, 2 z, i den lokale flaten)
  velg(c, korn = 0) { const f = (this.f2 = this.f || gjett(c)); if (this.a && this.S && !this.C && korn !== 1) korn = 2 - korn; this.fro = (this.fro * 37 + 11) % 64; this.e = f === this.f && f.e !== undefined ? f.e : korn + 4 * this.fro; }
  tr(a, b, c) { this.i.push(a, b, c); }
  fir(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  quad(a, b, c, d, col, uv = [0, 0, 1, 1]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; this.velg(col, Math.abs(ux) + Math.abs(uy) > Math.abs(uz) ? (Math.abs(ux) > Math.abs(uy) ? 0 : 1) : 2);
    const A = this.v(...a, nx, ny, nz, col, uv[0], uv[1]); this.v(...b, nx, ny, nz, col, uv[2], uv[1]); this.v(...c, nx, ny, nz, col, uv[2], uv[3]); this.v(...d, nx, ny, nz, col, uv[0], uv[3]); this.fir(A, A + 1, A + 2, A + 3); return this;
  }
  tri(a, b, c, col) { this.quad(a, b, c, c, col); this.i.length -= 3; return this; }
  // Kasse med avrundede kanter: hvert hjørne har tre punkter, og kantene mellom flatene får mykt lys. Undersiden er bare med når den kan ses.
  box(x, y, z, w, h, d, col, o = {}) {
    const lo = Math.min(w, h, d), hi = Math.max(w, h, d), r = o.r ?? (this.fin ? (lo < 0.02 || hi < 0.12 ? 0 : Math.min(0.014, lo * 0.22)) : lo > 0.2 ? 0.02 : 0), top = o.topp !== false; this.velg(col, w === hi ? 0 : h === hi ? 1 : 2); this.spor(x, z, w, d, y, y + h);
    const bunn = o.bottom || (y > 0.6 && this.fin && lo > 0.03), X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - d / 2, z + d / 2], g = (s) => (s ? -r : r);
    if (!r) {
      const F = (n, q) => { const k = this.k; for (const [a, b, c] of q) this.v(X[a], Y[b], Z[c], ...n, col); this.fir(k, k + 1, k + 2, k + 3); };
      F([0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]); if (!o.flat) F([0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]); F([1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]); F([-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]); if (top) F([0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]); if (bunn) F([0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]); return this;
    }
    const k = this.k, b0 = bunn ? r : 0, I = (a, b, c, n) => k + (a * 4 + b * 2 + c) * 3 + n; // n: 0 flaten mot x, 1 mot y, 2 mot z
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) { const yy = b ? Y[1] - r : Y[0] + b0; this.v(X[a], yy, Z[c] + g(c), a ? 1 : -1, 0, 0, col); this.v(X[a] + g(a), Y[b], Z[c] + g(c), 0, b ? 1 : -1, 0, col); this.v(X[a] + g(a), yy, Z[c], 0, 0, c ? 1 : -1, col); }
    const q = (a, b, c, d) => this.fir(a, b, c, d); q(I(0, 0, 1, 2), I(1, 0, 1, 2), I(1, 1, 1, 2), I(0, 1, 1, 2)); q(I(1, 0, 0, 2), I(0, 0, 0, 2), I(0, 1, 0, 2), I(1, 1, 0, 2)); q(I(1, 0, 1, 0), I(1, 0, 0, 0), I(1, 1, 0, 0), I(1, 1, 1, 0)); q(I(0, 0, 0, 0), I(0, 0, 1, 0), I(0, 1, 1, 0), I(0, 1, 0, 0)); q(I(0, 1, 1, 1), I(1, 1, 1, 1), I(1, 1, 0, 1), I(0, 1, 0, 1));
    q(I(1, 0, 1, 2), I(1, 0, 1, 0), I(1, 1, 1, 0), I(1, 1, 1, 2)); q(I(1, 0, 0, 0), I(1, 0, 0, 2), I(1, 1, 0, 2), I(1, 1, 0, 0)); q(I(0, 0, 0, 2), I(0, 0, 0, 0), I(0, 1, 0, 0), I(0, 1, 0, 2)); q(I(0, 0, 1, 0), I(0, 0, 1, 2), I(0, 1, 1, 2), I(0, 1, 1, 0)); // stående kanter
    q(I(0, 1, 1, 2), I(1, 1, 1, 2), I(1, 1, 1, 1), I(0, 1, 1, 1)); q(I(1, 1, 1, 0), I(1, 1, 0, 0), I(1, 1, 0, 1), I(1, 1, 1, 1)); q(I(1, 1, 0, 2), I(0, 1, 0, 2), I(0, 1, 0, 1), I(1, 1, 0, 1)); q(I(0, 1, 0, 0), I(0, 1, 1, 0), I(0, 1, 1, 1), I(0, 1, 0, 1));
    this.tr(I(1, 1, 1, 0), I(1, 1, 1, 1), I(1, 1, 1, 2)); this.tr(I(1, 1, 0, 2), I(1, 1, 0, 1), I(1, 1, 0, 0)); this.tr(I(0, 1, 0, 0), I(0, 1, 0, 1), I(0, 1, 0, 2)); this.tr(I(0, 1, 1, 2), I(0, 1, 1, 1), I(0, 1, 1, 0));
    if (bunn) { q(I(0, 0, 0, 1), I(1, 0, 0, 1), I(1, 0, 1, 1), I(0, 0, 1, 1)); q(I(0, 0, 1, 1), I(1, 0, 1, 1), I(1, 0, 1, 2), I(0, 0, 1, 2)); q(I(1, 0, 1, 1), I(1, 0, 0, 1), I(1, 0, 0, 0), I(1, 0, 1, 0)); q(I(1, 0, 0, 1), I(0, 0, 0, 1), I(0, 0, 0, 2), I(1, 0, 0, 2)); q(I(0, 0, 0, 1), I(0, 0, 1, 1), I(0, 0, 1, 0), I(0, 0, 0, 0)); }
    return this;
  }
  // Dreid form: profilen er [radius, høyde] nedenfra og opp. Knekk over 40 grader blir skarpe.
  drei(x, y, z, prof, col, seg = 0, o = {}) {
    let R = 0; for (const q of prof) R = Math.max(R, q[0]); seg = this.runde(R, seg); this.velg(col, 1); if (!o.lett) this.spor(x, z, R * 1.8, R * 1.8, y + prof[0][1], y + prof.at(-1)[1], true);
    const n = prof.length - 1, N = []; for (let i = 0; i < n; i++) { const dr = prof[i + 1][0] - prof[i][0], dh = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dh) || 1; N.push([dh / l, -dr / l]); }
    const ring = (r, h, q) => { const k = this.k; for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2, S = Math.sin(a), C = Math.cos(a); this.v(x + S * r, y + h, z + C * r, S * q[0], q[1], C * q[0], col, s / seg, h); } return k; };
    let last = -1; for (let i = 0; i < n; i++) {
      const myk = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > 0.6, mid = (a, b) => [a[0] + b[0], a[1] + b[1]], A = i && myk(N[i - 1], N[i]) ? last : ring(...prof[i], N[i]), nx = N[i + 1], B = ring(...prof[i + 1], myk(N[i], nx) ? mid(N[i], nx) : N[i]); last = B;
      for (let s = 0; s < seg; s++) { if (prof[i][0] > 1e-4) this.tr(A + s, A + s + 1, B + s + 1); if (prof[i + 1][0] > 1e-4) this.tr(A + s, B + s + 1, B + s); }
    } return this;
  }
  runde(r, seg = 0) { const n = r < 0.022 ? 5 : r < 0.05 ? 7 : r < 0.12 ? 10 : r < 0.3 ? 14 : r < 0.8 ? 20 : r < 2 ? 32 : 48; return Math.max(this.fin ? n : Math.ceil(n * 0.7), Math.min(seg, 12)); }
  cyl(x, y, z, r0, r1, h, seg, col, rot = 0, o = {}) {
    if (seg === 5 && r0 > 0.1 && h < 0.08) return this.vaffel(x, y, z, r0, h, col); const b = this.fin && h > 0.035 && Math.max(r0, r1) > 0.045 ? Math.min(0.012, h * 0.2, Math.max(r0, r1) * 0.2) : 0, P = [], under = y > 0.5 || r1 > r0;
    if (under && r0 > 0.01) P.push([0, 0]); P.push([r0, 0]); if (r1 > 0.004) { if (b) P.push([r1 + (r0 - r1) * (b / h), h - b], [r1 - b, h]); else P.push([r1, h]); P.push([0, h]); } else P.push([0.0005, h]); return this.drei(x, y, z, P, col, seg <= 6 && r0 > 0.5 ? seg : seg > 6 ? seg : 0, o);
  }
  // Kule, eventuelt flatklemt. n er finheten.
  ball(x, y, z, s, col, sy = 1, n = 0) {
    this.velg(col, 1); const a = n || (this.fin ? (s < 0.05 ? 7 : s < 0.14 ? 9 : s < 0.35 ? 13 : 18) : s < 0.14 ? 6 : 9), b = Math.max(4, Math.round(a * 0.62)), k = this.k; if (s > 0.09) this.spor(x, z, s * 1.6, s * 1.6, y - s * sy, y + s * sy, true);
    for (let i = 0; i <= b; i++) { const t = (i / b) * Math.PI, Y = -Math.cos(t), R = Math.sin(t); for (let j = 0; j <= a; j++) { const q = (j / a) * Math.PI * 2, S = Math.sin(q) * R, C = Math.cos(q) * R; this.v(x + S * s, y + Y * s * sy, z + C * s, S, Y / sy, C, col, j / a, i / b); } }
    for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const A = k + i * (a + 1) + j, B = A + a + 1; if (i) this.tr(A, A + 1, B + 1); if (i < b - 1) this.tr(A, B + 1, B); } return this;
  }
  // Pute: en kasse med oppblåste sider. m er hvor kantete den er, og bulk gir folder langs kantene.
  pute(x, y, z, w, h, d, col, o = {}) {
    const n = this.fin ? o.n || 5 : 3, m = o.m || 5; this.velg(col, 0); this.spor(x, z, w * 0.94, d * 0.94, y, y + h);
    const F = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]], hs = [w / 2, h / 2, d / 2], cy = y + h / 2; if (y < 0.05 || o.flat) F.pop();
    for (const [a, b, c, s] of F) {
      const k = this.k; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
        const q = [0, 0, 0], sp = (t) => Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.35), U = sp((i / n) * 2 - 1), V = sp((j / n) * 2 - 1); q[a] = U; q[b] = V; q[c] = s; const l = (Math.abs(q[0]) ** m + Math.abs(q[1]) ** m + Math.abs(q[2]) ** m) ** (1 / m), e = q.map((t) => t / l), N = e.map((t, g) => (Math.sign(t) * Math.abs(t) ** (m - 1)) / hs[g]);
        this.v(x + e[0] * hs[0], cy + e[1] * hs[1], z + e[2] * hs[2], N[0], N[1], N[2], col, U, V);
      }
      const snu = (a === 0 && b === 1 ? 1 : a === 2 && b === 1 ? -1 : -1) * s; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const A = k + i * (n + 1) + j, B = A + n + 1; snu > 0 ? this.fir(A, B, B + 1, A + 1) : this.fir(A, A + 1, B + 1, B); }
    } return this;
  }
  // Rør gjennom punktene, for bøyler, ledninger, sykler og gitarstrenger
  ror(P, r, col, seg = 0, lukket = false) {
    seg = this.runde(Array.isArray(r) ? r[0] : r, seg); this.velg(col, 1); const n = P.length, k = this.k, d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); let p = null;
    for (let i = 0; i < n; i++) { const A = P[lukket ? (i + n - 1) % n : Math.max(0, i - 1)], B = P[lukket ? (i + 1) % n : Math.min(n - 1, i + 1)], R = Array.isArray(r) ? r[Math.min(i, r.length - 1)] : r; d.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize(); a.copy(p || (Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0))); a.addScaledVector(d, -a.dot(d)).normalize(); p = a.clone(); b.crossVectors(d, a);
      for (let s = 0; s <= seg; s++) { const q = (s / seg) * Math.PI * 2, S = Math.sin(q), C = Math.cos(q), X = a.x * C + b.x * S, Y = a.y * C + b.y * S, Z = a.z * C + b.z * S; this.v(P[i][0] + X * R, P[i][1] + Y * R, P[i][2] + Z * R, X, Y, Z, col, s / seg, i); } }
    const m = lukket ? n : n - 1; for (let i = 0; i < m; i++) for (let s = 0; s < seg; s++) { const A = k + i * (seg + 1) + s, B = k + ((i + 1) % n) * (seg + 1) + s; this.fir(A, A + 1, B + 1, B); }
    if (!lukket && !Array.isArray(r) && r >= 0.012) for (const e of [0, n - 1]) { const A = P[e], B = P[e ? e - 1 : 1], q = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], c = this.v(...A, ...q, col), i0 = this.k; for (let s = 0; s <= seg; s++) { const j = k + e * (seg + 1) + s, x0 = this.p[j * 3] - this.x, z0 = this.p[j * 3 + 2] - this.z; this.v(x0 * this.C - z0 * this.S, this.p[j * 3 + 1], x0 * this.S + z0 * this.C, ...q, col); } for (let s = 0; s < seg; s++) e ? this.tr(c, i0 + s, i0 + s + 1) : this.tr(c, i0 + s + 1, i0 + s); }
    return this;
  }
  // Flate av et rutenett: P(u, v) gir punktet for u og v fra 0 til 1
  nett(P, nu, nv, col, o = {}) {
    this.velg(col, o.korn ?? 1); const k = this.k, e = 1e-3, s = o.snu ? -1 : 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = P(u, v), a = P(u + e, v), b = P(u, v + e), ux = a[0] - p[0], uy = a[1] - p[1], uz = a[2] - p[2], vx = b[0] - p[0], vy = b[1] - p[1], vz = b[2] - p[2]; this.v(p[0], p[1], p[2], (uy * vz - uz * vy) * s, (uz * vx - ux * vz) * s, (ux * vy - uy * vx) * s, typeof col === 'number' ? col : col(u, v), o.uv ? o.uv(u, v)[0] : u, o.uv ? o.uv(u, v)[1] : v); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = k + i * (nv + 1) + j, B = A + nv + 1; s > 0 ? this.fir(A, B, B + 1, A + 1) : this.fir(A, A + 1, B + 1, B); } return this;
  }
  // Hjertevaffel: fem hjerter i ring med rutemønster
  vaffel(x, y, z, r, h, col) {
    const f = this.f; this.f = FLATE.kake; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, S = Math.sin(a), C = Math.cos(a), P = [], n = this.fin ? 14 : 8; for (let j = 0; j <= n; j++) { const t = (j / n) * 6.283, X = Math.sin(t) ** 3 * 0.56, Y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 30 + 0.53; P.push([(X * C + Y * S) * r, (Y * C - X * S) * r]); }
      this.velg(col, 0); const m = this.v(x + S * r * 0.5, y + h, z + C * r * 0.5, 0, 1, 0, col), k = this.k; for (const [X, Z] of P) { this.v(x + X * 0.94, y + h, z + Z * 0.94, 0, 1, 0, col); this.v(x + X, y + h * 0.55, z + Z, X - S * r * 0.5, 0.05, Z - C * r * 0.5, 0xa8662a); this.v(x + X * 0.95, y, z + Z * 0.95, X, -0.1, Z, 0x8a4e1e); } for (let j = 0; j < n; j++) { const A = k + j * 3, B = A + 3; this.tr(m, B, A); this.fir(A, B, B + 1, A + 1); this.fir(A + 1, B + 1, B + 2, A + 2); }
      if (this.fin) for (let g = -2; g <= 2; g++) for (const w of [0, 1]) { const q = g * r * 0.17, L = r * (0.36 - Math.abs(g) * 0.075), cx = x + S * r * 0.52, cz = z + C * r * 0.52, e = r * 0.022, A = w ? [[-L, q - e], [L, q - e], [L, q + e], [-L, q + e]] : [[q - e, L], [q + e, L], [q + e, -L], [q - e, -L]]; const V = A.map(([X, Y]) => [cx + X * C + Y * S, y + h * 1.12, cz - X * S + Y * C]); this.quad(w ? V[3] : V[0], w ? V[2] : V[1], w ? V[1] : V[2], w ? V[0] : V[3], 0xb8742c); } }
    this.f = f; return this;
  }
  spor(x, z, w, d, y0, y1, rund) { if (y0 < 1.7 && y1 > 0.07 && Math.max(w, d) > 0.07 && !this.lys) this.fot.push([this.x + x * this.C + z * this.S, this.z - x * this.S + z * this.C, w / 2, d / 2, this.S, this.C, Math.max(0, y0), y1, rund]); }
  build() {
    const g = new THREE.BufferGeometry(), k = this.k, A = (n, a, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(a.slice(0, k * s), s, norm)); A('position', this.p, 3); A('normal', this.n, 4, true); A('color', this.c, 4, true); A('uv', this.u, 2); A('aM', this.m, 4);
    g.setIndex(k > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g;
  }
}

// ---------- Skyggekartet ----------
// Rommet sett rett ovenfra: hva som dekker gulvet, hvor høyt tingene står, og hvor godt lampene når ned.
const N = 256; let kart;
export function skyggekart(fot, W, D, lys) {
  const sx = N / W, sz = N / D, tp = new Float32Array(N * N), lo = new Float32Array(N * N).fill(9), dk = new Float32Array(N * N);
  for (const [x, z, a, b, S, C, y0, y1, rund] of fot) {
    const ex = Math.abs(a * C) + Math.abs(b * S), ez = Math.abs(a * S) + Math.abs(b * C), i0 = Math.max(0, Math.floor((x - ex + W / 2) * sx)), i1 = Math.min(N - 1, Math.floor((x + ex + W / 2) * sx)), j0 = Math.max(0, Math.floor((z - ez + D / 2) * sz)), j1 = Math.min(N - 1, Math.floor((z + ez + D / 2) * sz)), tynn = Math.min(1, Math.min(a, b) * 2 * Math.max(sx, sz)), q = Math.max(0, 1 - y0 / 1.1) * tynn;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (rund) { const u = ((i + 0.5) / sx - W / 2 - x) / (a || 1), v = ((j + 0.5) / sz - D / 2 - z) / (b || 1); if (u * u + v * v > 1.25) continue; } const k = j * N + i; if (tynn > 0.35 && y1 > tp[k]) tp[k] = y1; if (tynn > 0.35 && y0 < lo[k]) lo[k] = y0; if (q > dk[k]) dk[k] = q; }
  }
  const smor = (a, rx, rz, p = 2) => { const t = new Float32Array(N * N); let s = a; const ut = new Float32Array(a); s = ut; for (let q = 0; q < p; q++) { for (const [d, r] of [[1, rx], [N, rz]]) { const m = 2 * r + 1; for (let l = 0; l < N; l++) { const o = d === 1 ? l * N : l, g = (i) => s[o + Math.min(N - 1, Math.max(0, i)) * d]; let v = 0; for (let i = -r; i <= r; i++) v += g(i); for (let i = 0; i < N; i++) { t[o + i * d] = v / m; v += g(i + r + 1) - g(i - r); } } s.set(t); } } return s; };
  const R = (m) => [Math.max(1, Math.round(m * sx)), Math.max(1, Math.round(m * sz))], naer = smor(dk, ...R(0.07)), vid = smor(dk, ...R(0.3)), hoy = smor(tp, ...R(0.07));
  const vis = new Float32Array(N * N), L = lys.slice(0, 5), T = L.reduce((s, l) => s + l.vekt, 0) || 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / sx - W / 2, z = (j + 0.5) / sz - D / 2; let s = 0; for (const l of L) { const dx = clamp(x, l.x - l.w, l.x + l.w) * 0.6 + l.x * 0.4 - x, dz = clamp(z, l.z - l.d, l.z + l.d) * 0.6 + l.z * 0.4 - z; let v = 1; for (let q = 1; q < 9; q++) { const t = (q / 8) * Math.min(0.7, 1.9 / l.y), y = l.y * t, a = Math.min(N - 1, Math.max(0, ((x + dx * t + W / 2) * sx) | 0)), b = Math.min(N - 1, Math.max(0, ((z + dz * t + D / 2) * sz) | 0)), k = b * N + a; if (tp[k] > y + 0.03 && lo[k] < y + 0.02) { v = 0; break; } } s += v * l.vekt; } vis[j * N + i] = s / T; }
  const ly = smor(vis, ...R(0.09)), d = new Uint8Array(N * N * 4); for (let k = 0; k < N * N; k++) { d[k * 4] = naer[k] * 255; d[k * 4 + 1] = Math.min(255, hoy[k] * 64); d[k * 4 + 2] = vid[k] * 255; d[k * 4 + 3] = ly[k] * 255; } return d;
}

// ---------- Shaderen ----------
const LAG = 12; let mat, ark;
const cubeTom = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; })); cubeTom.needsUpdate = true;
const V3 = (n) => Array.from({ length: n }, () => new THREE.Vector3()), V4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
export const I = { tex: { value: null }, vare: { value: null }, skilt: { value: null }, kart: { value: null }, kube: { value: cubeTom }, rom: { value: new THREE.Vector3(10, 10, 3) }, midt: { value: new THREE.Vector3() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, lp: { value: V4(10) }, ls: { value: V4(10) }, lc: { value: V3(10) }, sky: { value: new THREE.Color() }, bakke: { value: new THREE.Color() }, speil: { value: 0 }, dag: { value: 1 }, t: U.time, ute: { value: new THREE.Color() } };
const TEXV = `attribute vec4 aM; attribute vec4 color; varying vec3 vP, vN, vW; varying vec3 vC; varying vec2 vUv; flat varying vec4 vM; void main(){ vP=position; vN=normal; vUv=uv; vM=aM; vC=color.rgb*color.rgb*(color.rgb*.305306011+.682171111)+color.rgb*.012522878; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; w=viewMatrix*w; if(aM.x>20.5&&aM.x<21.5) w.xyz*=.996; /* skilt skal vinne over plata bak, også langt unna */ gl_Position=projectionMatrix*w; }`;
const TEXF = `precision highp float; precision highp sampler2DArray; varying vec3 vP, vN, vW; varying vec3 vC; varying vec2 vUv; flat varying vec4 vM; ${SKY_U}
  uniform sampler2DArray uTex; uniform sampler2D uVare, uSkilt, uKart; uniform samplerCube uKube; uniform vec3 uRom, uMidt, uC2, uC3, uSky, uBakke, uUte; uniform vec4 uLP[NL], uLS[NL]; uniform vec3 uLC[NL]; uniform float uSpeil, uDag;
  float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*1.7+p.y*13.); }
  float strek(float d, float w, float e){ return clamp((w-abs(d))/e+.5,0.,1.)*min(1.,2.*w/e); }
  // Utsikten: fjell, granskog, hus med lys i vinduene og snø på bakken. d er blikket ut, u plassen på veggen.
  vec3 utsikt(vec3 d, vec2 u){
    float nat=uNight, y=d.y; vec3 him=mix(uHor,uTop,pow(clamp(y*1.7,0.,1.),.6)); vec2 cl=vec2(d.x/(abs(y)+.25)+u.x*.02,1.); him=mix(him,mix(uHor*.8+.25*(1.-nat),uHor*1.1,nat),smoothstep(.5,.75,texture2D(uNoise,vec2(d.x*.55+u.x*.01,y*1.4)).r)*.6);
    float x=d.x/max(d.z,.12); vec3 c=him, sno=mix(vec3(.72,.8,.95),vec3(.045,.065,.13),nat)*(.45+.55*uDag)+uSunCol*.05*(1.-nat);
    float f=x*.7+u.x*.012, hy=y/max(d.z,.12); float m1=.24+.2*texture2D(uNoise,vec2(f*.16,.3)).r-.02+.05*texture2D(uNoise,vec2(f*.9,.7)).g; c=mix(c,mix(sno*.75,him,.35)*(.75+.5*texture2D(uNoise,vec2(f*.6,hy*.9)).g),smoothstep(.006,-.006,hy-m1));
    float m2=.1+.1*texture2D(uNoise,vec2(f*.33,.1)).g+.03*abs(fract(f*9.)-.5)*(.5+h1(vec2(floor(f*9.),3.))); c=mix(c,mix(vec3(.045,.075,.07),vec3(.01,.015,.03),nat)+sno*.12,smoothstep(.004,-.004,hy-m2));
    for(int k=0;k<2;k++){ float K=float(k), q=(x+u.x*(.02+.04*K))*(5.2-K*2.)+K*5.3, i=floor(q), g=fract(q)-.5; float r=h1(vec2(i,K+9.)), bw=.36, wh=(.07+.05*r)*(1.+K*.7), by=-.06-.09*K; vec2 p=vec2(g,(hy-by)); float hus=step(abs(p.x),bw)*step(0.,p.y)*step(p.y,wh), tk=(wh+.085*(1.+K*.5))-abs(p.x)*.21*(1.+K*.5); float tak=step(abs(p.x),bw+.05)*step(wh-.012,p.y)*step(p.y,tk);
      if(r>.22){ vec3 vg=mix(vec3(.42,.07,.05),mix(vec3(.75,.7,.6),vec3(.62,.42,.12),step(.75,r)),step(.5,r)); vg*=mix(.75,.05,nat)*(.4+.6*uDag); vec2 w=abs(fract(vec2((p.x+bw)/bw*2.,p.y/wh*1.2-.1))-.5); float vin=step(w.x,.2)*step(w.y,.28)*hus; float lit=step(.4,h1(vec2(i*7.+floor((p.x+bw)/bw*2.),r*31.))); vg=mix(vg,mix(vec3(.1,.13,.17)*(1.-nat)+.02,vec3(1.5,.95,.42)*(.25+.75*nat),lit),vin); c=mix(c,vg,hus); c=mix(c,sno*1.05,tak); }
    }
    float bk=-.06-.12*step(.5,0.); c=mix(c,sno*(.86+.2*texture2D(uNoise,vec2(x*.4,hy*2.+u.x*.02)).r),smoothstep(-.055,-.075,hy)); return c;
  }
  #if LV>0
  vec3 gjenskinn(vec3 p, vec3 r, float ru){ vec3 b=vec3(uRom.x*.5*sign(r.x)-p.x,(r.y>0.?uRom.z:0.)-p.y,uRom.y*.5*sign(r.z)-p.z)/r; float t=max(min(b.x,min(b.y,b.z)),0.); vec3 h=p+r*t-uMidt; return textureLod(uKube,vec3(h.x,h.y,h.z),ru*6.5).rgb; }
  #endif
  void main(){
    int id=int(vM.x+.5); vec3 N=normalize(vN), G=N, P=vP, V=normalize(vW-cameraPosition), base=vC; float ru=vM.y/255., me=vM.z/255., e=vM.w; vec3 em=vec3(0.); float ao=1., egen=1.;
    if(id==18){ gl_FragColor=vec4(vC*1.08,1.); 
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return; }
    // Hvilken side av tingen vi ser, og hvilken vei årene går
    vec3 an=abs(N); vec2 q; vec3 T, B; int ax=an.y>an.x&&an.y>an.z?1:an.x>an.z?0:2, gr=int(mod(e,4.)+.5);
    if(ax==1){ T=vec3(1.,0.,0.); B=vec3(0.,0.,1.); q=P.xz; if(gr==0){ q=P.zx; T=vec3(0.,0.,1.); B=vec3(1.,0.,0.); } } else if(ax==0){ T=vec3(0.,0.,1.); B=vec3(0.,1.,0.); q=P.zy; if(gr==2){ q=P.yz; T=vec3(0.,1.,0.); B=vec3(0.,0.,1.); } } else { T=vec3(1.,0.,0.); B=vec3(0.,1.,0.); q=P.xy; if(gr==0){ q=P.yx; T=vec3(0.,1.,0.); B=vec3(1.,0.,0.); } }
    float lay=-1., sz=1., br=1., nr=1., gra=0.; vec2 tn=vec2(0.); vec2 fr=vec2(0.);
    if(id==1){ lay=1.; sz=1.25; br=.95; gra=.5; fr=vec2(floor(e*.25)*.137,floor(e*.25)*.311); base*=.9+.2*fract(floor(e*.25)*.37); }
    else if(id==2){ lay=2.; sz=.38; br=2.2; nr=1.6; } else if(id==3){ lay=3.; sz=.6; br=1.5; nr=1.7; } else if(id==4){ lay=4.; sz=2.6; br=.3; nr=1.4; } else if(id==5){ lay=5.; sz=.55; br=.8; nr=1.1; }
    else if(id==6){ lay=6.; sz=1.5; br=1.4; nr=1.4; gra=.7; } else if(id==7){ lay=7.; sz=1.05; br=.85; nr=1.; } else if(id==8){ lay=1.; sz=1.05; br=.9; nr=1.7; gra=.55; fr=vec2(floor(e*.25)*.137,floor(e*.25)*.311); base*=.88+.24*fract(floor(e*.25)*.37); }
    else if(id==9){ lay=4.; sz=1.4; br=.3; nr=0.; } else if(id==10){ lay=0.; sz=2.3; br=1.15; nr=1.6; gra=.7; } else if(id==11){ lay=10.; sz=1.9; br=.95; nr=1.4; gra=.5; } else if(id==12){ lay=11.; sz=.6; br=1.5; nr=1.5; } else if(id==26){ lay=4.; sz=.22; br=1.1; nr=2.; }
    else if(id>=13&&id<=17||id==25){ // felter som regnes ut: q er meter langs og opp veggen
      float p=e*.02; q=vUv; vec2 w=fwidth(q); float el=max(w.x,w.y);
      if(id==13){ float h=vM.y*.02, u=mod(q.x,p), d1=min(u,p-u)-.09, d2=min(q.y-.24,h-.12-q.y), d=min(d1,d2); vec2 gd=d1<d2?vec2(u<p*.5?-1.:1.,0.):vec2(0.,q.y<h*.5?-1.:1.); float far=smoothstep(.05,.012,el);
        float a=smoothstep(-.004,.0,d)*smoothstep(.018,.012,d), b=smoothstep(.028,.032,d)*smoothstep(.075,.07,d); tn=gd*(b*.42-a*.9)*far; base*=1.-.38*strek(d-.02,.009,el)*far-.12*a*far; base*=1.+.03*step(.075,d); ru=.4; lay=1.; sz=1.25; br=.3; nr=.5; q=P.y>-9.?vec2(q.x,q.y):q; }
      else if(id==14||id==25){ float u=mod(q.x,p), i=floor(q.x/p), d=min(u,p-u), far=smoothstep(p*.35,p*.08,w.x); tn=vec2((u<p*.5?-1.:1.)*smoothstep(.014,.004,d)*.8,0.)*far; base*=1.-.55*strek(d,.0045,w.x)*1.; base*=.93+.14*h1(vec2(i,7.)); lay=id==25||base.r>base.b*1.6?1.:-1.; sz=1.25; br=.8; nr=1.; gra=.4; fr=vec2(i*.21,i*.37); }
      else if(id==15){ float u=mod(q.y,p)/p, i=floor(q.y/p), c=u*2.-1.; tn=vec2(0.,c*.95*smoothstep(p*.6,p*.12,w.y)); base*=1.-.6*pow(abs(c),7.); base*=.9+.2*h1(vec2(i,3.)); lay=1.; sz=1.2; q=q.yx; br=.85; nr=1.3; gra=.4; fr=vec2(i*.31,i*.17); }
      else if(id==16){ vec2 g=mod(q,p), i=floor(q/p), d2=min(g,p-g); float d=min(d2.x,d2.y), far=smoothstep(p*.4,p*.05,el), sj=mod(i.x+i.y,2.); base=mix(base,uC2,ax==1?sj:0.); base*=.93+.13*h1(i+3.); float fug=strek(d,.0045,el); tn=(d2.x<d2.y?vec2(g.x<p*.5?-1.:1.,0.):vec2(0.,g.y<p*.5?-1.:1.))*smoothstep(.014,.005,d)*.35*far; base*=1.-.45*fug; ru=mix(ru,.9,fug); lay=4.; sz=1.7; br=.34; nr=.0; fr=i*.37; }
      else { vec2 g=mod(q,p), d2=min(g,p-g); float d=min(d2.x,d2.y), far=smoothstep(p*.4,p*.05,el); base*=mix(1.,.5,strek(d-.012,.007,el)*far)*(1.-.06*step(.014,d)); float hu=texture2D(uNoise,q*3.).a; base*=1.-.16*step(.86,hu)*far*step(.02,d); }
      if(ax==1){ T=vec3(1.,0.,0.); B=vec3(0.,0.,1.); } else { T=normalize(vec3(N.z,0.,-N.x)); B=vec3(0.,1.,0.); }
    }
    if(lay>=0.){ vec4 t=texture(uTex,vec3(q/sz+fr,lay)); float L=(t.r-.5)*br*2.; base*=max(1.+L*.9,.1); base=mix(base,vec3(dot(base,vec3(.3,.59,.11))),clamp((.5-t.a)*gra*2.,0.,.6));
      if(id==7&&e>2.){ float sp=e*.02, u=mod(vUv.x,sp*2.); base=mix(base,uC3*max(1.+L*.9,.1),smoothstep(sp-.004,sp+.004,u)*step(u,sp*2.-.002)); }
      if(id==8||id==15){ float sp=texture2D(uNoise,vec2(q.x*5.5,q.y*.16)+fr).r; base*=1.-.4*smoothstep(.62,.74,sp); base*=.85+.3*texture2D(uNoise,q*vec2(.7,.12)+fr.yx).g; }
      if(id==9){ float v=texture2D(uNoise,q*.35+fr).r*1.6+texture2D(uNoise,q*1.3).g*.5; base*=1.-.35*pow(1.-min(abs(fract(v*3.)-.5)*5.,1.),2.); }
      #if LV>0
      vec2 tm=(t.gb-.502)*2.*nr; tm.y=-tm.y; tn+=id==15?tm.yx:tm;
      #endif
      ru=clamp(ru-L*.12,.04,1.); }
    #if LV>0
    N=normalize(N+T*tn.x+B*tn.y);
    #endif
    if(id==21||id==22){ vec4 t=id==21?texture2D(uSkilt,vUv):texture2D(uVare,vUv); base=t.rgb*(id==22?vC:vec3(1.)); if(id==21) egen=1.12; }
    if(id==19){ vec3 n=normalize(vN), S=vec3(n.z,0.,-n.x); vec3 d=normalize(vec3(dot(V,S),V.y,max(-dot(V,n),.02))); float pl=abs(n.x)>.5?vP.z:vP.x; vec3 c=utsikt(d,vec2(pl,vP.y)); vec2 f=vUv; float is=texture2D(uNoise,vP.zy*vec2(.5)+vP.xy*.4).r; float kant=smoothstep(.16,0.,f.y-is*.13)+smoothstep(.09,0.,min(f.x,1.-f.x)-is*.05)*smoothstep(.6,.1,f.y); c=mix(c,mix(vec3(.85,.92,1.),vec3(.12,.15,.24),uNight)*(.5+.5*uDag),clamp(kant,0.,1.)*.75);
      float sn=0.; for(int k=0;k<2;k++){ float K=float(k)+1.; vec2 g=(vec2(d.x/d.z,d.y/d.z)*K*3.+vec2(pl*.3+sin(uT*.6+K)*.1,uT*(.35+.1*K))); vec2 i=floor(g); g=fract(g)-.5; vec2 o=vec2(h1(i+K),h1(i.yx+K*3.))-.5; sn+=smoothstep(.05,.02,length(g-o*.7))*.5; } c+=sn*mix(.55,.2,uNight);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return; }
    if(id==20){ // glassmaleri med blylister: en sol øverst, ruter under, og en kant rundt
      vec2 u=vUv, w=vec2(e*.02,vM.y*.04), m=(u-.5)*w; float el=max(fwidth(m.x),fwidth(m.y)); vec3 c; float bly=0.; vec2 kx=w*.5-abs(m); float kd=min(kx.x,kx.y); vec2 so=vec2(0.,w.y*.5-w.x*.62); float r=length(m-so), R=w.x*.36, an2=atan(m.x-so.x,m.y-so.y);
      vec3 A=vC; vec3 b1=A.brg, b2=A.gbr; vec2 dg=vec2(m.x+m.y*.5,m.x-m.y*.5)/(w.x*.36); vec2 di=floor(dg), df=abs(fract(dg)-.5); float hh=h1(di+floor(vP.z)); c=mix(A,hh<.3?b1:hh<.55?b2:vec3(.95,.8,.4),step(.25,hh)*.85); bly=max(bly,strek(.5-max(df.x,df.y),.028,el/w.x*2.8));
      if(r<R*1.18){ float s=floor(an2/6.2832*8.+.5); float hs=h1(vec2(s,2.)); c=r<R*.34?vec3(1.,.82,.35):mix(A*1.1,hs<.5?b2:vec3(1.,.75,.3),step(.3,hs)); if(r>R) c=vec3(.95,.25,.2); bly=max(max(strek(r-R*.34,.012,el),strek(r-R,.012,el)),strek(r-R*1.18,.014,el)); if(r>R*.34&&r<R) bly=max(bly,strek((fract(an2/6.2832*8.)-.5)*r*.785,.01,el)); }
      if(kd<.11){ c=mod(floor((kx.x<kx.y?m.y:m.x)/.17),2.)<.5?vec3(.2,.35,.85):vec3(.9,.7,.25); bly=max(strek(kd-.11,.01,el),strek(fract((kx.x<kx.y?m.y:m.x)/.17+.5)-.5,.05,el*6.)); }
      float vr=.75+.5*texture2D(uNoise,vP.zy*1.7).g; vec3 ly=mix(uHor*1.5+uSunCol*.35,vec3(.1,.13,.26)*1.3,uNight)*(.35+.65*uDag)+.05; c=pow(clamp(c,0.,1.),vec3(1.35))*vr*ly*1.25; c=mix(c,vec3(.02),bly); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return; }
    if(id==23){ vec2 g=vP.xz; float a=texture2D(uNoise,g*.12+uT*.012).b+texture2D(uNoise,g.yx*.21-uT*.017).b-1.; float b=texture2D(uNoise,g.yx*.1+.3-uT*.011).b+texture2D(uNoise,g*.23+uT*.013).b-1.; N=normalize(vec3(a*.35,1.,b*.35)); vec2 k=texture2D(uNoise,g*.14+uT*.01).rg-texture2D(uNoise,g*.17-uT*.012).gr; em=vec3(.5,.9,.95)*pow(1.-min(abs(k.x)*5.,1.),5.)*.22; base*=.9; }
    if(id==27){ vec2 g=abs(fract(vUv)-.5); float pu=.45+.55*sin(uT*2.6+h1(floor(vUv)+1.)*6.28); em=vC*(.25+.9*pu*pu)*smoothstep(.62,.1,length(g)); base=vec3(.05); if(max(g.x,g.y)>.47) em*=.05; }
    // Skygge i kroker, under møbler og bak ting
    vec3 S=P+G*.13; vec4 k=texture2D(uKart,S.xz/uRom.xy+.5); vec2 kv=uRom.xy*.5-abs(P.xz); float vis=1., hd=k.g*4.; bool fl=G.y>.7&&P.y<.06;
    float hj=(1.-exp(-kv.x/.32)*.3*step(abs(G.x),.7))*(1.-exp(-kv.y/.32)*.3*step(abs(G.z),.7))*(1.-exp(-max(uRom.z-P.y,0.)/.3)*.22*step(abs(G.y),.7)); if(!fl) hj*=1.-exp(-P.y/.16)*.34*step(abs(G.y),.7);
    if(fl){ ao=(1.-.8*k.r)*(1.-.5*k.b); vis=k.a; } else { float c=smoothstep(.02,.55,hd-P.y-.05); if(id==22) c*=.35; ao=1.-.52*c; if(G.y<-.5) ao*=.72; vis=1.-.35*c; }
    ao*=hj;
    #if LV==0
    if(!fl) vis=ao;
    #endif
    // Lampene
    vec3 lys=mix(uBakke,uSky,N.y*.5+.5)*.3183*ao, sp=vec3(0.), F0=mix(vec3(.04),base,me); float a2=max(ru*ru,.0025); a2*=a2; float nv=clamp(dot(N,-V),.02,1.);
    for(int i=0;i<NL;i++){ vec4 p=uLP[i], s=uLS[i]; vec3 c=uLC[i]; vec3 d=p.xyz-P; vec3 dd=d; dd.x+=clamp(-d.x,-s.x,s.x); dd.z+=clamp(-d.z,-s.y,s.y); if(s.w>1.5) dd.y+=clamp(-d.y,-s.z,s.z); float l=length(dd), n; vec3 L=dd/max(l,.05); n=max(dot(N,L)*.92+.08,0.); float at=1./pow(max(l,.95),1.1), a0=at;
      if(s.w>1.5) at*=max(L.x*-sign(-p.x)*1.+0.,0.)*1.4; else if(s.w>.5) at*=smoothstep(-.25,.5,L.y); vec3 E=c*at*.3183*vis; lys+=E*n; lys+=c*(G.y<-.5&&s.w<1.5?a0*.4:at*.13)*.3183*ao;
      #if LV>0
      vec3 H=normalize(L-V); float nh=clamp(dot(N,H),0.,1.), dn=nh*nh*(a2-1.)+1.; sp+=E*max(dot(N,L),0.)*min(a2/(dn*dn)*.25/max(nv,.25),6.)*(F0+(1.-F0)*pow(1.-clamp(dot(H,-V),0.,1.),5.))*mix(.5,1.,ru);
      #endif
    }
    vec3 c=base*(1.-me)*lys*egen+em;
    #if LV>0
    if(uSpeil>0.){ vec3 R=reflect(V,N); if(dot(R,G)<0.) R=reflect(R,G); vec3 F=F0+(max(vec3(1.-ru),F0)-F0)*pow(1.-nv,5.); float so=clamp(pow(nv+ao,2.)-1.+ao,0.,1.); c+=gjenskinn(P,R,ru)*F*so*mix(1.,.65,ru); } else c+=base*me*lys*.8;
    c+=sp;
    #else
    c+=base*me*lys*(.55+.75*pow(1.-nv,2.)+.5*max(N.y,0.));
    #endif
    if(id==24) c+=base*lys*.35*(1.-abs(dot(N,V)));
    c=clamp(c,0.,40.); // ett ugyldig punkt ville ellers spredt seg gjennom hele gjenskinnet
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Skygge for den som ikke er lastet ennå: grått, så alt har riktig form og farge fra første bilde.
function lagTex(n, d) { const t = new THREE.DataArrayTexture(d, n, n, LAG); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
export const klar = { overflater: null };
async function hent() {
  const n = quality().lv ? 512 : 256, P = n * n, d = new Uint8Array(P * 4 * LAG), img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'tekstur/inne.jpg'; }), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = n * 4; c.height = n;
  for (let r = 0; r < LAG; r++) { g.drawImage(img, 0, r * 512, 2048, 512, 0, 0, n * 4, n); const s = g.getImageData(0, 0, n * 4, n).data; for (let j = 0; j < 4; j++) for (let y = 0; y < n; y++) for (let x = 0, o = (r * P + y * n) * 4 + j, q = (y * n * 4 + j * n) * 4; x < n; x++) d[o + x * 4] = s[q + x * 4]; if (r % 4 === 3) await new Promise((f) => setTimeout(f)); }
  I.tex.value.dispose(); I.tex.value = engang(lagTex(n, d));
}
export function initInne() {
  I.tex.value = lagTex(4, new Uint8Array(4 * 4 * 4 * LAG).fill(128)); klar.overflater = hent().catch(() => {}); kart = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N); kart.magFilter = kart.minFilter = THREE.LinearFilter; kart.needsUpdate = true; I.kart.value = kart;
  const u = { uT: U.time, uNight: U.night, uCover: U.cover, uSunDir: U.sunDir, uSunCol: U.sunCol, uTop: U.top, uHor: U.hor, uNoise: U.noise, uTex: I.tex, uVare: I.vare, uSkilt: I.skilt, uKart: I.kart, uKube: I.kube, uRom: I.rom, uMidt: I.midt, uC2: I.c2, uC3: I.c3, uLP: I.lp, uLS: I.ls, uLC: I.lc, uSky: I.sky, uBakke: I.bakke, uSpeil: I.speil, uDag: I.dag, uUte: I.ute };
  mat = new THREE.ShaderMaterial({ uniforms: u, defines: { LV: quality().lv, NL: quality().lv ? 10 : 5 }, vertexShader: TEXV, fragmentShader: TEXF, vertexColors: false }); return mat;
}
// Følger kvaliteten. Kalles når et rom vises og for hvert bilde inne.
export function inneNiva() { const lv = quality().lv; if (mat.defines.LV !== lv) { mat.defines.LV = lv; mat.defines.NL = lv ? 10 : 5; mat.needsUpdate = true; } return lv; }
export const settKart = (d) => { kart.image.data.set(d); kart.needsUpdate = true; };

// Gjenskinnet: rommet uten folk tegnes én gang til en liten terning når man går inn.
let kam, egen;
export function speil(R, grp, x, y, z) {
  if (!quality().lv) { I.speil.value = 0; I.kube.value = cubeTom; return; }
  if (!kam) { const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); kam = new THREE.CubeCamera(0.1, 80, rt); egen = new THREE.Scene(); }
  const far = grp.parent, plass = far?.children.indexOf(grp), vis = grp.visible; I.speil.value = 0; I.kube.value = cubeTom; grp.visible = true; grp.removeFromParent(); egen.add(grp); kam.position.set(grp.position.x + x, y, z); kam.updateMatrixWorld(); const t = R.getRenderTarget(); kam.update(R, egen); R.setRenderTarget(t);
  egen.remove(grp); if (far) { grp.parent = far; far.children.splice(plass, 0, grp); } grp.visible = vis; I.kube.value = kam.renderTarget.texture; I.speil.value = 1; I.midt.value.set(x, y, z);
}

// ---------- De samme formene ute ----------
// Kulissene i bibelhistoriene, vaffelboden og rekvisittene i filmscenene bygges av Form også, men lyses av verdens egne lamper.
const UTEV = `attribute vec4 aM; varying vec3 vIP; varying vec3 vIN; flat varying vec4 vIM;`, UTEP = `precision highp sampler2DArray; uniform sampler2DArray uTex; uniform sampler2D uNoise; uniform float uT; varying vec3 vIP; varying vec3 vIN; flat varying vec4 vIM; vec3 iTn=vec3(0.);`;
export const uteMat = (o = {}, bakke = false) => { const m = new THREE.MeshStandardMaterial({ vertexColors: !bakke, roughness: 1, metalness: bakke ? 0 : 1, ...o }); m.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { uTex: I.tex, uNoise: U.noise, uT: U.time }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${UTEV}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n vIP=position; vIN=normal; vIM=aM;');
  if (bakke) s.vertexShader = s.vertexShader.replace('attribute vec4 aM;', 'const vec4 aM=vec4(4.,235.,0.,0.);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${UTEP}`).replace('#include <color_fragment>', bakke ? `{ vec2 q=vIP.xz; float a=texture2D(uNoise,q*.021).r, b=texture2D(uNoise,q*.13+.3).g, c=texture2D(uNoise,q*.9).r; vec4 t=texture(uTex,vec3(q/2.4,4.)), t2=texture(uTex,vec3(q.yx/.71+.3,3.)); diffuseColor.rgb*=(.72+.36*a)*(.86+.28*b)*(.9+.2*c)*(1.+(t.r-.5)*.9+(t2.r-.5)*1.1); float st=smoothstep(.8,.86,texture2D(uNoise,q*1.7).b); diffuseColor.rgb*=1.-.35*st; iTn=vec3(-(t.g-.502)*2.4-(t2.g-.502)*3.,0.,-(t.b-.502)*2.4-(t2.b-.502)*3.); }` : `int iId=int(vIM.x+.5); { vec3 c=vColor.rgb; c=c*(c*(c*.305306011+.682171111)+.012522878); vec3 an=abs(vIN); int gr=int(mod(vIM.w,4.)+.5); float fo=floor(vIM.w*.25); vec2 q; vec3 T, B; vec3 P=vIP;
    if(an.y>an.x&&an.y>an.z){ if(gr==0){ q=P.zx; T=vec3(0.,0.,1.); B=vec3(1.,0.,0.); } else { q=P.xz; T=vec3(1.,0.,0.); B=vec3(0.,0.,1.); } } else if(an.x>an.z){ if(gr==2){ q=P.yz; T=vec3(0.,1.,0.); B=vec3(0.,0.,1.); } else { q=P.zy; T=vec3(0.,0.,1.); B=vec3(0.,1.,0.); } } else { if(gr==0){ q=P.yx; T=vec3(0.,1.,0.); B=vec3(1.,0.,0.); } else { q=P.xy; T=vec3(1.,0.,0.); B=vec3(0.,1.,0.); } }
    float lay=-1., sz=1., br=1., nr=1.; vec2 fr=vec2(0.); if(iId==1||iId==8||iId==15){ lay=1.; sz=1.1; br=.9; nr=1.6; fr=vec2(fo*.137,fo*.311); c*=.9+.2*fract(fo*.37); } else if(iId==2||iId==12){ lay=2.; sz=.45; br=2.; nr=1.8; } else if(iId==3){ lay=3.; sz=.6; br=1.5; nr=1.7; } else if(iId==4||iId==9||iId==26){ lay=4.; sz=iId==26?.22:2.; br=iId==26?1.:.7; nr=2.4; } else if(iId==5){ lay=5.; sz=.55; br=.8; } else if(iId==6){ lay=6.; sz=2.6; br=1.1; nr=1.6; }
    if(lay>=0.){ vec4 t=texture(uTex,vec3(q/sz+fr,lay)); c*=max(1.+(t.r-.5)*br*1.8,.1); vec2 tm=(t.gb-.502)*2.*nr; iTn=T*tm.x-B*tm.y; }
    if(iId==4||iId==6||iId==2) c*=.8+.4*texture2D(uNoise,P.xz*.19+P.yy*vec2(.23,.31)).r;
    if(iId==23){ vec2 g=P.xz+P.yy*.7; float a=texture2D(uNoise,g*.11+uT*.012).b+texture2D(uNoise,g.yx*.23-uT*.02).b-1., b=texture2D(uNoise,g.yx*.09-uT*.011).b+texture2D(uNoise,g*.21+uT*.015).b-1.; iTn=vec3(a,0.,b)*.6; float k=texture2D(uNoise,g*.14+uT*.01).r-texture2D(uNoise,g*.17-uT*.012).g; c*=.85+.4*a; c+=vec3(.5,.8,.85)*pow(max(1.-abs(k)*5.,0.),5.)*.18; }
    diffuseColor.rgb*=c; }`)
    .replace('#include <roughnessmap_fragment>', bakke ? 'float roughnessFactor=.95;' : 'float roughnessFactor=max(vIM.y/255.,.08);').replace('#include <metalnessmap_fragment>', bakke ? 'float metalnessFactor=0.;' : 'float metalnessFactor=vIM.z/255.*.45;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(iTn,0.)).xyz);').replace('#include <emissivemap_fragment>', bakke ? '' : '#include <emissivemap_fragment>\n if(iId==18){ totalEmissiveRadiance+=diffuseColor.rgb*1.5; diffuseColor.rgb*=.0; } else if(iId==24||iId==2) totalEmissiveRadiance+=diffuseColor.rgb*(iId==24?.22:.06);');
}; m.customProgramCacheKey = () => 'inne-ute' + bakke; return m; };
let ute; export const uteMaterial = () => (ute ||= uteMat({ side: THREE.FrontSide }));
