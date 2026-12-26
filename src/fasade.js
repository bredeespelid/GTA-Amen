// Husene på nært hold: karmer, vannbrett, gesimser, balkonger, takrenner, piper, inngangspartier, markiser, vindskier og kirkens steinarbeid.
// world.js sier hva som er bygd og hvor. Her velges overflate og vindusstil for hvert hus, og detaljene lages først når grafikken er middels eller høyere.
// Nesten alt er samme boks, tegnet mange ganger på én gang i ruter på 72 m, og bare i rutene rundt kameraet. Ingenting her endrer kollisjon,
// og ingenting trekker tilfeldige tall fra byplanen: valgene regnes ut av plasseringen.
import * as THREE from 'three';
import { G } from './util.js';
import { Geo, fx, quality, canvasTex } from './gfx.js';
import { STIL, DOR, KANT, SMUG, lag } from './shade.js';

const rnd = (x, z, n = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453; return s - Math.floor(s); };
export const list = { hus: [], tre: [], vindu: [], butikk: [], kirke: [], bib: [], stav: [] }, keep = []; // keep: skilt og dører som skal være synlige
const L = Object.fromEntries(['asfalt', 'fortau', 'tegl', 'puss', 'morktegl', 'gultegl', 'malttegl', 'grovpuss', 'panel', 'betong', 'fliser', 'skifer', 'takstein', 'stein', 'kvader', 'spiler'].map((n) => [n, lag(n)])); export const LAY = L;

// ---------- Valg av overflate og stil ----------
// [stil, overflate, farge (null: byens egen), balkonger, butikker i gateplan]
const APT = [[0, 'puss', null, 1], [0, 'tegl', 0xa4705f, 0], [0, 'puss', null, 0], [1, 'malttegl', null, 1], [0, 'gultegl', 0xccb490, 1], [2, 'fliser', null, 1], [3, 'morktegl', 0x82594e, 1], [1, 'grovpuss', null, 1], [2, 'spiler', null, 1], [3, 'grovpuss', null, 1]];
const OFF = [[4, 'betong', null], [5, 'morktegl', 0x8a5c4c], [6, 'fliser', null], [5, 'kvader', null], [4, 'fliser', null], [6, 'betong', null], [5, 'gultegl', 0xc4ab8c]];
// Kalles av world.js før huset bygges. Gir [vindusstil og balkonger per side] til shaderen, overflaten og fargen.
export function velg(t) {
  const T = t.apt ? APT : OFF, r = rnd(t.x, t.z), [st, lay, c, balk] = t.look || T[Math.floor(r * T.length)], ph = t.ph ?? (balk ? Math.floor(rnd(t.x, t.z, 1) * 4) : 7), hjem = t.x > -121 && t.x < -120 && t.z > 48 && t.z < 49; // Kollektivet er bolig, ikke butikk
 
  const shop = [0, 1, 2, 3].map((f) => !!!hjem && t.gate?.includes(f) && st !== 6 && rnd(t.x, t.z, 5) < 0.75); // face: 0 +z, 1 +x, 2 −z, 3 −x
  Object.assign(t, { st, ph, shop, lay: L[lay], col: c ?? t.col, own: c !== null, dor: hjem ? false : t.dor }); list.hus.push(t);
  return { lay: L[lay], col: t.col, win: [st, ...[0, 2, 1, 3].map((f) => (!t.balk || t.balk.includes(f) ? ph : 7) + (shop[f] ? 8 : 0))] };
}
export const tre = (t) => { list.tre.push(t); return L[t.lay || (rnd(t.x, t.z, 2) < 0.55 ? 'panel' : 'spiler')]; };
export const vindu = (...a) => list.vindu.push(a); // x, y, z, side, bredde, høyde, stil, veggfarge
export const butikk = (o) => list.butikk.push(o);
export const kirke = (o) => list.kirke.push(o);
export const bib = (o) => list.bib.push(o);
export const stav = (o) => list.stav.push(o);
export const skilt = (x, y, z, w, h, r) => { const s = Math.abs(Math.cos(r)) > 0.5; keep.push([x - (s ? w / 2 : 0.9), x + (s ? w / 2 : 0.9), y - h / 2, y + h / 2, z - (s ? 0.9 : w / 2), z + (s ? 0.9 : w / 2)]); };

// ---------- Boksene ----------
const NEAR = 72, FAR = 216, grupper = [], C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3();
const hits = (x, y, z, a, b, c) => { for (const k of keep) if (x + a > k[0] && x - a < k[1] && y + b > k[2] && y - b < k[3] && z + c > k[4] && z - c < k[5]) return true; return false; };
// En vegg: F.b(u, y, ut, bredde, høyde, dybde, farge …). u går langs veggen, y er underkanten, ut er avstanden fra veggen til baksiden av boksen.
// tilt og roll vrir boksen om midten. stor: synes også på avstand (gesimser, balkonger, piper). alle: tegnes også når man ser veggen bakfra.
class Vegg {
  constructor(x, z, f, alle = false) { this.alle = alle; this.g = new Map(); this.x = x; this.z = z; this.f = f; this.s = Math.sin((f * Math.PI) / 2); this.c = Math.cos((f * Math.PI) / 2); this.lay = L.puss; this.stor = false; }
  at(u, o) { return [this.x + u * this.c + o * this.s, this.z - u * this.s + o * this.c]; }
  b(u, y, o, w, h, d, col, { lay = this.lay, tilt = 0, roll = 0, stor = this.stor, fri = false } = {}) {
    const [x, z] = this.at(u, o + d / 2), side = this.f % 2, e = Math.max(w, tilt || roll ? h : 0) / 2, q = d / 2; if (!fri && hits(x, y + h / 2, z, side ? q : e, h / 2, side ? e : q)) return this;
    const dim = [w, h, d].sort((a, b) => b - a); if (dim[1] < 0.13) stor = false; const fin = !stor && (dim[1] < 0.1 || dim[0] < 0.5), id = `${stor ? 2 : fin ? 0 : 1}${Math.floor(y / 9)}`; let l = this.g.get(id);
    if (!l) { this.g.set(id, (l = { slag: stor ? 2 : fin ? 0 : 1, F: this, a: [], m: [], c: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 })); grupper.push(l); }
    const ex = side ? q : e, ez = side ? e : q; l.x0 = Math.min(l.x0, x - ex); l.x1 = Math.max(l.x1, x + ex); l.y0 = Math.min(l.y0, y); l.y1 = Math.max(l.y1, y + h); l.z0 = Math.min(l.z0, z - ez); l.z1 = Math.max(l.z1, z + ez);
    M.compose(P.set(x, y + h / 2, z), Q.setFromEuler(E.set(tilt, (this.f * Math.PI) / 2, roll)), S.set(w, h, d)); C.set(col); l.m.push(...M.elements); l.c.push(C.r, C.g, C.b); l.a.push(lay); return this;
  }
}
const sider = (x, z, w, d, fn) => { for (let f = 0; f < 4; f++) fn(new Vegg(x + (f === 1 ? w / 2 : f === 3 ? -w / 2 : 0), z + (f === 0 ? d / 2 : f === 2 ? -d / 2 : 0), f), f % 2 ? d : w, f); };
const mix = (a, b, t) => C.set(a).lerp(new THREE.Color(b), t).getHex();
const ZINK = 0x7d848a, SVART = 0x24272b;

// ---------- Bygårder, blokker og kontorer ----------
const NAVN = ['HOSIANNA FRISØR', 'MANNA BAKERI', 'KEBAB & KANAAN', 'LASARUS TREPPER', 'JERIKO MURER', 'SALOMONS RØR', 'TOMAS OPTIKER', 'JONAS FISK', 'BABEL TOLK', 'SAMSON BARBER', 'MARTAS KAFÉ', 'EMMAUS SKO', 'DAVIDS STRENGER', 'MOSES MARIN', 'GOLIAT TRENING', 'NOAHS DYREMAT', 'ELIAS TAXI', 'RUTS GRØNT', 'BETESDA BAD', 'SAKKEUS REGNSKAP', 'AMEN APOTEK', 'PAULUS POST', 'SEBULON SY', 'KORINT KORT'];
const FARGE = [0x8a1f2a, 0x1f4a35, 0x1f3557, 0xb8862a, 0x6a2f5a, 0x2f6a8a, 0x9a3f1c, 0x17616b]; const signs = []; // [x, y, z, side, bredde, høyde, nummer]
function hus(t) {
  const { x, z, w, d, h, st, ph, shop, col } = t, r = (n) => rnd(x, z, 10 + n), klassisk = st === 0, trim = klassisk ? mix(col, t.own ? 0xe4d8c0 : 0xffffff, 0.65) : mix(col, 0xc4c6c6, 0.6), base = t.base ?? 0.15, m = Math.max(1, Math.round(h / 3.3)), ch = h / m, bk = [0xe9e6de, 0x5b6168, mix(col, 0xffffff, 0.4)][Math.floor(r(1) * 3)];
  sider(x, z, w, d, (F, B, f) => {
    const n = Math.max(1, Math.round(B / 3.3)), cw = B / n, S0 = STIL[st], ww = S0[0] < 0 ? cw + S0[0] : S0[0], wh = S0[1] < 0 ? ch + S0[1] : S0[1], gate = !t.gate || t.gate.includes(f), inn = t.dor !== false && gate && (f === 0 || f === 2) ? Math.floor(n / 2 - 0.5 + (r(2) - 0.5) * (n - 3)) : -1;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const u = -B / 2 + (i + 0.5) * cw, yc = base + (j + 0.5) * ch;
      if (j === 0 && (shop[f] || i === inn)) continue;
      if (j > 0 && i % 4 === ph && (!t.balk || t.balk.includes(f))) { // balkong
        const y = base + j * ch - 0.06, W = Math.min(cw - 0.35, 2.75), D = klassisk ? 0.95 : 1.25; F.b(u, y, 0, W, 0.16, D, klassisk ? trim : 0xb4b6b6, { lay: L.grovpuss, stor: true }); const o = { lay: L.puss, stor: true };
        if (klassisk) { F.b(u, y + 1.12, D - 0.07, W, 0.06, 0.06, SVART, o); for (const s of [-1, 1]) { F.b(u + s * (W / 2 - 0.03), y + 1.12, 0, 0.06, 0.06, D, SVART, o); F.b(u + s * W * 0.32, y - 0.3, 0, 0.14, 0.32, 0.5, trim); for (let k = 0; k < 4; k++) F.b(u + s * (W / 2 - 0.03), y + 0.16, 0.12 + k * 0.23, 0.025, 0.98, 0.025, SVART); } for (let k = 0; k < 13; k++) F.b(u - W / 2 + 0.05 + (k * (W - 0.1)) / 12, y + 0.16, D - 0.055, 0.025, 0.98, 0.025, SVART); } else {
          F.b(u, y + 0.1, D - 0.05, W, 0.92, 0.05, bk, { lay: st === 2 ? L.puss : L.spiler, stor: true }); F.b(u, y + 1.07, D - 0.07, W + 0.02, 0.05, 0.08, 0x8a9096, o); for (const s of [-1, 1]) { F.b(u + s * (W / 2 - 0.025), y + 0.1, 0, 0.05, 0.92, D - 0.05, bk, { lay: st === 2 ? L.puss : L.spiler, stor: true }); F.b(u + s * (W / 2 - 0.03), y + 1.07, 0, 0.06, 0.05, D, 0x8a9096, o); } }
        if (r(i * 7 + j * 3 + f) < 0.4) F.b(u + (r(i + j) - 0.5) * 1.4, y + 0.16, D - 0.45, 0.5, 0.4, 0.3, 0x8a5a36, { lay: L.panel }); // blomsterkasse eller vedkasse
        continue;
      }
      if (st >= 4) { if (st === 5) F.b(u, yc + S0[2] - wh / 2 - 0.05, 0, ww + 0.12, 0.06, 0.09, ZINK); continue; }
      const y1 = yc + S0[2] + wh / 2, y0 = j ? y1 - wh : Math.max(y1 - wh, base + KANT); F.b(u, y0 - 0.08, 0, ww + 0.22, 0.08, klassisk ? 0.17 : 0.1, klassisk ? trim : ZINK);
      if (klassisk) { const g = t.own ? 0 : 0.055; if (g) for (const s of [-1, 1]) F.b(u + s * (ww / 2 + 0.09), y0, 0, 0.18, y1 - y0, g, trim); F.b(u, y1, 0, ww + 0.36, 0.2, 0.08, trim); if (j === 1 || !t.own) F.b(u, y1 + 0.2, 0, ww + 0.52, 0.08, 0.2, trim); if (j === 1) F.b(u, y1 + 0.28, 0, 0.5, 0.16, 0.12, trim); }
      if (st === 3 && !t.own) F.b(u, y1, 0, ww + 0.1, 0.05, 0.07, trim);
    }
    // Bånd, gesims, hjørner og nedløp
    const top = base + h;
    if (klassisk) { F.b(0, base + ch - 0.12, 0, B + 0.2, 0.16, 0.14, trim, { stor: true }); F.b(0, base + ch - 0.2, 0, B + 0.1, 0.08, 0.07, trim); F.b(0, top - 0.42, 0, B + 0.24, 0.22, 0.12, trim, { stor: true }); F.b(0, top - 0.2, 0, B + 1, 0.22, 0.5, trim, { stor: true }); for (let k = 0, q = Math.round(B / 0.62); k <= q; k++) F.b(-B / 2 + (k * B) / q, top - 0.4, 0.12, 0.16, 0.2, 0.26, trim); if (!t.own) for (const s of [-1, 1]) for (let k = 0; k * 0.62 < h - 1.6; k++) F.b(s * (B / 2 - (k % 2 ? 0.22 : 0.3)), base + 1 + k * 0.62, 0, k % 2 ? 0.44 : 0.6, 0.56, 0.06, trim); } else if (st === 4) for (let j = 0; j < m; j++) { F.b(0, base + (j + 0.5) * ch + 0.15 - 0.95, 0, B + 0.1, 0.07, 0.12, ZINK, { stor: j % 2 > 0 }); F.b(0, base + (j + 0.5) * ch + 1.03, 0, B + 0.1, 0.06, 0.08, ZINK); } else if (st === 6) for (let i = 0; i <= n; i++) F.b(-B / 2 + i * cw, base + 0.9, 0, 0.09, h - 0.9, 0.17, t.fin ?? 0x4a5058, { stor: i % 2 === 0 }); else if (st < 4) F.b(0, top - 0.14, 0, B + 0.3, 0.14, 0.16, trim, { stor: true });
    if (st < 4 && f % 2 === 0) { const u = (f ? 1 : -1) * (B / 2 - 0.2); F.b(u, 0.4, 0.13, 0.11, h - 0.55, 0.11, t.own ? 0x4a4f55 : ZINK); for (let y = 2; y < h; y += 3.3) F.b(u, y, 0, 0.17, 0.07, 0.25, 0x5a6066); F.b(u, top - 0.5, 0.1, 0.26, 0.3, 0.2, ZINK); }
    // Butikker i gateplan: to ruter per butikk, med skilt og markise
    if (shop[f]) for (let i = 0; i < n; i++) {
      const u = -B / 2 + (i + 0.5) * cw; F.b(u - cw / 2, base, 0, 0.4, ch - 0.12, 0.14, mix(col, 0x1c1c20, 0.72)); if (i === n - 1) F.b(B / 2, base, 0, 0.4, ch - 0.12, 0.14, mix(col, 0x1c1c20, 0.72));
      const k = Math.floor(i / 2), last = i % 2 || i === n - 1, two = i % 2 ? 2 : 1, c = FARGE[Math.floor(rnd(x + k, z + f, 20) * 8)]; F.b(u, base + SMUG - 0.06, 0, cw - 0.4, 0.07, 0.16, 0x3a3e44); F.b(u, base + 0.05, 0, cw - 0.4, SMUG - 0.1, 0.06, c, { lay: L.fliser });
      if (last) { const uc = u - (two - 1) * cw * 0.5, W = two * cw - 0.45, id = Math.floor(rnd(x + k * 3, z + f * 5, 21) * NAVN.length), [sx, sz] = F.at(uc, 0.19); F.b(uc, base + ch - 0.62, 0, W, 0.58, 0.17, 0x26282c); if (!hits(sx, base + ch - 0.4, sz, 1.6, 0.3, 1.6)) signs.push([sx, base + ch - 0.56, sz, f, Math.min(W - 0.16, 4.2), 0.46, id]);
        { const [ax, az] = F.at(uc, 0.7), sd = f % 2; if (rnd(x + k, z + f, 22) < 0.7 && !hits(ax, base + ch - 1, az, sd ? 0.7 : W / 2, 0.5, sd ? W / 2 : 0.7)) for (let q = 0, N = Math.round(W / 0.55); q < N; q++) { const a = uc - W / 2 + ((q + 0.5) * W) / N, cc = q % 2 ? 0xf0eadc : FARGE[id % 8]; F.b(a, base + ch - 0.98, 0.02, W / N, 0.035, 1.2, cc, { tilt: 0.42, stor: true }); F.b(a, base + ch - 1.42, 1.1, W / N, 0.2, 0.025, cc); } } }
    }
    if (inn >= 0) inngang(F, -B / 2 + (inn + 0.5) * cw, base, st, trim, col, r);
  });
  tak(t, r);
}
function inngang(F, u, y, st, trim, col, r) {
  const c = [0x3c2a1c, 0x24402f, 0x5a1f22, 0x22303f][Math.floor(r(3) * 4)], G0 = { lay: L.puss };
  if (st < 4) { F.b(u, y, 0.15, 1.7, 2.75, 0.08, c, { lay: L.spiler }); for (const s of [-1, 1]) { F.b(u + s * 0.4, y + 1.15, 0.23, 0.5, 1.1, 0.02, 0x1c262e, G0); F.b(u + s * 0.4, y + 0.25, 0.23, 0.55, 0.7, 0.03, c, { lay: L.puss }); F.b(u + s * 0.08, y + 1.0, 0.25, 0.05, 0.3, 0.06, 0xc9a04a, G0); F.b(u + s * 1.05, y, 0, 0.36, 3.0, 0.32, trim, { lay: L.grovpuss, stor: true }); F.b(u + s * 1.05, y + 2.86, 0, 0.5, 0.16, 0.42, trim); }
    F.b(u, y + 2.3, 0.23, 1.5, 0.35, 0.02, 0x2a343c, G0); F.b(u, y + 3.0, 0, 2.7, 0.22, 0.42, trim, { stor: true }); F.b(u, y + 3.22, 0, 2.9, 0.08, 0.6, trim, { stor: true }); for (const s of [-1, 1]) F.b(u + s * 0.68, y + 3.44, 0.1, 1.5, 0.12, 0.45, trim, { roll: -s * 0.34 }); F.b(u, y - 0.02, 0.1, 2.3, 0.2, 0.75, 0xa8a69f, { lay: L.stein, stor: true }); F.b(u, y - 0.05, 0.1, 2.9, 0.12, 1.05, 0xa8a69f, { lay: L.stein }); F.b(u + 1.5, y + 1.2, 0, 0.18, 0.3, 0.04, 0x9aa0a6, G0); } else {
    F.b(u, y, 0.13, 2.9, 2.6, 0.06, 0x1a2229, G0); for (const s of [-1.45, -0.72, 0, 0.72, 1.45]) F.b(u + s, y, 0.15, 0.07, 2.6, 0.1, 0x868d94, G0); for (const s of [-0.1, 0.1]) F.b(u + s, y + 0.7, 0.27, 0.035, 0.9, 0.05, 0xb8bec4, G0); F.b(u, y + 2.6, 0, 3.5, 0.2, 1.5, 0x3a4047, { stor: true, lay: L.puss }); F.b(u, y + 2.57, 0.2, 3, 0.04, 1.1, 0xe8e0d0, G0); F.b(u, y - 0.04, 0.1, 3.4, 0.1, 1.2, 0x9a9c9e, { lay: L.fortau }); }
}
// Taket sett ovenfra: piper, lufteluker, ventilasjon, luke og antenner. Alt står innenfor gesimsen, over snølaget.
function tak(t, r) {
  if (t.tak === false) return; const { x, z, w, d, h, st } = t, y = h + 0.85, K = new Vegg(x, z, 0, true); K.stor = K.tak = true; const at = (u, v, w0, h0, d0, c, o) => K.b(u, y, -v - d0 / 2, w0, h0, d0, c, { fri: true, ...o });
  if (st < 4) for (let k = 0, n = 2 + (w > 25 || d > 25 ? 2 : 0); k < n; k++) { const l = (k + 0.5) / n - 0.5 + (r(30 + k) - 0.5) * 0.1, u = w >= d ? l * w * 0.86 : (k % 2 ? 0.28 : -0.28) * w, v = w >= d ? (k % 2 ? 0.28 : -0.28) * d : l * d * 0.86; at(u, v, 1.2, 1.75, 0.62, 0x94604e, { lay: L.tegl }); K.b(u, y + 1.72, -v - 0.38, 1.36, 0.13, 0.76, 0x8f8c86, { fri: true, lay: L.grovpuss }); for (const s of [-0.32, 0, 0.32]) K.b(u + s, y + 1.85, -v - 0.12, 0.2, 0.26, 0.24, 0x9a5a40, { fri: true }); }
  else { at(-w * 0.2, -d * 0.24, w * 0.22, 1.5, 2.2, 0xa8adb2, { lay: L.fliser }); for (let k = 0; k < 3; k++) at(-w * 0.28 + k * 1.7, d * 0.05, 1.3, 1.05, 1.3, 0xb8bcc0, { lay: L.fliser }); at(w * 0.05, d * 0.05, 0.5, 0.8, d * 0.45, 0x9aa0a6, {}); for (const s of [-1, 1]) { K.b(0, y + 1, s * (d / 2 - 0.3), w - 0.6, 0.05, 0.05, 0x8a9096, { fri: true }); for (let k = 0; k <= 6; k++) K.b(-w / 2 + 0.35 + (k * (w - 0.7)) / 6, y, s * (d / 2 - 0.3), 0.05, 1.05, 0.05, 0x8a9096, { fri: true }); } }
  at(w * 0.3, d * 0.32, 1.1, 0.55, 1.1, 0x6a7076, { lay: L.puss }); K.b(w * 0.3, y + 0.55, -d * 0.32 - 0.6, 1.2, 0.08, 1.2, 0x55595e, { fri: true }); for (let k = 0; k < 4; k++) at((r(40 + k) - 0.5) * w * 0.7, (r(50 + k) - 0.5) * d * 0.7, 0.24, 0.75, 0.24, ZINK, {});
}

// ---------- Trehus ----------
function trehus({ x, z, w, d, axis, h, rh, col, s, fl, brygge, dor }) {
  const lum = C.set(col).getHSL({}).l, trim = lum > 0.72 ? (rnd(x, z, 3) < 0.5 ? 0xffffff : [0x5f7a68, 0x8a8f92, 0x6a4a3a][Math.floor(rnd(x, z, 4) * 3)]) : 0xf4f1e8, e = axis === 'x', Lg = (e ? w : d) / 2, Sp = (e ? d : w) / 2, k = rh / Sp, ang = Math.atan(k), y0 = h + 0.1;
  sider(x, z, w, d, (F, B, f) => {
    const gavl = (f % 2 === 1) === e;
    if (gavl) { // vindskier, loftsvindu og for bryggene heisebjelke og luke
      const len = (Sp + 0.5) * Math.hypot(1, k); for (const q of [-1, 1]) { F.b(q * (Sp + 0.5) * 0.5, y0 + (rh - 0.5 * k) / 2 - 0.13, 0.47, len, 0.24, 0.06, trim, { roll: -q * ang, stor: true, lay: L.puss }); }
      F.b(0, y0 - 0.1, 0, B + 0.1, 0.16, 0.05, trim); if (rh > 1.6) { if (brygge && f === 0) { F.b(0, y0 + 0.25, 0.02, 1.35, rh * 0.5, 0.07, mix(col, 0x1c140e, 0.5), { lay: L.spiler }); for (const q of [-1, 1]) F.b(q * 0.74, y0 + 0.2, 0.02, 0.13, rh * 0.5 + 0.1, 0.1, trim); F.b(0, y0 + 0.25 + rh * 0.5, 0.02, 1.75, 0.14, 0.13, trim); F.b(0, y0 + rh - 0.55, 0, 0.2, 0.26, 1.5, 0x4a3524, { stor: true, lay: L.panel }); F.b(0, y0 + rh - 0.85, 1.25, 0.1, 0.32, 0.1, SVART); } else { const a = Math.min(0.75, rh * 0.28); F.b(0, y0 + 0.45, 0.01, a, a * 1.15, 0.03, 0x1e2a33, { lay: L.puss }); for (const q of [-1, 1]) F.b(q * (a / 2 + 0.04), y0 + 0.37, 0, 0.11, a * 1.15 + 0.16, 0.07, trim); F.b(0, y0 + 0.36, 0, a + 0.3, 0.1, 0.1, trim); F.b(0, y0 + 0.45 + a * 1.15, 0, a + 0.3, 0.1, 0.1, trim); F.b(0, y0 + 0.45, 0.03, 0.04, a * 1.15, 0.02, trim); F.b(0, y0 + 0.42 + a * 0.6, 0.03, a, 0.04, 0.02, trim); } } } else { // takrenne og nedløp
      const ye = y0 - 0.5 * k; F.b(0, ye - 0.12, 0.58, B + 1, 0.11, 0.12, ZINK, { stor: true, lay: L.puss }); const q = f < 2 ? 1 : -1, u = q * (B / 2 + 0.02); F.b(u, 0.35, 0.12, 0.09, ye - 0.75, 0.09, ZINK, { lay: L.puss }); F.b(u, ye - 0.33, 0.12, 0.09, 0.09, 0.62, ZINK, { tilt: -0.5 }); F.b(u, 0.28, 0.12, 0.09, 0.09, 0.32, ZINK, { tilt: 0.5 }); for (let y = 1.4; y < ye - 0.8; y += 1.9) F.b(u, y, 0, 0.15, 0.05, 0.22, 0x5a6066); }
    if (fl > 1) for (let j = 1; j < fl; j++) F.b(0, 0.85 + j * 2.8, 0, B + 0.08, 0.13, 0.045, brygge ? mix(col, 0xffffff, 0.25) : mix(col, trim, 0.5)); // vannbord mellom etasjene
    F.b(0, 0.74, 0, B + 0.1, 0.1, 0.1, trim);
  });
  { const K = new Vegg(x, z, e ? 0 : 1, true); K.b(0, y0 + rh - 0.02, -0.13, Lg * 2 + 1, 0.09, 0.26, 0x4a4643, { stor: true, lay: L.puss }); }
  // Inngangen: omramming, speil i døra, knekter under taket og rekkverk på trappa
  const F = new Vegg(x, z + (s * d) / 2, s > 0 ? 0 : 2), o = { lay: L.puss, fri: true }; for (const q of [-1, 1]) { F.b(q * 0.76, 0.35, 0, 0.17, 2.32, 0.18, trim, o); F.b(q * 0.3, 0.5, 0.13, 0.42, 0.75, 0.02, mix(dor, 0xffffff, 0.03), o); F.b(q * 0.95, 2.3, 0.05, 0.1, 0.1, 0.75, trim, { ...o, tilt: -0.62 }); F.b(q * 1.14, 1.12, 0.1, 0.07, 0.07, 1.32, trim, o); for (let i = 0; i < 6; i++) F.b(q * 1.14, 0.35, 0.16 + i * 0.235, 0.045, 0.8, 0.045, trim, o); F.b(q * 1.14, 0.35, 1.36, 0.1, 0.95, 0.1, trim, o); } F.b(0, 0.02, 1.45, 2.2, 0.2, 0.32, 0xa8aaac, { lay: L.stein, fri: true }); F.b(-0.48, 1.32, 0.13, 0.05, 0.05, 0.1, 0xc9a04a, o);
}
// Belistning rundt vinduene på trehus og stavkirken
function belist([x, y, z, f, w, h, st, col]) {
  if (st !== 7) return; const F = new Vegg(x, z, f), light = C.set(col).getHSL({}).l > 0.72, t = light ? (rnd(Math.round(x / 14), Math.round(z / 14), 9) < 0.5 ? 0xffffff : 0xb9beba) : col === 0x4a2c18 ? 0x3a2212 : 0xf4f1e8, o = { lay: L.puss };
  for (const s of [-1, 1]) F.b(s * (w / 2 + 0.05), y - 0.02, 0, 0.13, h + 0.04, 0.1, t, o); F.b(0, y + h - 0.01, 0, w + 0.26, 0.15, 0.11, t, o); F.b(0, y + h + 0.14, 0, w + 0.36, 0.04, 0.19, t, o); F.b(0, y - 0.09, 0, w + 0.3, 0.08, 0.17, t, o);
}

// ---------- Butikker, bibliotek og kirke ----------
function kjopmann({ x, z, bg, port }) {
  const F = new Vegg(x, z + 1, 0), T = new Vegg(x, z + 1, 0, true), c = C.set(bg).getHex(), pale = C.getHSL({}).l > 0.7, a = pale ? 0x1f5f9e : c; F.lay = L.puss;
  for (let i = 0; i < 48; i++) { const u = -13.2 + (i + 0.5) * 0.55; if (port && u > 8.2) continue; const cc = i % 2 ? 0xf4efe2 : a; F.b(u, 4.42, 0.05, 0.55, 0.04, 1.55, cc, { tilt: 0.36, stor: true, fri: true }); F.b(u, 3.98, 1.52, 0.55, 0.22, 0.03, cc, { fri: true, stor: true }); }
  F.b(0, 0.15, 0.02, 26.4, 0.42, 0.14, 0x4a4e54, { lay: L.stein, stor: true }); F.b(0, 0.55, 0.02, 26.4, 0.06, 0.24, 0x9aa0a6); F.b(0, 4, 0.02, 26.6, 0.14, 0.2, 0x33373c, { stor: true }); if (!port) F.b(0, 3.25, 0.12, 26, 0.07, 0.08, 0x33373c);
  sider(x, z - 9, 34, 20, (K, B, f) => { K.b(0, 6.0, 0, B + 0.4, 0.2, 0.2, 0x8a8f94, { stor: true }); K.b(0, 0.15, 0, B + 0.1, 0.7, 0.07, 0x8d8a84, { lay: L.stein, stor: true, fri: f !== 0 }); const n = Math.round(B / 5); if (f) for (let i = 0; i <= n; i++) K.b(-B / 2 + (i * B) / n, 0.15, 0, 0.5, 5.85, 0.14, 0xd6d2c8, { stor: true, lay: L.malttegl }); if (f % 2) { K.b(-B / 2 + 1.2, 0.3, 0.2, 0.12, 5.7, 0.12, ZINK); } if (f === 2) { K.b(-6, 0.15, 0.02, 1.2, 2.3, 0.08, 0x5a6066, { fri: true }); K.b(4, 0.15, 0.02, 3.2, 3, 0.08, 0x8f959b, { lay: L.spiler }); K.b(9, 0.15, 0.1, 1.8, 1.25, 1, 0x2f6e4a); K.b(11.2, 0.15, 0.1, 1.8, 1.25, 1, 0x3a5f8a); } });
  for (const [u, v, w, h, d, q] of [[-9, -6, 3, 1.3, 2, 'fliser'], [-4, -13, 2.2, 1, 2.2, 'fliser'], [6, -9, 1.2, 0.8, 9, 'puss'], [11, -14, 1.6, 0.6, 1.6, 'puss'], [-12, -15, 0.5, 1.3, 0.5, 'puss'], [1, -5, 2.4, 0.5, 1.4, 'puss']]) T.b(u, 6.1, v - d / 2, w, h, d, 0xaab0b4, { lay: L[q], stor: true, fri: true });
}
function bibliotek({ x, z: cz, f, S }) {
  sider(x, cz, 36, 20, (F, B, i) => { F.lay = L.puss; for (let k = 0, n = Math.round(B / 0.7); k <= n; k++) F.b(-B / 2 + (k * B) / n, 8.42, 0, 0.22, 0.28, 0.3, S, { fri: true }); F.b(0, 8.05, 0, B + 0.1, 0.14, 0.12, S, { stor: true, fri: true }); F.b(0, 1.25, 0, B + 0.7, 0.12, 0.3, 0xb9b0a0, { stor: true, fri: true, lay: L.stein }); if (i % 2) for (let k = 0; k < 5; k++) F.b((k - 2) * 4.6 - 0.1, 1.3, 0, 0.7, 7, 0.14, 0x8a4632, { lay: L.tegl, stor: true }); if (i % 2) F.b(9.6, 0.3, 0.3, 0.12, 8.4, 0.12, 0x4b7f70); });
  const F = new Vegg(x, f, 0); F.lay = L.puss; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const a = s * (8.9 + k * 3.3); for (const q of [-1, 1]) F.b(a + q * 1.07, 1.9, 0, 0.24, 4.7, 0.2, S); F.b(a, 1.55, 0, 2.7, 0.14, 0.5, S); F.b(a, 7.25, 0, 2.2, 0.1, 0.42, S); }
  const G0 = new Vegg(x, f + 3.8, 0); for (let k = 0; k <= 22; k++) G0.b(-7 + (k * 14) / 22, 7.98, 0, 0.24, 0.22, 0.26, S, { lay: L.puss, fri: true });
  for (const s of [-1, 1]) for (const a of [3, 6.3]) { const K = new Vegg(x + s * a, f + 3.1, 0, true); K.b(0, 6.02, -0.56, 1.12, 0.12, 1.12, S, { stor: true, fri: true, lay: L.puss }); K.b(0, 0.44, -0.54, 1.08, 0.12, 1.08, S, { fri: true, lay: L.puss }); }
}
// Stavkirken: staver i hjørnene og langs veggene, sviller, og portal med utskårne planker rundt døra
function stavkirke({ x, z, b }) {
  const D = 0x3a2212, T = 0x55351f, o = { lay: L.spiler, fri: true }; for (const [w, d, y, h, n] of [[13, 19, 0, 3.4, 0], [8, 14, 5.6, 2.9, 0], [4.4, 4.4, 11, 3.3, 0]]) sider(x, z, w, d, (F, B) => { F.b(0, b + y, 0, B + 0.2, 0.24, 0.12, D, o); F.b(0, b + y + h - 0.45, 0, B + 0.2, 0.2, 0.12, D, o); for (const s of [-1, 1]) F.b(s * (B / 2 - 0.05), b + y, 0, 0.34, h - 0.1, 0.16, D, { ...o, stor: true }); });
  const F = new Vegg(x, z + 9.65, 0), p = { lay: L.puss, fri: true }; for (const s of [-1, 1]) { F.b(s * 1.32, b, 0, 0.3, 3.3, 0.24, T, { ...p, stor: true }); F.b(s * 1.32, b + 3.2, 0, 0.42, 0.16, 0.34, D, p); for (let k = 0; k < 7; k++) F.b(s * 1.32, b + 0.35 + k * 0.4, 0.23, 0.17, 0.17, 0.03, k % 2 ? 0x8a5a36 : D, { ...p, roll: 0.785 }); F.b(s * 0.62, b + 3.42, 0, 1.45, 0.2, 0.26, T, { ...p, roll: -s * 0.5 }); for (const y of [0.6, 2.2]) F.b(s * 0.6, b + y, 0.12, 0.95, 0.09, 0.03, SVART, p); } F.b(0, b, 0.11, 0.04, 2.9, 0.02, D, p); F.b(0.16, b + 1.3, 0.12, 0.05, 0.28, 0.07, SVART, p);
}
// Kanten av en bue: punkter fra venstre fot over toppen til høyre fot. spiss: to buer som møtes, ellers en ellipse.
const bue = (a, y0, ys, top, g, spiss) => { const p = [[-a - g, y0]]; if (spiss) { const R0 = 2 * a + g, T = Math.acos(a / R0); for (let k = 0; k <= 7; k++) { const t = (T * k) / 7; p.push([a - Math.cos(t) * R0, ys + Math.sin(t) * R0]); } for (let k = 6; k >= 0; k--) { const t = (T * k) / 7; p.push([-a + Math.cos(t) * R0, ys + Math.sin(t) * R0]); } } else for (let k = 0; k <= 14; k++) { const t = Math.PI * (1 - k / 14); p.push([Math.cos(t) * (a + g), ys + Math.sin(t) * (top + g)]); } p.push([a + g, y0]); return p; };
function ring(g, F, u, I, O, o0, o1, col) { const at = (p, o) => { const [x, z] = F.at(u + p[0], o); return [x, p[1], z]; }; for (let i = 0; i < I.length - 1; i++) { g.quad(at(I[i], o1), at(I[i + 1], o1), at(O[i + 1], o1), at(O[i], o1), col); g.quad(at(I[i], o0), at(I[i + 1], o0), at(I[i + 1], o1), at(I[i], o1), col); g.quad(at(O[i], o1), at(O[i + 1], o1), at(O[i + 1], o0), at(O[i], o0), col); } }
const buevindu = (g, [x, y, z, f, w, h, st]) => { if (st !== 8) return; const F = new Vegg(x, z, f), a = w / 2, ys = y + h - a * 1.73, c = 0xe2d8c4; for (const [i, o, d] of [[0, 0.16, 0.3], [0.16, 0.34, 0.18]]) ring(g, F, 0, bue(a, y, ys, 0, i, true), bue(a, y, ys, 0, o, true), 0, d, c); F.b(0, y - 0.22, 0, w + 0.9, 0.24, 0.36, c, { lay: L.puss, stor: true, fri: true }); F.b(0, y, 0.06, 0.09, h - a * 1.2, 0.08, c, { lay: L.puss, stor: true, fri: true }); };
function domkirke(g, { x: cx, z: cz, st }) {
  const H = 0xe2d8c4, F = new Vegg(cx, cz + 22.2, 0), o = { fri: true, stor: true, lay: L.kvader }; g.lay = L.kvader;
  // Portalen: tre buer utenpå hverandre, med søyler
  for (let k = 0; k < 3; k++) { const a = 1.82 + k * 0.25; ring(g, F, 0, bue(a, 0.5, 3.6, 1.16 + k * 0.25, 0), bue(a + 0.25, 0.5, 3.6, 1.41 + k * 0.25, 0), 0, 0.42 + k * 0.2, k % 2 ? 0xcfc3ab : H); }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const [px, pz] = F.at(s * (1.95 + k * 0.25), 0.5 + k * 0.2); g.cyl(px, 0.6, pz, 0.12, 0.11, 2.85, 8, H); F.b(s * (1.95 + k * 0.25), 3.42, 0.34 + k * 0.2, 0.3, 0.2, 0.32, 0xcfc3ab, o); }
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) F.b(s * 0.22 * (k + 0.5), 0.6, 0.1, 0.03, 3.6, 0.03, 0x3a2415, { fri: true, lay: L.panel }); for (const y of [1.3, 3.2]) F.b(0, y, 0.1, 3.3, 0.1, 0.05, SVART, { fri: true });
  // Rosevinduet: ring og eiker i stein
  const sirkel = (r) => Array.from({ length: 33 }, (_, i) => { const t = (i / 32) * Math.PI * 2; return [-Math.sin(t) * r, 9.6 - Math.cos(t) * r]; }); ring(g, F, 0, sirkel(2.82), sirkel(3.2), 0, 0.14, H); ring(g, F, 0, sirkel(0.42), sirkel(0.62), 0, 0.13, H); for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2; F.b(Math.sin(t) * 1.72, 9.6 + Math.cos(t) * 1.72 - 1.12, 0.075, 0.09, 2.24, 0.05, H, { roll: -t, fri: true, lay: L.puss, stor: true }); }
  // Tårnene: hjørnekjeder, bånd, konsoller under gesimsen og småspir
  for (const [tx, h, w] of [[0, 32, 8.4], [-10, 20, 6], [10, 20, 6]]) { sider(cx + tx, cz + 18, w, w, (K, B) => { K.lay = L.kvader; for (const s of [-1, 1]) K.b(s * (B / 2 - 0.42), 1.2, 0, 0.84, h - 1.9, 0.2, H, { stor: true, fri: true }); for (const y of [0.4, 0.86]) K.b(0, h * y, 0, B + 0.3, 0.3, 0.22, H, { stor: true, fri: true }); for (let k = 0; k < 8; k++) K.b(-B / 2 + ((k + 0.5) * B) / 8, h - 0.55, 0, 0.3, 0.55, 0.36, H, { fri: true }); }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = cx + tx + (a * w) / 2, pz = cz + 18 + (b * w) / 2; g.box(px, h + 0.6, pz, 0.75, 1.5, 0.75, H); g.cyl(px, h + 2.1, pz, 0.6, 0, 2.6, 4, H, Math.PI / 4); } }
  // Skipet: støttepilarenes skrå topper, murkrans og sokkelbånd
  for (const s of [-1, 1]) { const K = new Vegg(cx + s * 9, cz, s > 0 ? 1 : 3); K.lay = L.kvader; for (const zz of [-16.5, 5.5, 13]) { const u = -s * zz; K.b(u, 11.05, -0.05, 1.1, 0.14, 1.05, H, { tilt: 0.6, stor: true, fri: true }); K.b(u, 4.05, 0.05, 1.3, 0.14, 0.75, H, { tilt: 0.6, stor: true, fri: true }); } K.b(0, 13.75, 0, 36, 0.4, 0.32, H, { stor: true, fri: true }); for (let k = 0; k < 40; k++) K.b(-17.6 + k * 0.9, 13.35, 0, 0.34, 0.42, 0.24, H, { fri: true }); K.b(0, 2.9, 0, 36, 0.2, 0.16, H, { stor: true, fri: true }); }
  for (const s of [-1, 1]) { const K = new Vegg(cx, cz - 4 + s * 6, s > 0 ? 0 : 2); K.lay = L.kvader; K.b(0, 10.75, 0, 34.4, 0.4, 0.3, H, { stor: true, fri: true }); for (let k = 0; k < 38; k++) K.b(-16.7 + k * 0.9, 10.35, 0, 0.34, 0.42, 0.22, H, { fri: true }); for (const e of [-1, 1]) K.b(e * 16.6, 0.15, 0, 0.8, 10.6, 0.35, H, { stor: true, fri: true }); }
}

// ---------- Samling ----------
let built = false; export let grids = null; let sistLv = -1; const cam = new THREE.Vector3(), sist = new THREE.Vector3(1e9, 0, 0);
// Bitene samles i ruter. Hver rute er ett nett, og hver vegg i den er en gruppe som bare legges i nettet når den vender mot kameraet og er nær nok.
function mesh(mat, open, full) {
  const ruter = new Map(); for (const g of grupper) { const stor = g.slag === 2, K = stor ? FAR : NEAR, i = (v) => (stor ? Math.round(v / K) : Math.floor(v / K)), k = `${stor}${i((g.x0 + g.x1) / 2)},${i((g.z0 + g.z1) / 2)}`; let r = ruter.get(k); if (!r) ruter.set(k, (r = { stor, G: [], n: 0 })); g.n = g.a.length; for (const n of 'mca') g[n] = new Float32Array(g[n]); r.G.push(g); r.n += g.n; } grupper.length = 0;
  const box = new THREE.Box3(); return [...ruter.values()].map((r) => {
    const geo = (r.stor ? full : open).clone(), q = new THREE.InstancedMesh(geo, mat, 1), A = (n) => new THREE.InstancedBufferAttribute(new Float32Array(r.n * n), n).setUsage(THREE.DynamicDrawUsage); r.B = [q.instanceMatrix = A(16), q.instanceColor = A(3), A(1)]; geo.setAttribute('aL', r.B[2]);
    box.makeEmpty(); for (const g of r.G) { g.on = 0; box.expandByPoint(P.set(g.x0, g.y0, g.z0)); box.expandByPoint(P.set(g.x1, g.y1, g.z1)); } q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); q.count = 0; q.receiveShadow = true; q.matrixAutoUpdate = false; G.scene.add(q); r.q = q; let alt = 0; q.onBeforeShadow = () => { alt = q.count; q.count = r.sk; }; q.onAfterShadow = () => { q.count = alt; }; return r; });
}
// Ser kameraet veggen? Balkonger og gesimser stikker ut, så de store bitene får litt slingringsmonn.
const synlig = (g, R) => { const F = g.F; if (!F.alle && (cam.x - F.x) * F.s + (cam.z - F.z) * F.c < (g.slag === 2 ? -9 : -2)) return false; const dx = Math.max(g.x0 - cam.x, cam.x - g.x1, 0), dy = Math.max(g.y0 - cam.y, cam.y - g.y1, 0), dz = Math.max(g.z0 - cam.z, cam.z - g.z1, 0), l = Math.hypot(dx, dz);
  g.d = Math.hypot(l, dy); return g.d < R[g.slag] && !(F.alle && F.tak && l < g.y0 - cam.y); }; // det som står på taket, skjules av gesimsen når man er tett på
function fyll(r, R, sk) { // sk: så langt unna rekker skyggene. De nærmeste gruppene ligger først, og skyggepasset stopper der.
  let ny = false; for (const g of r.G) { const on = synlig(g, R) ? (g.d < sk ? 2 : 1) : 0; if (on !== g.on) { g.on = on; ny = true; } } if (!ny) return; let n = 0;
  for (const v of [2, 1]) { for (const g of r.G) if (g.on === v) { r.B[0].array.set(g.m, n * 16); r.B[1].array.set(g.c, n * 3); r.B[2].array.set(g.a, n); n += g.n; } if (v === 2) r.sk = n; } r.q.count = n; for (const b of r.B) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; }
}
function build(kit) {
  built = true; const { doors, tiles, nightMats } = kit, form = new Geo(false, true); for (const d of doors) keep.push([d.x - 1.5, d.x + 1.5, 0, 3.05, d.z - 1.9, d.z + 1.9]);
  list.hus.forEach(hus); list.tre.forEach((t) => t.w && trehus(t)); list.vindu.forEach(belist); list.butikk.forEach(kjopmann); list.bib.forEach(bibliotek); form.lay = L.puss; for (const v of list.vindu) buevindu(form, v); list.stav.forEach(stavkirke); list.kirke.forEach((k) => domkirke(form, k));
  const mat = fx(new THREE.MeshLambertMaterial({ color: 0xffffff }), { snow: 0.95, det: 1 }), full = new THREE.BoxGeometry(1, 1, 1), open = new THREE.BoxGeometry(1, 1, 1), ix = [...open.index.array]; open.setIndex(ix.slice(0, 30)); open.clearGroups(); full.clearGroups(); // siste side vender inn i veggen
  const fm = tiles(form.mesh(fx(new THREE.MeshLambertMaterial({ vertexColors: true }), { snow: 0.95, det: 1 }))); fm.userData.mirror = 1; G.scene.add(fm); grids = mesh(mat, open, full); grids.form = [fm];
  // Skiltene i gateplan ligger på ett ark
  const ark = canvasTex(1024, 1024, (c) => { NAVN.forEach((n, i) => { const x = (i % 2) * 512, y = (i >> 1) * 80; c.fillStyle = `#${C.set(FARGE[i % 8]).getHexString()}`; c.fillRect(x, y, 512, 80); c.fillStyle = ['#fff2d0', '#ffffff', '#ffe08a'][i % 3]; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 58; c.font = `${s}px Anton`; const w = c.measureText(n).width; if (w > 480) c.font = `${(s * 480) / w}px Anton`; c.fillText(n, x + 256, y + 44); }); });
  const sg = new Geo(); for (const [x, y, z, f, w, h, id] of signs) { const F = new Vegg(x, z, f), p = (u, v) => { const [a, b] = F.at(u, 0); return [a, v, b]; }, u0 = (id % 2) / 2, v1 = 1 - ((id >> 1) * 80) / 1024; sg.quad(p(-w / 2, y), p(w / 2, y), p(w / 2, y + h), p(-w / 2, y + h), 0xffffff, [u0, v1 - 80 / 1024, u0 + 0.5, v1]); }
  if (signs.length) { const m = new THREE.MeshLambertMaterial({ map: ark, emissive: 0xffffff, emissiveMap: ark, emissiveIntensity: 0.15 }), q = sg.mesh(m, false); q.userData.mirror = 1; G.scene.add(q); grids.form.push(q); nightMats.push([m, 1.1, 0.15]); kit.fresh(); }
}
let igjen = 0, tur = 0; const forrige = new THREE.Vector3(1e9, 0, 0);
// Kalles hvert bilde. Bygger første gang grafikken er god nok, og viser bare rutene rundt kameraet.
export function fasader(kit) {
  const Q0 = quality(); if (!built) { if (!Q0.lv) return; build(kit); } const on = Q0.lv > 0 && !G.inside, hi = Q0.lv > 1; G.camera.getWorldPosition(cam); for (const m of grids.form) m.visible = on;
  if (on) { // Rutene går på rundgang over seks bilder, så spillet ikke hakker. Hopper kameraet, tas alle med en gang.
    const alt = sistLv !== Q0.lv || cam.distanceToSquared(forrige) > 36; forrige.copy(cam); if (alt || cam.distanceToSquared(sist) > 1) { sist.copy(cam); sistLv = Q0.lv; igjen = grids.length; }
    for (let n = alt ? grids.length : Math.min(igjen, Math.ceil(grids.length / 6)); n > 0; n--, igjen--) fyll(grids[(tur = (tur + 1) % grids.length)], hi ? [70, 140, 520] : [38, 75, 170], Q0.range * 1.7 * (cam.y > 74 ? 2.6 : cam.y > 32 ? 1.7 : 1)); // smått, middels og stort
  }
  for (const r of grids) { r.q.visible = on && r.q.count > 0; r.q.userData.mirror = r.stor && hi ? 1 : 0; r.q.castShadow = r.sk > 0 && (r.stor || hi); }
}
