import * as THREE from 'three';
import { G, clamp, rng } from './util.js';
import { Geo, canvasTex } from './gfx.js';
import { addBoxCollider } from './world.js';
import { nyttDyr, fjernDyr, enkel } from './dyr.js';

// Byggesett for rommene i rooms.js. Alt måles fra midten av rommet: døra er på +z,
// og r (0–3) er hvilken vei noe vender: 0 mot døra, 1 mot +x, 2 bort fra døra, 3 mot −x.
// Hvert rom blir fem tegnekall: møbler, lys, vinduer, skygger og skilt.
const turn = (r, a, b) => (r === 0 ? [a, b] : r === 1 ? [b, -a] : r === 2 ? [-a, -b] : [-b, a]);
export const INSET = 0.3; // usynlig avstand til veggen, så kameraet aldri stikker gjennom
const SIZE = 1024; let atlas, mats;

export function initKit() {
  atlas = canvasTex(SIZE, SIZE, () => {});
  const soft = canvasTex(64, 64, (c, w) => { const im = c.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const f = (v) => clamp((1 - Math.abs((v + 0.5) / w - 0.5) * 2) * 2.4, 0, 1), a = f(x) * f(y); im.data[(y * w + x) * 4 + 3] = 255 * a * a * (3 - 2 * a); } c.putImageData(im, 0, 0); });
  mats = {
    main: new THREE.MeshLambertMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), pane: new THREE.MeshBasicMaterial({ vertexColors: true }),
    sign: new THREE.MeshLambertMaterial({ map: atlas, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.28 }),
    shade: new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0.5 }),
  };
  return mats;
}
// Himmelen utenfor vinduene følger klokka.
export function daylight() { const h = G.hour, day = clamp(Math.min(h - 5, 22 - h) / 2, 0, 1); mats.pane.color.setRGB(0.12 + day * 0.88, 0.16 + day * 0.84, 0.32 + day * 0.68); }

// ---------- Skilt og bilder ----------
export function lettering(c, w, h, text, sub, bg, fg) {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  const put = (t, y, s, f) => { c.font = f(s); const m = c.measureText(t).width; if (m > w * 0.92) c.font = f((s * w * 0.92) / m); c.fillText(t, w / 2, y); };
  const lines = text.split('|'), top = h * (sub ? 0.68 : 1), lh = top / lines.length; lines.forEach((t, i) => put(t, lh * (i + 0.54), lh * 0.76, (s) => `${s}px Anton`)); if (sub) put(sub, h * 0.81, h * 0.25, (s) => `700 ${s}px "Barlow Condensed"`);
}
const hill = (c, w, h, y, a, col, s) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= 20; i++) c.lineTo((i / 20) * w, h * (y - Math.abs(Math.sin(i * 0.55 + s)) * a - Math.sin(i * 1.7 + s) * a * 0.15)); c.lineTo(w, h); c.fill(); };
const sky = (c, w, h, a, b) => { const g = c.createLinearGradient(0, 0, 0, h * 0.7); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); };
const oval = (c, x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
export const ART = {
  fjord: (c, w, h) => { sky(c, w, h, '#6fa8d8', '#fbe3c0'); hill(c, w, h, 0.62, 0.34, '#7a8fae', 1); hill(c, w, h, 0.66, 0.2, '#4f6f62', 3); c.fillStyle = '#3f7fa0'; c.fillRect(0, h * 0.68, w, h); c.fillStyle = '#b8322a'; c.fillRect(w * 0.2, h * 0.6, w * 0.12, h * 0.1); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * 0.62, h * 0.8); c.lineTo(w * 0.62, h * 0.55); c.lineTo(w * 0.74, h * 0.8); c.fill(); },
  elg: (c, w, h) => { sky(c, w, h, '#7a3a5a', '#ffb050'); oval(c, w * 0.66, h * 0.5, h * 0.16, h * 0.16, '#ffe08a'); hill(c, w, h, 0.72, 0.14, '#5a3a4a', 2); c.fillStyle = '#1e1418'; const b = (x, y, a, e) => c.fillRect(w * x, h * y, w * a, h * e); b(0.26, 0.44, 0.3, 0.2); b(0.28, 0.6, 0.035, 0.28); b(0.35, 0.6, 0.035, 0.28); b(0.46, 0.6, 0.035, 0.28); b(0.52, 0.6, 0.035, 0.28); b(0.52, 0.32, 0.07, 0.2); b(0.56, 0.32, 0.12, 0.09); b(0.46, 0.2, 0.2, 0.05); for (const x of [0.46, 0.51, 0.56, 0.61, 0.645]) b(x, 0.13, 0.016, 0.1); c.fillStyle = '#2a1c20'; c.fillRect(0, h * 0.87, w, h); },
  sau: (c, w, h) => { sky(c, w, h, '#a8d0e8', '#eef4e0'); hill(c, w, h, 0.72, 0.22, '#7aa860', 2); for (let i = 0; i < 6; i++) { const x = w * (0.12 + i * 0.155), y = h * (0.74 + (i % 2) * 0.12), s = h * 0.075; c.fillStyle = '#222'; c.fillRect(x - s * 0.5, y, s * 0.2, s * 1.5); c.fillRect(x + s * 0.4, y, s * 0.2, s * 1.5); oval(c, x, y, s * 1.2, s * 0.85, i === 4 ? '#3a3236' : '#fff'); oval(c, x + s * 1.1, y - s * 0.4, s * 0.45, s * 0.4, '#2a2226'); } },
  hjerte: (c, w, h) => { c.fillStyle = '#f7f1e2'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8322a'; const s = w / 22; [[7, 3], [8, 3], [13, 3], [14, 3], ...[4, 5].flatMap((y) => [6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((x) => [x, y])), ...[7, 8, 9, 10, 11, 12, 13, 14].map((x) => [x, 6]), ...[8, 9, 10, 11, 12, 13].map((x) => [x, 7]), ...[9, 10, 11, 12].map((x) => [x, 8]), [10, 9], [11, 9]].forEach(([x, y]) => c.fillRect(x * s, y * s, s * 0.85, s * 0.85)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${h * 0.15}px "Barlow Condensed"`; c.fillText('BORTE BRA,', w / 2, h * 0.68, w * 0.86); c.fillText('KIRKEKAFFE BEST', w / 2, h * 0.84, w * 0.86); },
  portrett: (shirt, hair, bg = '#5a6a78') => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); oval(c, w / 2, h * 1.02, w * 0.4, h * 0.36, shirt); oval(c, w / 2, h * 0.4, w * 0.24, h * 0.24, hair); oval(c, w / 2, h * 0.46, w * 0.19, h * 0.21, '#e3ab82'); for (const s of [-1, 1]) oval(c, w * (0.5 + s * 0.08), h * 0.44, w * 0.022, h * 0.022, '#222'); c.strokeStyle = '#8f3f3c'; c.lineWidth = w * 0.02; c.beginPath(); c.arc(w / 2, h * 0.5, w * 0.08, 0.4, 2.7); c.stroke(); },
  klokke: (g, w) => { g.fillStyle = '#5b3a22'; g.fillRect(0, 0, w, w); g.fillStyle = '#fbf4e0'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.46, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = w * 0.05; g.beginPath(); g.moveTo(w / 2, w * 0.2); g.lineTo(w / 2, w / 2); g.lineTo(w * 0.7, w * 0.6); g.stroke(); },
  mammon: (c, w, h) => { ART.portrett('#d4a017', '#1c1614', '#2a1a3a')(c, w, h); c.fillStyle = '#111'; c.fillRect(w * 0.33, h * 0.4, w * 0.34, h * 0.075); c.fillStyle = '#fff'; c.fillRect(w * 0.44, h * 0.78, w * 0.12, h * 0.22); c.fillStyle = '#8a1f2a'; c.fillRect(w * 0.48, h * 0.8, w * 0.04, h * 0.2); },
  abstrakt: (c, w, h) => { c.fillStyle = '#efe6d2'; c.fillRect(0, 0, w, h); [['#d8336f', 0.3, 0.4, 0.2], ['#ffc04d', 0.55, 0.6, 0.26], ['#2fa39a', 0.72, 0.32, 0.15], ['#1f3557', 0.4, 0.75, 0.1]].forEach(([k, x, y, r]) => { c.globalAlpha = 0.85; oval(c, w * x, h * y, h * r, h * r, k); c.globalAlpha = 1; }); },
  barn: (n) => (c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.lineWidth = w * 0.025; c.lineCap = 'round'; const L = (k, ...p) => { c.strokeStyle = k; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(w * x, h * y) : c.moveTo(w * x, h * y))); c.stroke(); }; oval(c, w * 0.85, h * 0.15, w * 0.1, w * 0.1, '#ffc820'); L('#3f9a55', [0, 0.92], [1, 0.9]); if (n === 0) { L('#c0392b', [0.2, 0.9], [0.2, 0.55], [0.45, 0.3], [0.7, 0.55], [0.7, 0.9]); L('#c0392b', [0.45, 0.3], [0.45, 0.06]); L('#c0392b', [0.36, 0.14], [0.54, 0.14]); } else if (n === 1) { L('#8a5a36', [0.08, 0.6], [0.2, 0.82], [0.8, 0.82], [0.92, 0.6], [0.08, 0.6]); L('#8a5a36', [0.35, 0.6], [0.35, 0.4], [0.65, 0.4], [0.65, 0.6]); L('#2d6a8f', [0, 0.86], [0.25, 0.8], [0.5, 0.88], [0.75, 0.8], [1, 0.86]); } else for (const [x, k, s] of [[0.2, '#d8336f', 1], [0.45, '#2d6a8f', 1.15], [0.7, '#e0a83a', 0.7]]) { L(k, [x, 0.9], [x, 0.9 - 0.36 * s]); L(k, [x - 0.09, 0.9 - 0.25 * s], [x + 0.09, 0.9 - 0.25 * s]); oval(c, w * x, h * (0.84 - 0.36 * s), w * 0.055, w * 0.055, k); } },
  plakat: (t, bg, fg, a) => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); oval(c, w / 2, h * 0.36, w * 0.34, w * 0.34, a); oval(c, w / 2, h * 0.36, w * 0.2, w * 0.2, bg); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = t.split('|'); L.forEach((q, i) => { c.font = `${h * (0.36 / L.length) * 0.8}px Anton`; c.fillText(q, w / 2, h * (0.62 + (0.36 * (i + 0.5)) / L.length), w * 0.88); }); },
};

// ---------- Selve rommet ----------
const steps = (L, extra = []) => { const a = [0, 0.18, 0.5, 1.1]; const s = new Set([L / 2, ...extra]); for (const v of a) if (v < L / 2) { s.add(v); s.add(L - v); } return [...s].sort((p, q) => p - q); };
const edge = (d, k, w) => k * Math.exp(-d / w);
const mix = (a, b, t) => { const A = new THREE.Color(a), B = new THREE.Color(b); return A.lerp(B, t).getHex(); };
function sheet(g, P, us, vs, col, shade) {
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
    const q = [[us[i], vs[j]], [us[i + 1], vs[j]], [us[i + 1], vs[j + 1]], [us[i], vs[j + 1]]]; g.quad(...q.map((p) => P(...p)), col(i, j, (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2));
    const n = g.c.length - 12; for (let k = 0; k < 4; k++) { const f = shade(...q[k]); for (let m = 0; m < 3; m++) g.c[n + k * 3 + m] *= f; }
  }
}

export function buildRoom(r, S) {
  const { W, D, H, x: X } = r, g = new Geo(), n = new Geo(), pane = new Geo(), sh = new Geo(), sg = new Geo(), R = rng(S.seed || r.x); const signs = []; let ax = 0, ay = 0, row = 0;
  const wall = S.wall, fl = S.floor, k = { g, n, W, D, H, r, R };
  // En lokal arbeidsflate på (x, z) som vender mot r
  const at = (x, z, f = 0) => {
    const o = {}, p = (a, b) => { const q = turn(f, a, b); return [x + q[0], z + q[1]]; };
    const box = (G2) => (a, y, b, w, h, d, c, e) => { const q = p(a, b); G2.box(q[0], y, q[1], f % 2 ? d : w, h, f % 2 ? w : d, c, e); return o; };
    o.box = box(g); o.glow = box(n); o.pos = p; o.f = f;
    o.cyl = (a, y, b, r0, r1, h, c, seg = 10) => { const q = p(a, b); g.cyl(q[0], y, q[1], r0, r1, h, seg, c); return o; };
    o.bulb = (a, y, b, r0, r1, h, c, seg = 8) => { const q = p(a, b); n.cyl(q[0], y, q[1], r0, r1, h, seg, c); return o; };
    o.ball = (a, y, b, s, c, sy = 1) => { const q = p(a, b); for (let i = 0; i < 4; i++) { const t = (v) => (v / 4) * Math.PI, e = i; g.cyl(q[0], y - Math.cos(t(e)) * s * sy, q[1], Math.max(0.002, Math.sin(t(e)) * s), Math.max(0.002, Math.sin(t(e + 1)) * s), (Math.cos(t(e)) - Math.cos(t(e + 1))) * s * sy, 9, c); } return o; };
    o.shadow = (a, b, w, d, m = 0.35) => { const q = p(a, b), e = (f % 2 ? d : w) / 2 + m, i = (f % 2 ? w : d) / 2 + m; sh.quad([q[0] - e, 0.036, q[1] + i], [q[0] + e, 0.036, q[1] + i], [q[0] + e, 0.036, q[1] - i], [q[0] - e, 0.036, q[1] - i], 0); return o; };
    o.block = (a, b, w, d, h) => { const q = p(a, b); addBoxCollider(X + q[0], q[1], f % 2 ? d : w, f % 2 ? w : d, h); return o; };
    o.solid = (a, b, w, d, h, c, y = 0) => o.box(a, y, b, w, h, d, c).block(a, b, w, d, y + h).shadow(a, b, w, d);
    o.sign = (a, y, b, w, h, draw, res = 120) => {
      const pw = Math.min(SIZE - 8, Math.round(w * res)), ph = Math.round((pw * h) / w); if (ax + pw + 8 > SIZE) { ax = 0; ay += row; row = 0; } if (ay + ph + 8 > SIZE) { console.warn(`${r.id}: fullt skiltark`); return o; }
      const u = ax + 4, v = ay + 4; ax += pw + 8; row = Math.max(row, ph + 8); signs.push([u, v, pw, ph, draw]); const P = (l, t) => { const q = p(a + l, b); return [q[0], y + t, q[1]]; };
      sg.quad(P(-w / 2, 0), P(w / 2, 0), P(w / 2, h), P(-w / 2, h), 0xffffff, [(u + 0.5) / SIZE, 1 - (v + ph - 0.5) / SIZE, (u + pw - 0.5) / SIZE, 1 - (v + 0.5) / SIZE]); return o;
    };
    o.text = (a, y, b, w, h, t, sub, bg, fg, res) => o.sign(a, y, b, w, h, (c, p2, p3) => lettering(c, p2, p3, t, sub, bg, fg), res);
    o.frame = (y, w, h, draw, c = 0x6b4428, a = 0, res = 110) => o.box(a, y - 0.05, 0.03, w + 0.1, h + 0.1, 0.05, c).sign(a, y, 0.062, w, h, draw, res);
    o.seat = (a, b, tag = '') => { const q = p(a, b); r.seatList.push({ x: X + q[0], z: q[1], h: (f * Math.PI) / 2, tag }); return o; };
    return o;
  };
  const on = (f, u = 0) => at(...(f === 0 ? [u, -D / 2] : f === 1 ? [-W / 2, u] : f === 2 ? [u, D / 2] : [W / 2, u]), f);
  k.at = at; k.on = on; k.solid = (x, z, w, d, h, c, y) => at(x, z).solid(0, 0, w, d, h, c, y);
  k.point = (x, z, label, fn, rad = 1.6, menu = false) => r.pointList.push({ x: X + x, z, r: rad, label, fn, menu });
  k.menu = (x, z, title, list, rad = 1.6) => k.point(x, z, title, list, rad, true); // flere knapper, se choose() i hud.js

  // Vegger, gulv og tak med mørkere kroker, så rommet får dybde
  for (let f = 0; f < 4; f++) {
    const L = f % 2 ? D : W, o = on(f), P = (u, v) => { const q = o.pos(u - L / 2, 0); return [q[0], v, q[1]]; }, c = { ...wall, ...(wall['f' + f] || {}) };
    const w2 = c.stripe ? 0.5 : 0, us = w2 ? [...new Set([...steps(L), ...Array.from({ length: Math.floor(L / w2) }, (_, i) => (i + 1) * w2)])].sort((a, b) => a - b) : steps(L), sill = c.low ? c.sill || 1 : 0, vs = steps(H, sill ? [sill] : []);
    sheet(g, P, us, vs, (i, j, u, v) => (v < sill ? c.low : w2 && Math.floor(u / w2) % 2 ? c.stripe : c.c), (u, v) => 1 - edge(Math.min(u, L - u), 0.24, 0.5) - edge(v, 0.24, 0.35) - edge(H - v, 0.14, 0.6));
    if (c.lines) { const lh = c.lines === true ? H : c.lines, st = c.gap || 0.6; for (let u = st; u < L - 0.1; u += st) o.box(u - L / 2, 0.15, 0.002, 0.025, lh - 0.15, 0.012, mix(lh < H ? c.low : c.c, 0x000000, 0.35)); }
    if (c.logs) for (let v = c.logs; v < H - 0.1; v += c.logs) o.box(0, v, 0.004, L, 0.035, 0.02, mix(c.c, 0x000000, 0.45)); if (sill) o.box(0, sill, 0.02, L, 0.07, 0.06, c.rail ?? wall.trim ?? 0xf2ece0);
    o.box(0, 0, 0.02, L, 0.16, 0.05, wall.trim ?? 0xf2ece0); if (wall.crown) o.box(0, H - 0.16, 0.04, L, 0.16, 0.1, wall.crown);
    const q = o.pos(0, INSET - 1.5); addBoxCollider(X + q[0], q[1], f % 2 ? 3 : L + 6, f % 2 ? L + 6 : 3);
  }
  const fshade = (u, v) => 1 - edge(Math.min(u, W - u), 0.25, 0.6) - edge(Math.min(v, D - v), 0.25, 0.6), FP = (y) => (u, v) => [u - W / 2, y, D / 2 - v];
  sheet(g, FP(-0.015), [0, W], [0, D], () => mix(fl.c, 0, 0.3), () => 1); // tetter fugene mellom bordene
  if (fl.plank) { const pw = fl.plank, m = Math.round(W / pw); for (let i = 0; i < m; i++) { const j = 1 + R() * (D - 2), a = [mix(fl.c, 0x000000, R() * 0.13), mix(fl.c, 0xffffff, R() * 0.06)]; sheet(g, FP(0), [(i / m) * W, ((i + 1) / m) * W], steps(D, [j]), (q, w, u, v) => a[v < j ? 0 : 1], fshade); } } else if (fl.tile) { const s = fl.tile, U = (L) => { const m = Math.max(1, Math.round(L / s)); return Array.from({ length: m + 1 }, (_, i) => (i / m) * L); }; sheet(g, FP(0), U(W), U(D), (i, j) => ((i + j) % 2 ? fl.c2 ?? fl.c : fl.c), fshade); } else sheet(g, FP(0), steps(W), steps(D), () => fl.c, fshade);
  sheet(g, (u, v) => [u - W / 2, H, v - D / 2], steps(W), steps(D), () => S.ceil ?? 0xe9e2d4, (u, v) => 0.95 - edge(Math.min(u, W - u, v, D - v), 0.2, 0.7));
  // Døra ut
  on(2).box(0, 0, 0.03, 1.9, 2.55, 0.1, wall.trim ?? 0xf2ece0).box(0, 0, 0.07, 1.5, 2.35, 0.08, S.door ?? 0x5b3a22).box(-0.55, 1.05, 0.14, 0.08, 0.14, 0.08, 0xd9b45a).glow(0, 2.66, 0.06, 0.86, 0.32, 0.08, 0x1f9a55).text(0, 2.69, 0.11, 0.8, 0.26, 'UT', '', '#1f9a55', '#ffffff'); at(0, D / 2 - 0.9).box(0, 0, 0, 1.7, 0.02, 1, S.mat ?? 0x4a4440);

  // ---------- Møbler ----------
  k.rug = (x, z, w, d, c, c2 = c, f = 0) => { const o = at(x, z, f); o.box(0, 0, 0, w, 0.018, d, c).box(0, 0, 0, w - 0.35, 0.024, d - 0.35, c2).box(0, 0, 0, w - 0.55, 0.028, d - 0.55, c); return o; };
  k.disc = (x, z, r0, c, c2) => { g.cyl(x, 0, z, r0, r0, 0.018, 24, c); if (c2 !== undefined) g.cyl(x, 0, z, r0 * 0.72, r0 * 0.72, 0.025, 24, c2); };
  k.table = (x, z, w, d, h = 0.75, c = 0x9a7048, f = 0) => { const o = at(x, z, f); o.box(0, h - 0.07, 0, w, 0.07, d, c); for (const a of [-1, 1]) for (const b of [-1, 1]) o.box(a * (w / 2 - 0.08), 0, b * (d / 2 - 0.08), 0.08, h - 0.07, 0.08, mix(c, 0, 0.25)); return o.block(0, 0, w, d, h).shadow(0, 0, w, d, 0.25); };
  k.round = (x, z, r0, h = 0.75, c = 0x9a7048) => { const o = at(x, z); return o.cyl(0, h - 0.06, 0, r0, r0, 0.06, c, 18).cyl(0, 0, 0, 0.07, 0.07, h - 0.06, mix(c, 0, 0.3), 8).cyl(0, 0, 0, r0 * 0.5, r0 * 0.5, 0.05, mix(c, 0, 0.3), 14).block(0, 0, r0 * 1.7, r0 * 1.7, h).shadow(0, 0, r0 * 2, r0 * 2, 0.2); };
  k.chair = (x, z, f, c = 0x8a5a36, pad = c, tag) => { const o = at(x, z, f); o.box(0, 0.4, 0, 0.46, 0.06, 0.46, pad).box(0, 0.46, -0.21, 0.46, 0.5, 0.05, c); for (const a of [-1, 1]) for (const b of [-1, 1]) o.box(a * 0.2, 0, b * 0.2, 0.05, 0.4, 0.05, c); return o.block(0, 0, 0.46, 0.46, 0.45).shadow(0, 0, 0.46, 0.46, 0.15).seat(0, 0.02, tag); };
  k.sofa = (x, z, f, c, w = 2.4, tag) => { const o = at(x, z, f), dk = mix(c, 0, 0.18), lt = mix(c, 0xffffff, 0.07); o.box(0, 0.1, 0, w, 0.24, 0.95, dk).box(0, 0.34, -0.36, w, 0.56, 0.24, c); for (const s of [-1, 1]) o.box(s * (w / 2 - 0.1), 0.1, 0, 0.22, 0.56, 0.95, c); const m = Math.max(1, Math.round((w - 0.44) / 0.75)), cw = (w - 0.44) / m; for (let i = 0; i < m; i++) { const a = (i - (m - 1) / 2) * cw; o.box(a, 0.34, 0.1, cw - 0.03, 0.14, 0.72, lt).seat(a, 0.06, tag); } return o.block(0, 0, w, 0.95, 0.9).shadow(0, 0, w, 0.95); };
  k.books = (o, a, y, b, w, h = 0.3) => { const C = [0x8a1f2a, 0x1f3557, 0x2f6e4a, 0xc9a04a, 0x5a3a6a, 0xd8cfb8, 0x33373c]; let u = -w / 2; while (u < w / 2 - 0.09) { const t = 0.05 + R() * 0.06; if (R() > 0.1) o.box(a + u + t / 2, y, b, t * 0.92, h * (0.7 + R() * 0.3), 0.18, C[(R() * 7) | 0]); u += t; } };
  k.shelf = (f, u, w, h, c = 0x8a5a36, fill = true, dp = 0.36) => { const o = on(f, u), dk = mix(c, 0, 0.4), m = Math.round(h / 0.42); o.box(0, 0, 0.03, w, h, 0.04, dk); for (const s of [-1, 1]) o.box(s * (w / 2 - 0.025), 0, dp / 2, 0.05, h, dp, c); for (let i = 0; i <= m; i++) { const y = (i / m) * (h - 0.04); o.box(0, y, dp / 2, w, 0.04, dp, c); if (fill && i < m) k.books(o, 0, y + 0.04, dp / 2, w - 0.14); } return o.block(0, dp / 2, w, dp, h).shadow(0, dp / 2, w, dp); };
  k.window = (f, u, o2 = {}) => { const { w = 1.5, h = 1.5, y = 1.1, c = 0xbfe2ff, cur, frame = 0xffffff, bars = 1 } = o2, o = on(f, u); (r.winList ||= []).push({ f, u, w, h, y, c }); /* lysstrålene i fx.js */  o.box(0, y - 0.1, 0.02, w + 0.2, h + 0.2, 0.05, frame); const P = (a, t) => { const q = o.pos(a, 0.05); return [q[0], t, q[1]]; }; sheet(pane, P, [-w / 2, w / 2], [y, y + h * 0.45, y + h], (i, j) => (Array.isArray(c) ? c[j % c.length] : j ? c : mix(c, 0xf4efe0, 0.55)), () => 1); for (let i = 1; i <= bars; i++) o.box(-w / 2 + (i / (bars + 1)) * w, y, 0.06, 0.05, h, 0.03, frame); o.box(0, y + h * 0.55, 0.06, w, 0.05, 0.03, frame).box(0, y - 0.14, 0.12, w + 0.3, 0.05, 0.22, frame); if (cur !== undefined) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) o.box(s * (w / 2 + 0.06 - i * 0.09), y - 0.3, 0.12 + (i % 2) * 0.03, 0.085, h + 0.55, 0.05, i % 2 ? cur : mix(cur, 0, 0.12)); o.box(0, y + h + 0.24, 0.13, w + 0.6, 0.05, 0.06, 0x5b3a22); } return o; };
  k.pic = (f, u, y, w, h, draw, c, res) => on(f, u).frame(y, w, h, draw, c, 0, res);
  k.plant = (x, z, s = 1, pot = 0xb5653a, c = 0x3f8a4a) => { const o = at(x, z); o.cyl(0, 0, 0, 0.2 * s, 0.27 * s, 0.4 * s, pot).cyl(0, 0.38 * s, 0, 0.24 * s, 0.24 * s, 0.03, 0x3a2a1c); for (let i = 0; i < 9; i++) { const a = i * 2.4, t = (0.5 + (i % 3) * 0.25) * s, dx = Math.sin(a) * 0.42 * s, dz = Math.cos(a) * 0.42 * s, q = 0.09 * s; const A = [x + Math.cos(a) * q, 0.4 * s, z - Math.sin(a) * q], B = [x - Math.cos(a) * q, 0.4 * s, z + Math.sin(a) * q], T = [x + dx, 0.4 * s + t, z + dz], M = mix(c, i % 2 ? 0xffffff : 0, 0.1); g.tri(A, B, T, M); g.tri(B, A, T, M); } return o.block(0, 0, 0.5 * s, 0.5 * s, 0.8 * s).shadow(0, 0, 0.6 * s, 0.6 * s, 0.2); };
  k.lamp = (x, z, c = 0xe8d6b0, h = 1.55) => at(x, z).cyl(0, 0, 0, 0.17, 0.17, 0.04, 0x33302c).cyl(0, 0, 0, 0.02, 0.02, h, 0x33302c, 6).bulb(0, h - 0.12, 0, 0.25, 0.16, 0.34, c, 14).block(0, 0, 0.25, 0.25, h).shadow(0, 0, 0.3, 0.3, 0.15);
  k.pendant = (x, z, c = 0xd84a4a, y = H - 1.1, s = 0.32) => { if (H < 3.5) { y = Math.max(y, H - 0.5); s = Math.min(s, 0.28); } return at(x, z).cyl(0, y + 0.3, 0, 0.012, 0.012, H - y - 0.3, 0x222222, 5).cyl(0, y, 0, s, 0.06, 0.3, c, 16).bulb(0, y - 0.03, 0, s * 0.7, s * 0.7, 0.04, 0xfff0c8, 14); }; // i lave rom henger lampene over kamerahøyde
  k.panel = (x, z, w, d) => at(x, z).glow(0, H - 0.07, 0, w, 0.05, d, 0xfff8ea, { bottom: true }).box(0, H - 0.05, 0, w + 0.12, 0.05, d + 0.12, 0xb8bcc0, { bottom: true });
  k.tv = (f, u, y, w, c) => on(f, u).box(0, y, 0.06, w, w * 0.58, 0.07, 0x111114).glow(0, y + 0.04, 0.1, w - 0.08, w * 0.58 - 0.08, 0.01, c);
  k.bed = (x, z, f, c, w = 1.2) => at(x, z, f).solid(0, 0, w, 2.1, 0.32, 0x7a4c2c).box(0, 0.32, 0, w - 0.06, 0.2, 2.04, 0xf4f0e6).box(0, 0.36, 0.3, w + 0.02, 0.2, 1.45, c).box(0, 0.5, -0.76, w * 0.7, 0.12, 0.42, 0xffffff).box(0, 0, -1.05, w + 0.04, 0.95, 0.08, 0x7a4c2c);
  k.kitchen = (f, u, w, c = 0xe8e4da, top = 0x4a5058) => { const o = on(f, u), m = Math.round(w / 0.6); o.box(0, 0, 0.3, w, 0.86, 0.6, c).box(0, 0.86, 0.32, w + 0.04, 0.06, 0.66, top); for (let i = 0; i < m; i++) { const a = ((i + 0.5) / m - 0.5) * w; o.box(a, 0.12, 0.605, w / m - 0.05, 0.68, 0.02, mix(c, 0xffffff, 0.2)).box(a, 0.7, 0.63, 0.16, 0.03, 0.03, 0x8a8f94).box(a, 1.5, 0.17, w / m - 0.03, 0.72, 0.34, mix(c, 0xffffff, 0.12)).box(a, 1.56, 0.35, 0.12, 0.03, 0.03, 0x8a8f94); } o.box(-w / 4, 0.92, 0.32, 0.55, 0.015, 0.5, 0x17171a); for (const s of [-1, 1]) o.cyl(-w / 4 + s * 0.13, 0.93, 0.32, 0.1, 0.1, 0.012, 0x4a3030, 14); return o.block(0, 0.32, w, 0.66, 0.95).shadow(0, 0.32, w, 0.66); };
  k.fridge = (f, u, c = 0xf2f2f2) => on(f, u).solid(0, 0.35, 0.75, 0.7, 1.9, c).box(0, 1.3, 0.71, 0.73, 0.02, 0.02, 0x9a9ea4).box(0.28, 0.9, 0.73, 0.04, 0.3, 0.04, 0x9a9ea4).box(0.28, 1.4, 0.73, 0.04, 0.25, 0.04, 0x9a9ea4);
  k.fire = (f, u, c = 0x55504c) => { const o = on(f, u), P = o.pos(0, 0.62); r.fire = { x: X + P[0], z: P[1] }; return o.box(-0.75, 0, 0.35, 0.35, 1.2, 0.7, c).box(0.75, 0, 0.35, 0.35, 1.2, 0.7, c).box(0, 0.85, 0.35, 1.2, 0.35, 0.7, c).box(0, 0, 0.1, 1.2, 0.9, 0.1, 0x1a1614).box(0, 0, 0.4, 1.9, 0.1, 0.85, mix(c, 0, 0.25)).box(0, 1.2, 0.4, 2, 0.1, 0.85, 0x6b4428).box(0, 1.3, 0.3, 1.2, H - 1.3, 0.55, mix(c, 0xffffff, 0.06)).box(-0.1, 0.12, 0.42, 0.7, 0.13, 0.14, 0x5b3a22).box(0.1, 0.24, 0.36, 0.6, 0.12, 0.13, 0x4a2f1c).bulb(-0.18, 0.3, 0.42, 0.13, 0, 0.3, 0xff8a28, 6).bulb(0.05, 0.3, 0.4, 0.16, 0, 0.45, 0xffb040, 6).bulb(0.25, 0.3, 0.42, 0.11, 0, 0.26, 0xff7a20, 6).glow(0, 0.13, 0.3, 0.8, 0.05, 0.3, 0xd8481c).block(0, 0.4, 2, 0.85, 1.4).shadow(0, 0.4, 2, 0.9); };
  k.candle = (o, a, y, b, h = 0.35, c = 0xfff6e0) => o.cyl(a, y, b, 0.035, 0.035, h, c, 7).bulb(a, y + h, b, 0.03, 0, 0.1, 0xffc050, 6);
  // Dyrene (dyr.js) kommer inn når rommet vises, og går ut når det skjules. gammel er det enkle dyret, bare til nød.
  k.dyr = (art, x, y, z, f, gammel, o = {}) => (r.dyrListe ||= []).push(() => { const d = nyttDyr(art, { ...o, gammel: () => enkel(gammel) }); d.g.position.set(x, y, z); d.g.rotation.y = (f * Math.PI) / 2; return d; });
  k.cat = (x, y, z, f, c = 0x4a4650) => k.dyr('katt', x, y, z, f, (o) => o.ball(0, 0.14, 0, 0.2, c, 0.75).ball(0.02, 0.26, 0.2, 0.11, c).box(-0.04, 0.33, 0.2, 0.04, 0.08, 0.03, c).box(0.08, 0.33, 0.2, 0.04, 0.08, 0.03, c).box(0.16, 0.02, 0.1, 0.05, 0.05, 0.4, c), { hvile: true, tint: c === 0xc88a4a ? undefined : c });
  k.piano = (x, z, f, c = 0x1c1614) => { const o = at(x, z, f); o.box(0, 0, -0.1, 1.5, 1.25, 0.4, c).box(0, 0.62, 0.2, 1.5, 0.12, 0.32, c).box(0, 0.74, 0.22, 1.36, 0.03, 0.22, 0xf6f2e6); for (let i = 0; i < 20; i++) if (![2, 6, 9, 13, 16].includes(i)) o.box(-0.64 + i * 0.067, 0.77, 0.17, 0.035, 0.02, 0.12, 0x111111); for (const s of [-1, 1]) o.box(s * 0.68, 0, 0.3, 0.08, 0.62, 0.08, c); o.box(0, 0.98, 0.13, 0.5, 0.34, 0.02, 0xf8f4e8); return o.block(0, 0.02, 1.5, 0.7, 1.25).shadow(0, 0.02, 1.5, 0.7); };
  k.cross = (o, y, b, s, c, lit) => (lit ? o.glow : o.box)(0, y, b, s * 0.13, s, 0.1, c) && (lit ? o.glow : o.box)(0, y + s * 0.62, b, s * 0.58, s * 0.13, 0.1, c);
  // ---------- Butikk ----------
  const SETS = { tørr: [0xe0a83a, 0xc0392b, 0xf2ece0, 0x8a5a36, 0x3f7d58], frisk: [0x5aa84a, 0xe07a2a, 0xd84a4a, 0xf0d040, 0x7ab85a], kald: [0xf6f6f6, 0x6ab0e0, 0x2d6a8f, 0xffe08a, 0xe8f2f8], snop: [0xff5db1, 0xffc04d, 0x4fd8c4, 0xa98bff, 0xe84a4a], vask: [0x3a8ad8, 0xf2f2f2, 0x4fc8a8, 0xf0c030, 0x9a6ad8], bil: [0x2a2a30, 0xd02a2a, 0xf0c030, 0x3a6a9a, 0x9a9ea4] };
  k.goods = (o, a, y, b, w, h, set, dp = 0.3) => { const C = SETS[set] || set; let u = -w / 2; while (u < w / 2 - 0.15) { const t = 0.13 + R() * 0.12, m = 2 + ((R() * 3) | 0), c = C[(R() * C.length) | 0], hh = h * (0.55 + R() * 0.4), can = R() < 0.3; for (let i = 0; i < m && u < w / 2 - t; i++, u += t) { if (can) o.cyl(a + u + t / 2, y, b, t * 0.42, t * 0.42, hh * 0.8, c, 7); else { o.box(a + u + t / 2, y, b, t * 0.88, hh, dp, c); o.box(a + u + t / 2, y + hh * 0.35, b, t * 0.7, hh * 0.3, dp + 0.012, mix(c, 0xffffff, 0.65)); } } u += 0.03; } };
  k.gondola = (x, z, f, len, h, sets, c = 0xc8ccd0, tag = 0xffe08a) => { const o = at(x, z, f), m = Math.round(h / 0.45); o.box(0, 0, 0, len, h, 0.08, mix(c, 0, 0.12)); for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const y = 0.12 + (i / m) * (h - 0.05); o.box(0, y - 0.05, s * 0.24, len, 0.05, 0.42, c).box(0, y - 0.06, s * 0.455, len, 0.07, 0.015, tag); k.goods(o, 0, y, s * 0.24, len - 0.1, (h / m) * 0.82, sets[(i + (s > 0 ? 0 : 1)) % sets.length]); } o.box(0, 0, 0, len, 0.07, 0.9, mix(c, 0, 0.3)); for (const s of [-1, 1]) o.box(s * (len / 2 + 0.03), 0, 0, 0.06, h + 0.04, 0.96, c); return o.block(0, 0, len + 0.12, 0.96, h).shadow(0, 0, len, 0.96); };
  // Skilt på kortsiden av en hylle, vendt mot døra
  k.endcap = (x, z, h, t, sub, bg, fg) => at(x, z, 0).box(0, h + 0.02, 0, 0.96, 0.5, 0.05, 0x33373c).text(0, h + 0.05, 0.03, 0.9, 0.44, t, sub, bg, fg, 200).box(0, 0.35, 0.02, 0.86, h - 0.55, 0.04, 0xffffff);
  k.wallshelf = (f, u, w, h, sets, c = 0xc8ccd0, tag = 0xffe08a) => { const o = on(f, u), m = Math.round(h / 0.45); o.box(0, 0, 0.04, w, h, 0.05, mix(c, 0, 0.15)); for (let i = 0; i < m; i++) { const y = 0.12 + (i / m) * (h - 0.05); o.box(0, y - 0.05, 0.26, w, 0.05, 0.44, c).box(0, y - 0.06, 0.485, w, 0.07, 0.015, tag); k.goods(o, 0, y, 0.26, w - 0.1, (h / m) * 0.82, sets[i % sets.length]); } for (const s of [-1, 1]) o.box(s * w / 2, 0, 0.26, 0.05, h, 0.5, c); return o.block(0, 0.26, w, 0.5, h).shadow(0, 0.26, w, 0.5); };
  k.cooler = (f, u, w, sets = ['kald', 'snop'], c = 0x33373c) => { const o = on(f, u), m = Math.round(w / 0.9); o.box(0, 0, 0.35, w, 0.3, 0.7, c).box(0, 2, 0.35, w, 0.25, 0.7, c).glow(0, 0.3, 0.06, w, 1.7, 0.02, 0xcfeaf6).glow(0, 1.96, 0.62, w - 0.1, 0.03, 0.05, 0xffffff, { bottom: true }); for (let i = 0; i < 4; i++) { o.box(0, 0.3 + i * 0.42, 0.32, w, 0.03, 0.5, 0xe8eef2); k.goods(o, 0, 0.34 + i * 0.42, 0.36, w - 0.1, 0.34, sets[i % sets.length], 0.24); } for (let i = 0; i <= m; i++) o.box((i / m - 0.5) * w, 0.3, 0.66, 0.05, 1.7, 0.05, c); return o.block(0, 0.35, w, 0.7, 2.2).shadow(0, 0.35, w, 0.7); };
  // Kassa: kunden står foran (r peker mot kunden)
  k.till = (x, z, f, len, c, top = 0x2f3338, belt = true) => { const o = at(x, z, f); o.box(0, 0, 0, len, 0.88, 0.85, c).box(0, 0.88, 0, len + 0.08, 0.06, 0.95, top).box(0, 0, 0.4, len, 0.1, 0.1, 0x222222); if (belt) o.box(-len * 0.2, 0.94, 0.05, len * 0.52, 0.02, 0.6, 0x15151a); const a = len * 0.24; o.box(a, 0.94, -0.1, 0.42, 0.12, 0.4, 0x24272c).box(a, 1.06, -0.12, 0.05, 0.16, 0.05, 0x24272c).box(a, 1.2, -0.12, 0.42, 0.3, 0.05, 0x24272c).glow(a, 1.23, -0.15, 0.36, 0.24, 0.01, 0x8fd0ff).glow(a, 1.24, -0.09, 0.3, 0.12, 0.01, 0x9dffb0).box(a + 0.42, 0.94, 0.25, 0.14, 0.06, 0.2, 0x111114).glow(a + 0.42, 1.0, 0.2, 0.1, 0.005, 0.07, 0xbfe8ff); return o.block(0, 0, len, 0.95, 0.95).shadow(0, 0, len, 0.95); };
  k.counter = (x, z, f, len, c, top, h = 1.05) => at(x, z, f).solid(0, 0, len, 0.8, h - 0.06, c).box(0, h - 0.06, 0, len + 0.12, 0.06, 0.92, top).box(0, 0, 0.36, len + 0.02, 0.1, 0.1, mix(c, 0, 0.4));
  k.bell = (o, a, y, b) => o.cyl(a, y, b, 0.09, 0.04, 0.07, 0xe8c34a, 12).cyl(a, y + 0.07, b, 0.015, 0.015, 0.03, 0x333333, 5);

  S.build(k);
  const grp = new THREE.Group(), add = (q, m) => { if (!q.i.length) return; const e = new THREE.Mesh(q.build(), m); e.matrixAutoUpdate = false; grp.add(e); }; add(g, mats.main); add(n, mats.glow); add(pane, mats.pane); add(sg, mats.sign); add(sh, mats.shade); grp.position.set(X, 0, 0); G.scene.add(grp); r.quads = (g.i.length + n.i.length) / 6;
  r.show = () => { // skiltene deler ett ark, som males på nytt når noen kommer inn
    const c = atlas.image.getContext('2d'); c.clearRect(0, 0, SIZE, SIZE); for (const [x, y, w, h, draw] of signs) { c.save(); c.translate(x, y); c.beginPath(); c.rect(-3, -3, w + 6, h + 6); c.clip(); draw(c, w, h); c.restore(); } atlas.needsUpdate = true; daylight(); grp.visible = true; r.dyrene ||= (r.dyrListe || []).map((fn) => { const d = fn(); grp.add(d.g); return d; });
  };
  r.hide = () => { grp.visible = false; r.dyrene?.forEach(fjernDyr); r.dyrene = null; for (const e of grp.children) e.geometry.dispose(); };
  return grp;
}
