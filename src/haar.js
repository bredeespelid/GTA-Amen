// Mykt hår til hovedpersonene på nært hold: et ekstra lag med hårkortenes gjennomsiktige kanter, løse hårstrå som vokser ut
// fra frisyren, og hos Jonas korte hår langs hårfestet og i skjegget. Laget følger samme skjelett som figuren og tegnes bare
// når kameraet er nært. Tallene for antall gjelder [lav, middels, høy] kvalitet.
import * as THREE from 'three';
export const STIL = {
  jonas: { n: [0, 500, 1300], feste: [0, 420, 900], skjegg: [0, 500, 1300], len: [0.014, 0.036], loft: 0.0055, krøll: 1, tykk: 0.0004, bak: 0.35 },
  lydia: { n: [0, 300, 800], len: [0.05, 0.12], loft: 0.0022, krøll: 0.1, tykk: 0.00034, bak: 0.1 },
};
// Hårfestet til Jonas i teksturen: [avstand fra midten, høyde ovenfra]. Brukes både her og i shaderen.
export const FESTE = [[0, 0.114], [0.045, 0.118], [0.085, 0.139], [0.125, 0.156], [0.141, 0.182], [0.160, 0.222], [0.172, 0.262], [0.184, 0.297], [0.192, 0.335]];
// Omrisset av skjegget, og munnen som skal være fri.
const SKJEGG = [[0, 0.372], [0.035, 0.366], [0.062, 0.388], [0.074, 0.418], [0.095, 0.432], [0.128, 0.424], [0.155, 0.400], [0.166, 0.370], [0.172, 0.325], [0.200, 0.325], [0.205, 0.40], [0.203, 0.475], [0.180, 0.502], [0.12, 0.525], [0, 0.540]];
const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
// Avstand til hårfestet, positiv på hårsiden.
function tilFeste(x, y) { let m = 9, s = 1; for (let i = 0; i + 1 < FESTE.length; i++) { const a = FESTE[i], b = FESTE[i + 1], d = seg(x, y, a, b); if (d < m) { m = d; s = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0 ? 1 : -1; } } return m * s; }
// Avstand til kanten av skjegget, positiv inni.
function iSkjegg(x, y) { let m = 9, inni = false; const n = SKJEGG.length; for (let i = 0, j = n - 1; i < n; j = i++) { const a = SKJEGG[i], b = SKJEGG[j]; if (a[0] || b[0]) m = Math.min(m, seg(x, y, a, b)); if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inni = !inni; } const munn = (Math.hypot(x / 0.058, (y - 0.409) / 0.021) - 1) * 0.02; return Math.min(inni ? m : -m, munn); }

export function myktHaar(id, q, nH, lv) {
  const s = STIL[id], { position: P, normal: N, uv: U, skinIndex: S, skinWeight: W, aD: D } = q.attributes, I = q.index.array, kort = [], alle = [], hud = []; let sd = 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, kr1 = s.krøll > 0.5;
  let topp = 0, lav = 9; for (let i = 0; i < nH; i++) { topp = Math.max(topp, P.getY(i)); if (D.getX(i) === 1) lav = Math.min(lav, P.getY(i)); }
  const oye = topp - 0.115; for (let t = 0; t < I.length; t += 3) {
    const a = I[t], d = D.getX(a), T = [a, I[t + 1], I[t + 2]]; if (a >= nH) continue; if (kr1 && (d === 0 || d === 4) && Math.abs(U.getX(a) - 0.5) < 0.24 && U.getY(a) > 0.43 && U.getY(a) < 0.92) hud.push(...T); if (d !== 1 && d !== 4) continue;
    const y = P.getY(a), z = P.getZ(a), x = Math.abs(P.getX(a)); if (d === 1 && y < oye + 0.03 && y > oye - 0.035 && z > 0.055 && x < 0.062) continue; // øyevippene
    if (d === 1) kort.push(...T); if (!kr1 || d === 1 || y > oye - 0.01 || z < 0) alle.push(...T);
  }
  const p = [], n = [], u = [], si = [], sw = [], ad = [], ix = [], ny = new Map(), v = (a) => new THREE.Vector3().fromBufferAttribute(P, a), vn = (a) => new THREE.Vector3().fromBufferAttribute(N, a), bein = (a) => { for (let c = 0; c < 4; c++) { si.push(S.getComponent(a, c)); sw.push(W.getComponent(a, c)); } };
  for (const a of kort) { let k = ny.get(a); if (k === undefined) { ny.set(a, (k = p.length / 3)); p.push(P.getX(a), P.getY(a), P.getZ(a)); n.push(N.getX(a), N.getY(a), N.getZ(a)); u.push(U.getX(a), U.getY(a)); bein(a); ad.push(1, 1, 1, 0); } ix.push(k); }
  // Et tilfeldig punkt på flatene, jevnt fordelt etter areal.
  const trekker = (L) => { const ar = [], A = v(0), Bq = v(0), C = v(0); let sum = 0; for (let t = 0; t < L.length; t += 3) { A.fromBufferAttribute(P, L[t]); Bq.fromBufferAttribute(P, L[t + 1]).sub(A); C.fromBufferAttribute(P, L[t + 2]).sub(A); sum += Bq.cross(C).length() / 2; ar.push(sum); }
    return () => { const m = r() * sum; let lo = 0, hi = ar.length - 1; while (lo < hi) { const c = (lo + hi) >> 1; if (ar[c] < m) lo = c + 1; else hi = c; } let e = r(), f = r(); if (e + f > 1) { e = 1 - e; f = 1 - f; } const a = L[lo * 3], b = L[lo * 3 + 1], c = L[lo * 3 + 2]; return { a, b, c, e, f, o: v(a).multiplyScalar(1 - e - f).addScaledVector(v(b), e).addScaledVector(v(c), f) }; }; };
  const uv = (h) => [Math.abs(U.getX(h.a) * (1 - h.e - h.f) + U.getX(h.b) * h.e + U.getX(h.c) * h.f - 0.5), 1 - (U.getY(h.a) * (1 - h.e - h.f) + U.getY(h.b) * h.e + U.getY(h.c) * h.f)], glatt = (h) => vn(h.a).multiplyScalar(1 - h.e - h.f).addScaledVector(vn(h.b), h.e).addScaledVector(vn(h.c), h.f).normalize();
  // Grovt kart over hvor det er hår, så ingen strå blir hengende alene foran hud og krage.
  const RU = 0.0065, felt = new Set(), nr = (x, y, z) => (Math.round(x / RU) + 64) * 65536 + (Math.round((y - 1) / RU) + 128) * 256 + Math.round(z / RU) + 128, trekk = trekker(alle); for (let k = 0; k < 12000 && alle.length; k++) { const o = trekk().o; felt.add(nr(o.x, o.y, o.z)); }
  const nær = (o) => { for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (felt.has(nr(o.x + x * RU, o.y + y * RU, o.z + z * RU))) return true; return false; };
  const strå = (a, L, nn, flat, w, ly, tett) => { const base = p.length / 3, m = L.length - 1, ux = r(), uy = r(); L.forEach((q, i) => { const t = i / m; for (const z of [-1, 1]) { p.push(q.x + flat.x * w * z, q.y + flat.y * w * z, q.z + flat.z * w * z); n.push(nn.x, nn.y, nn.z); u.push(ux, uy); bein(a); ad.push(6, ly, Math.min(1, 0.25 + t * 4) * (1 - t * t) * tett, 0); } if (i < m) { const j = base + i * 2; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }); };
  const ned = new THREE.Vector3(0, -1, 0), senter = new THREE.Vector3(0, topp - 0.1, -0.005), midt = (q) => new THREE.Vector3(senter.x, Math.min(q.y, senter.y), senter.z);
  // 1. Løse strå utenpå frisyren
  const SEG = lv > 1 ? 5 : 4; for (let k = 0, N1 = alle.length ? s.n[lv] : 0; k < N1; k++) {
    const h = trekk(), o = h.o; if (!kr1 && ((o.z > 0.015 && Math.abs(o.x) < 0.078) || (o.y < oye - 0.05 && o.z > -0.045))) continue; const ut = o.clone().sub(senter).setY(o.y > senter.y ? o.y - senter.y : 0).normalize(), nn = vn(h.a); if (nn.dot(ut) < 0) nn.negate(); nn.lerp(ut, 0.6).normalize();
    const R0 = o.distanceTo(midt(o)), d = ned.clone().addScaledVector(nn, -ned.dot(nn)); d.z -= s.bak; d.x += (r() - 0.5) * (0.3 + s.krøll); d.y += (r() - 0.5) * s.krøll; d.addScaledVector(nn, -d.dot(nn)).normalize(); const side = new THREE.Vector3().crossVectors(d, nn), len = Math.min(1, Math.max(0.15, (o.y - lav) / 0.13)) * (s.len[0] + (s.len[1] - s.len[0]) * r()), fas = r() * 6.3, omg = 3 + r() * 5, loft = s.loft * (0.15 + r() ** 3 * 2.2), L = [];
    for (let i = 0; i <= SEG; i++) { const t = i / SEG, q = o.clone().addScaledVector(d, len * t).addScaledVector(nn, 0.0008 + loft * Math.sin(t * 2.4)), kr = s.krøll * 0.0045 * t; q.y -= len * len * t * t * 1.6; const c = midt(q), D = q.distanceTo(c), mx = R0 + loft * (0.4 + t); if (D > mx) q.sub(c).multiplyScalar(mx / D).add(c); q.addScaledVector(side, Math.sin(fas + t * omg) * kr + Math.sin(fas) * 0.004 * t).addScaledVector(nn, Math.cos(fas + t * omg) * kr); L.push(q); }
    if (!kr1 && !L.every((q) => nær(q) && !(q.y < oye - 0.05 && q.z > -0.05))) continue; strå(h.a, L, nn, r() < 0.5 ? side : nn, s.tykk * (0.7 + r() * 0.6), 1.15 + r() * 1.1, 0.85);
  }
  if (kr1 && hud.length && alle.length) {
    const T = trekker(hud), kast = (mål, maks, fn) => { for (let k = 0, i = 0; k < mål && i < maks; i++) { const h = T(), f = uv(h); if (fn(h, f)) k++; } };
    // 2. Korte hår langs hårfestet: tynne og spredte ute på huden, tettere inn mot frisyren. De vokser opp og bakover.
    kast(s.feste[lv], 60000, (h, [x, y]) => {
      const d = tilFeste(x, y); if (y > 0.335 || d < -0.014 || d > 0.02 || r() > Math.min(1, ((d + 0.014) / 0.016) ** 2 + 0.06)) return false; const nn = glatt(h), opp = Math.max(0, 1 - x / 0.15), D = new THREE.Vector3(Math.sign(h.o.x || 1) * (0.25 + (r() - 0.5) * 0.9), 0.5 * opp - 0.35 * (1 - opp) + (r() - 0.5) * 0.9, -0.9 + r() * 0.5); D.addScaledVector(nn, -D.dot(nn)).normalize();
      const side = new THREE.Vector3().crossVectors(D, nn), len = (0.004 + 0.012 * r()) * (d < 0 ? 0.7 : 1.1), b = (r() - 0.5) * 0.9, L = [0, 0.33, 0.67, 1].map((t) => h.o.clone().addScaledVector(D, len * t).addScaledVector(nn, 0.0003 + len * 0.55 * Math.sin(t * 2)).addScaledVector(side, b * len * t * t)); if (!nær(L[3])) return true;
      strå(h.a, L, nn, side, 0.00022 + 0.00016 * r(), 0.75 + r() * 0.9, d < 0 ? 0.6 : 0.85); return true;
    });
    // 3. Skjegget: korte hår nedover og framover, kortere og glisnere mot kanten.
    kast(s.skjegg[lv], 60000, (h, [x, y]) => {
      const d = iSkjegg(x, y); if (d < -0.012 || r() > 0.05 + ((d + 0.012) / 0.03) ** 1.5) return false; const nn = glatt(h), D = new THREE.Vector3(h.o.x * 3 + (r() - 0.5) * 0.7, -1 + (r() - 0.5) * 0.5, 0.25 - (y < 0.40 ? 0 : 0.35)); D.addScaledVector(nn, -D.dot(nn)).normalize();
      const side = new THREE.Vector3().crossVectors(D, nn), k = Math.min(1, Math.max(0, (d + 0.012) / 0.04)), len = (0.0022 + 0.0065 * k) * (0.7 + r() * 0.6), b = (r() - 0.5) * 0.8, L = [0, 0.5, 1].map((t) => h.o.clone().addScaledVector(D, len * t).addScaledVector(nn, 0.0002 + len * 0.4 * t).addScaledVector(side, b * len * t * t)); strå(h.a, L, nn, side, 0.0002 + 0.00012 * r(), 0.9 + r() * 1.5, 0.45 + 0.4 * k); return true;
    });
  }
  const g = new THREE.BufferGeometry(), A = (x, y) => new THREE.Float32BufferAttribute(x, y); g.setAttribute('position', A(p, 3)); g.setAttribute('normal', A(n, 3)); g.setAttribute('uv', A(u, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', A(sw, 4)); g.setAttribute('aD', A(ad, 4)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); return g;
}
