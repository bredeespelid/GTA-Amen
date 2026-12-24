import * as THREE from 'three';
// Formene til hode, skjegg, hår og munn. Alt er regnet ut fra den samme hodeflaten, så delene følger hverandre.
// Nullpunktet er midt i hodet. x er til siden, y er opp og z er fram. Mål i meter.
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, gs = (x, y) => Math.exp(-(x * x + y * y));
const W = 0.134, UP = 0.158, DN = 0.168;
export function skull(phi, th) {
  const Y = Math.sin(th), c = Math.cos(th), X = c * Math.sin(phi), Z = c * Math.cos(phi), low = sm(0.12, 1, -Y); let x = W * X * (1 - 0.24 * low), y = (Y > 0 ? UP : DN) * Y, z = (Z > 0 ? 0.14 : 0.15 * (1 - 0.3 * low)) * Z; if (Z > 0) z += 0.014 * low * Z;
  const a = Math.abs(x); x += Math.sign(x) * 0.005 * gs((a - 0.085) / 0.04, (y + 0.03) / 0.035);
  if (Z > 0) {
    const t = Math.min(1, Math.max(0, (0.03 - y) / 0.066)), wn = 0.0115 + 0.006 * t;
    z += -0.012 * gs((a - 0.053) / 0.027, (y - 0.018) / 0.019) + 0.004 * gs((a - 0.045) / 0.035, (y - 0.054) / 0.013) + 0.004 * gs((a - 0.07) / 0.028, (y + 0.032) / 0.024)
      + (0.007 + 0.025 * t ** 1.4) * Math.exp(-((x / wn) ** 2)) * sm(-0.056, -0.04, y) * sm(0.062, 0.02, y) + 0.008 * gs((a - 0.0145) / 0.0085, (y + 0.036) / 0.009)
      + 0.005 * gs(x / 0.036, (y + 0.074) / 0.02) - 0.004 * gs(x / 0.03, (y + 0.1) / 0.009) + 0.008 * gs(x / 0.028, (y + 0.127) / 0.02);
  }
  return [x, y, z];
}
// Hvor langt fram ansiktet når i et punkt
export function faceZ(x, y) { const th = Math.asin(y / (y > 0 ? UP : DN)), low = sm(0.12, 1, -Math.sin(th)); return skull(Math.asin(Math.min(1, x / (W * Math.cos(th) * (1 - 0.24 * low)))), th)[2]; }

// Rutenett rundt hodet, tettest foran der ansiktet er. fn gir punkt og farge.
function shell(nu, nv, fn, front = 0.62) {
  const P = [], C = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const s = (i / nu) * Math.PI * 2 - Math.PI, phi = s - front * Math.sin(s), v = j / nv, q = fn(phi, v); P.push(q[0], q[1], q[2]); C.push(...(q[3] || [1, 1, 1])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + ((i + 1) % nu), c = a + nu, d = b + nu; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const lat = (v) => { const s = Math.PI / 2 - v * Math.PI; return s - 0.26 * (Math.sin(2 * s + 0.5) + Math.sin(0.5)); };
export const headGeo = () => shell(46, 38, (phi, v) => {
  const p = skull(phi, lat(v)), a = Math.abs(p[0]), f = p[2] > 0 ? 1 : 0, red = f * (0.75 * gs((a - 0.07) / 0.026, (p[1] + 0.034) / 0.022) + 0.5 * gs(p[0] / 0.02, (p[1] + 0.03) / 0.014)), dark = f * (0.13 * gs((a - 0.053) / 0.03, (p[1] - 0.026) / 0.018) + 0.16 * gs(p[0] / 0.018, (p[1] + 0.05) / 0.006));
  return [...p, [1 - dark, 1 - 0.17 * red - dark, 1 - 0.19 * red - dark]];
});

// Skjegg: samme flate, litt utenpå huden der skjegget vokser, og under huden ellers.
export const beardGeo = (full = 1) => shell(46, 38, (phi, v) => {
  const th = lat(v), p = skull(phi, th), a = Math.abs(p[0]), side = sm(0.05, 0.115, a), top = -0.05 + side * 0.045 - 0.016 * gs((a - 0.055) / 0.022, 0), hole = gs(p[0] / 0.036, (p[1] + 0.078) / 0.0145), back = sm(1.75, 1.5, Math.abs(phi));
  let m = sm(top + 0.012, top - 0.012, p[1]) * back * sm(0.75, 0.25, hole); const n = Math.sin(phi * 34 + p[1] * 90) * 0.0011 + Math.sin(phi * 61 - p[1] * 190) * 0.0008, t = -0.006 + m * (0.0115 + full * 0.008 * sm(-0.09, -0.15, p[1]) + n), l = Math.hypot(...p);
  const s = 0.86 + n * 70 + 0.12 * sm(-0.16, -0.05, p[1]); return [p[0] * (1 + t / l), p[1] * (1 + t / l) - m * full * 0.008 * sm(-0.1, -0.16, p[1]), p[2] * (1 + t / l), [s, s, s]];
});

// Hår: en flate som begynner i issen, følger hodet og slutter ved hårfestet, eller henger videre ned.
// line: hårfestet foran, end: hvor langt ned det går på sidene og bak, thick: tykkelse
function hairGeo({ line = 0.085, ear = 0.0, end = -0.085, thick = 0.018, puff = 0.012, part = 0, sweep = 0, wave = 0, curl = 0, flare = 0 }) {
  return shell(48, 24, (phi, v) => {
    const f = Math.abs(phi), sd = Math.sign(phi) || 1; let low = f < 1.05 ? line - 0.018 * sm(0.45, 1.05, f) : f < 1.5 ? line - 0.018 + (ear - line + 0.018) * sm(1.05, 1.5, f) : ear + (end - ear) * sm(1.5, 1.95, f);
    if (sweep && f < 1.05) low += 0.007 * Math.sin(phi * 3.2 + 0.6) + 0.003 * Math.sin(phi * 11); if (part && f < 1.05) low += 0.012 * Math.exp(-(((phi - part * 0.35) / 0.22) ** 2)); if (end < -0.12) low = f < 0.95 ? low : f < 1.3 ? low + (end - low) * sm(0.95, 1.3, f) : end;
    const u = Math.min(1, v / 0.94), top = UP + thick, tipT = Math.asin(Math.max(-1, Math.min(1, Math.max(low, -0.02) / UP))), th = Math.PI / 2 - u * (Math.PI / 2 - tipT); let hang = 0, p;
    if (low < -0.02) { const L1 = 1.7 * 0.15, L2 = -0.02 - low, s = u * (L1 + L2); if (s <= L1) p = skull(phi, Math.PI / 2 - (s / L1) * (Math.PI / 2 - Math.asin(-0.02 / DN))); else { hang = s - L1; p = skull(phi, Math.asin(-0.02 / DN)); } } else p = skull(phi, th);
    const rim = sm(0.0, 0.085, Math.hypot(p[0], p[2])), q = p[0] * 60 - p[2] * 38, strand = sweep ? (Math.sin(q * 3.1 + p[1] * 14) * 0.5 + Math.sin(q * 5.3 + 1.1) * 0.3 + Math.sin(q * 1.3) * 0.2) * 0.9 : (Math.sin(phi * 23 + p[1] * 5) * 0.5 + Math.sin(phi * 41 + 1.3) * 0.3 + Math.sin(phi * 9 + 0.7) * 0.2) * rim, l = Math.hypot(...p), up = sm(0.02, 0.15, p[1]); let t = thick + puff * up + strand * 0.0022;
    if (curl) t += curl * (0.5 + 0.5 * Math.sin(phi * 9 + p[1] * 70) * Math.sin(p[1] * 95 + phi * 4 + hang * 90)); if (sweep) t += sweep * sm(0.045, 0.13, p[1]) * sm(-0.11, 0.1, p[2] * 0.9 + p[0] * 0.45); if (part) t -= 0.012 * Math.exp(-(((p[0] - part * 0.035) / 0.012) ** 2)) * sm(-0.06, 0.05, p[2]) * sm(0.05, 0.12, p[1]);
    if (v > 0.94) t = -0.012; const k = 1 + t / l, h = 1 + hang * flare; let x = p[0] * k * h + (wave ? Math.sin(hang * 34) * wave * sd * 0.5 : 0), y = p[1] * k - hang, z = p[2] * k * (z0(p) ? h : 1) + (wave ? Math.cos(hang * 30 + phi * 3) * wave : 0);
    if (hang && v > 0.94) y -= 0.004; const s = 0.86 + strand * 0.13 + 0.1 * sm(0.0, 0.16, p[1]) - 0.12 * Math.min(1, hang * 3) * (1 - Math.abs(strand)); return [x, Math.min(y, top + 0.05), z, [s, s, s]];
  }, 0.3);
}
const z0 = (p) => p[2] < 0;
export const HAIR = {
  short: () => hairGeo({ sweep: 0.026, ear: 0.012, end: -0.075, thick: 0.013 }), tight: () => hairGeo({ thick: 0.011, puff: 0.004, ear: 0.0, part: 0.6 }), long: () => hairGeo({ end: -0.3, thick: 0.017, part: 1, wave: 0.006, flare: 0.5 }),
  bob: () => hairGeo({ end: -0.13, thick: 0.024, puff: 0.014, part: 1, flare: 0.9, wave: 0.004 }), curly: () => hairGeo({ thick: 0.026, puff: 0.022, curl: 0.022, end: -0.1 }), krans: () => hairGeo({ line: 0.15, ear: 0.035, end: -0.08, thick: 0.008, puff: -0.02 }),
};

// Munn: to lepper med mørk strek imellom, formet etter ansiktet. bend: smil (+) eller sur (-)
export function lipsGeo(bend, wide = 0.036, full = 1) {
  const P = [], C = [], I = [], n = 16, prof = [[1, -0.002, 0.82], [0.55, 0.0032, 1.06], [0.12, 0.0022, 0.9], [0, -0.0006, 0.34], [-0.15, 0.0026, 0.95], [-0.65, 0.0042, 1.12], [-1.15, -0.002, 0.8]], y0 = -0.076;
  for (let i = 0; i <= n; i++) { const q = (i / n) * 2 - 1, x = q * wide, taper = Math.sqrt(Math.max(0, 1 - q * q)) * 0.94 + 0.06, base = y0 + bend * (q * q - 0.45), bow = 1 - 0.25 * Math.exp(-((q / 0.13) ** 2)); for (const [a, z, c] of prof) { const y = base + a * 0.0078 * full * taper * (a > 0 ? bow : 1); P.push(x, y, faceZ(Math.abs(x), y) + z * (0.4 + 0.6 * taper) + 0.0012); C.push(c, c, c); } }
  const m = prof.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// Åpen munn: leppering, tenner og svelg i ett. Høyden skaleres når noen snakker. Nullpunktet er midt i munnen.
export function openGeo(grin) {
  const P = [], C = [], I = [], n = 20, rings = [[1.26, -0.002, 0], [1.12, 0.0062, 0], [0.96, 0.005, 0], [0.9, 0.0034, 1], [0, 0.0034, 1]], zc = faceZ(0, -0.076);
  for (const [r, z, k] of rings) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * r, s = Math.sin(a) * r, y = grin ? (s > 0 ? s * 0.18 + x * x * 0.28 : s + x * x * 0.28) : s; const X = x * 0.03, Y = y * 0.014; P.push(X, Y, faceZ(Math.abs(X), Math.max(-0.12, -0.076 + Y * 0.5)) - zc + z + 0.002); const teeth = k && s > (grin ? -0.1 : 0.3); C.push(...(k ? (teeth ? [2.1, 2.6, 2.6] : [0.42, 0.12, 0.12]) : [1, 1, 1])); }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
