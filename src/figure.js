import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G, clamp, damp } from './util.js';
import { Batch, fx } from './gfx.js';
import { groundH } from './world.js';
import * as K from './body.js';
import { avatarFor, tegnAvatar, flushAvatars, fjern } from './avatar.js';
import { headGeo, beardGeo, HAIR, lipsGeo, openGeo, faceZ } from './face.js';

// Tegner menneskene. Alle deler er instansierte former, og skjelettet regnes ut her.
// Nær kameraet får folk ansikt, tommel og detaljer. Langt unna tegnes bare det som synes.
let caps, boxes, balls, cones, halos, rings, hairs, smiles, heads, beards, lips, opens, grins, rims, visors; const cut = {}, locks = {}, all = [];
const EX = 0.054, EY = 0.768, EZ = faceZ(EX, EY - 0.75), BZ = faceZ(0.054, 0.062), NZ = faceZ(0, 0.022), MZ = faceZ(0, -0.076); // øyne, bryn, neserot og munn på ansiktet
export function initFigures() {
  const m = () => fx(new THREE.MeshLambertMaterial({ color: 0xffffff }), { rim: 1 }), two = () => fx(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), { rim: 1 });
  const cap = new THREE.CapsuleGeometry(0.5, 2, 4, 10); cap.scale(1, 1 / 3, 1); caps = new Batch(cap, m(), 1600);
  boxes = new Batch(new RoundedBoxGeometry(1, 1, 1, 2, 0.22), m(), 1800); balls = new Batch(new THREE.SphereGeometry(0.5, 14, 10), m(), 3200);
  cones = new Batch(new THREE.CylinderGeometry(0.32, 0.5, 1, 16), m(), 220);
  halos = new Batch(new THREE.TorusGeometry(0.2, 0.025, 6, 22).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.7) }), 160, false);
  rings = new Batch(new THREE.CylinderGeometry(0.5, 0.5, 1, 16), m(), 500);
  hairs = new Batch(new THREE.SphereGeometry(0.5, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.5), two(), 220);
  smiles = new Batch(new THREE.TorusGeometry(0.5, 0.14, 5, 9, Math.PI).rotateZ(Math.PI), two(), 500, false);
  const v = (side) => fx(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: side ?? THREE.FrontSide }), { rim: 1 });
  heads = new Batch(headGeo(), v(), 140); beards = new Batch(beardGeo(), v(), 70); for (const k in HAIR) locks[k] = new Batch(HAIR[k](), v(THREE.DoubleSide), 160, false);
  const lay = (k, g, n, side, sh = true) => (cut[k] = new Batch(g, v(side), n, sh)), D = THREE.DoubleSide; // kropp og klær, i herre- og damefasong
  for (const [i, her] of [[0, false], [1, true]]) { lay('torso' + i, K.torso(her), 170); lay('crew' + i, K.crew(her), 60, undefined, false); lay('blazer' + i, K.blazer(her), 50, D); lay('parka' + i, K.parka(her), 90, D); lay('knitA' + i, K.knit(0, her), 60, D, false); lay('knitB' + i, K.knit(1, her), 60, D, false); lay('hand' + i, K.hand(i ? 1 : -1), 130); lay('brow' + i, K.brow(i ? 1 : -1), 140, undefined, false); }
  for (const k in K.LIMBS) lay(k, K.LIMBS[k](), k === 'neck' ? 320 : 640); lay('wings', K.wings(), 60, D, false); lay('tie', K.tie(), 40, D, false); lay('scarf', K.scarf(), 90, D); lay('hood', K.hood(), 60, D); lay('pocket', K.pocket(), 40, D, false); lay('skirt', K.pleats(), 120, D); lay('robe', K.pleats(9, 0.055), 60, D); lay('stole', K.stole(), 40, D, false); lay('apron', K.apron(), 30, D, false); lay('ruff', K.ruff(), 30, D, false); lay('shoe', K.shoe(), 440); lay('sole', K.sole(), 440, undefined, false); visors = lay('visor', K.visor(), 40, D);
  lips = { smil: lipsGeo(0.017, 0.037), rolig: lipsGeo(0.0045, 0.033), alvor: lipsGeo(-0.001, 0.031), sur: lipsGeo(-0.012, 0.032) }; for (const k in lips) lips[k] = new Batch(lips[k], v(THREE.DoubleSide), 140, false); opens = new Batch(openGeo(false), v(THREE.DoubleSide), 60, false); grins = new Batch(openGeo(true), v(THREE.DoubleSide), 80, false);
  rims = new Batch(new THREE.TorusGeometry(0.5, 0.055, 6, 24), m(), 120, false);
  all.push(rims, caps, boxes, balls, cones, halos, rings, hairs, smiles, heads, beards, opens, grins, ...Object.values(cut), ...Object.values(locks), ...Object.values(lips));
  for (const b of [caps, boxes, balls, cones, halos, rings, hairs, heads, beards, ...Object.values(cut), ...Object.values(locks)]) b.m.userData.mirror = 2; // folk speiles i vått føre på høy
}
const cc = new Map(), col = (h) => { let c = cc.get(h); if (!c) cc.set(h, (c = new THREE.Color(h))); return c; };
const A = new THREE.Matrix4(), B = new THREE.Matrix4(), H = new THREE.Matrix4(), M = new THREE.Matrix4(), L = new THREE.Matrix4(), T = new THREE.Matrix4(), E = new THREE.Euler();
const put = (batch, base, x, y, z, sx, sy, sz, c, rx = 0, rz = 0) => { if (rx || rz) { E.set(rx, 0, rz); T.makeRotationFromEuler(E); T.setPosition(x, y, z); } else T.makeTranslation(x, y, z); M.multiplyMatrices(base, T); L.makeScale(sx, sy, sz); M.multiply(L); batch.add(M, col(c)); };
const root = new THREE.Matrix4(), qa = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
const THIGH = 0.42, SHIN = 0.4, FOOT = 0.07;

// Felter i en positur: bein, knær, armer, albuer, utslag, helning, vridning, hode
const LL = 0, LR = 1, KL = 2, KR = 3, AL = 4, AR = 5, EL = 6, ER = 7, ZL = 8, ZR = 9, LEAN = 10, TW = 11, HY = 12, HP = 13, FL = 14, FR = 15, N = 16;
const q = new Float32Array(N), hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
export const ACTS = ['phone', 'laugh', 'wave', 'look', 'talk', 'sing', 'cold', 'lean', 'fold', 'nod'];
// Skrittlengde i meter. Holder føttene i takt med farten.
export const stride = (sp) => 0.26 + 0.27 * sp; // lengden på ett steg
// Gangen regnes fra føttene og opp. Foten står stille mot bakken mens kroppen går over den, og svinger så fram i en myk bue. Leddene følger av hvor foten er.
// fase 0–1 er en hel syklus for ett bein, og B er andelen foten står på bakken. Under B = 0,5 er begge føttene i lufta en kort stund, og da løper man.
const G1 = 0.398, G2 = 0.395, FH = 0.1, myk = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, syklus = (v) => { const S = 2 * stride(v); return [S, Math.min(0.58, (0.74 + 0.22 * myk(1.4, 2.6, v)) / S)]; };
function hofteH(fase, v, run) { const B = syklus(v)[1], u = fase / (Math.PI * 2) - 0.25; return 0.868 - 0.024 * myk(1.4, 3.2, v) + (0.018 * clamp(v / 1.3, 0, 1) * (1 - run) - 0.036 * run) * Math.cos(Math.PI * 4 * (u - B / 2)); }
function steg(fase, v, run, l, kn, f) {
  let u = fase / (Math.PI * 2) - 0.25; u -= Math.floor(u); const [S, B] = syklus(v), E = S * B, fram = E * 0.41, bak = E - fram, hel = -0.26 * clamp(v / 1.2, 0, 1) * (1 - run * 0.7), taa = 0.3 + 0.35 * clamp(v / 1.4, 0, 1) + run * 0.25; let z, y = 0, th;
  if (u < B) { const s = u / B; z = fram - E * s; th = hel * (1 - myk(0, 0.22, s)) + taa * myk(0.5, 1.05, s); }
  else { const s = (u - B) / (1 - B), m = -Math.min(E * (1 - B) / B, E * 1.15), a = s * s, c = a * s; z = -bak * (2 * c - 3 * a + 1) + m * (c - 2 * a + s) + fram * (3 * a - 2 * c) + m * (c - a); const h = Math.sin(Math.PI * s ** 0.8); y = h * h * (0.05 + 0.05 * clamp(v / 1.4, 0, 1) + run * 0.26); th = taa * myk(0.5, 1.05, 1) * (1 - myk(0, 0.7, s)) + hel * myk(0.35, 1, s); }
  const st = Math.sin(th), ct = Math.cos(th); if (th > 0) z += FH * st + 0.12 * (1 - ct); const D = hofteH(fase, v, run) - FH * ct - (th > 0 ? 0.085 * st : -0.05 * st) - y; let d = Math.hypot(z, D); if (d > 0.768) d = 0.768 + 0.021 * (1 - Math.exp((0.768 - d) / 0.021)); d = Math.max(d, 0.25);
  const k = Math.PI - Math.acos(clamp((G1 * G1 + G2 * G2 - d * d) / (2 * G1 * G2), -1, 1)), la = Math.atan2(-z, D) - Math.acos(clamp((G1 * G1 + d * d - G2 * G2) / (2 * G1 * d), -1, 1)); q[l] = la; q[kn] = k; q[f] = th - la - k;
}
// Høyden på hoften glir fra én positur til den neste, så ingen hopper når de stanser eller setter seg.
function hofte(p, rå) { if (p.hk !== p.key) { p.hd = p.hk === undefined || p.bt >= 1 ? 0 : p.hl - rå; p.hk = p.key; } const e = p.bt * p.bt * (3 - 2 * p.bt); return (p.hl = rå + p.hd * (1 - e)); }
export function actOf(p) {
  if (p.actT > 0) return p.act; if (p === G.player && !(p.still > 4)) return null; if (p.talk > G.t) return 'talk';
  const s = (G.t + p.seed * 3) / 6, n = Math.floor(s), r = hash(n + p.seed); return r < 0.5 ? null : r < 0.72 ? 'look' : r < 0.84 ? 'laugh' : r < 0.93 ? (p.kind === 'flock' ? 'clap' : 'look') : p.fixed ? null : 'phone';
}
// Gester til filmscenene. p.cue velger, p.cueT er sekunder siden gesten begynte.
export const CUES = ['kors', 'skuld', 'rekk', 'kast', 'fang', 'ned', 'klem', 'tromme', 'dirigent', 'orgel', 'gitar', 'peke', 'baere', 'lomme', 'varme', 'prat', 'lese'];
function gesture(p, a, t) {
  const c = p.cueT || 0, s = Math.sin(t * 2.3), arms = (l, r, el, er, zl, zr) => { q[AL] = l; q[AR] = r; q[EL] = el; q[ER] = er; q[ZL] = zl; q[ZR] = zr; };
  if (a === 'kors') arms(-0.42, -0.5, -1.62, -1.7, -0.62, -0.66); else if (a === 'skuld') { const k = Math.sin(clamp(c * 2.2, 0, Math.PI * 0.62)); arms(-0.2 * k, -0.2 * k, -1.45 * k, -1.45 * k, 0.1 + 0.34 * k, 0.1 + 0.34 * k); q[HP] = -0.06 * k; }
  else if (a === 'rekk') arms(0.05, -1.15, -0.25, -0.3, 0.1, -0.08); else if (a === 'kast') { const k = clamp(c / 0.32, 0, 1); arms(0.05, c < 0.32 ? 0.5 - 2.2 * k * k : -1.7 + clamp((c - 0.5) * 1.6, 0, 1.5), -0.25, c < 0.32 ? -1.1 : -0.25, 0.1, 0.05); }
  else if (a === 'fang') { const k = Math.sin(clamp(c * 3, 0, 1.57)); arms(-1.25 * k, -1.35 * k, -1.05, -1, -0.16, -0.16); } else if (a === 'ned') { q[HP] = 0.42; q[LEAN] = 0.05; } else if (a === 'klem') { arms(-1.3, -1.2, -0.75, -0.85, -0.3, -0.3); q[LEAN] = 0.09; }
  else if (a === 'tromme') { const b = t * 8.4; arms(-0.72 + Math.max(0, Math.sin(b)) * -0.55, -0.72 + Math.max(0, -Math.sin(b)) * -0.55, -0.95 + Math.sin(b) * 0.35, -0.95 - Math.sin(b) * 0.35, -0.05, -0.05); q[HP] = 0.1 + Math.abs(Math.sin(b)) * 0.09; }
  else if (a === 'dirigent') { const b = t * 3.3; arms(-1.25 + Math.sin(b * 2) * 0.28, -1.25 + Math.sin(b * 2) * 0.28, -0.75, -0.75, 0.18 + Math.sin(b) * 0.3, 0.18 + Math.sin(b) * 0.3); q[HP] = -0.04; } else if (a === 'orgel') arms(-1.0 + Math.sin(t * 5) * 0.07, -1.0 + Math.sin(t * 6.1) * 0.07, -0.62, -0.62, 0.02 + Math.sin(t * 1.7) * 0.16, 0.02 + Math.sin(t * 2.1) * 0.16);
  else if (a === 'gitar') arms(-0.85, -0.3, -1.35, -1.3 + Math.sin(t * 7) * 0.16, 0.18, -0.12); else if (a === 'peke') arms(0.05, -1.5, -0.25, -0.05, 0.1, 0.05); else if (a === 'baere') arms(-0.5, -0.5, -1.15, -1.15, -0.1, -0.1); else if (a === 'lomme') arms(0.14, 0.14, -0.55, -0.55, 0.12, 0.12);
  else if (a === 'varme') arms(-0.75, -0.75, -1.85, -1.85 + s * 0.05, -0.36, -0.36); else if (a === 'prat') { const k = Math.max(0, 1 - c / 3.2); arms(0.02, -0.18 - (0.22 + Math.sin(t * 2.6) * 0.16) * k, -0.3, -0.45 - (0.75 + Math.sin(t * 3.7) * 0.25) * k, 0.1, 0.06); } else if (a === 'lese') { arms(-0.55, -0.55, -1.45, -1.45, -0.2, -0.2); q[HP] = 0.24; }
}
function pose(p, t, sp) {
  q.fill(0); q[KL] = q[KR] = 0.05; q[AL] = q[AR] = 0.05; q[EL] = q[ER] = -0.22; q[ZL] = q[ZR] = 0.1; let k = 'idle', gh = 0;
  if (p.pose === 'sit' && !(p.dance > 0)) { k = 'sit'; q[LL] = q[LR] = p.car ? -1.6 : -1.45; q[KL] = q[KR] = p.car ? 0.3 : 1.3; q[AL] = q[AR] = p.car ? -1.1 : -0.55; q[EL] = q[ER] = p.car ? -0.35 : -0.9; q[HY] = p.car ? 0 : Math.sin(t * 0.5) * 0.3; } else if (p.state === 'fall') { k = 'fall'; q[LL] = Math.sin(t * 9) * 0.5; q[LR] = -q[LL]; q[AL] = -2.4; q[AR] = -2; q[ZL] = q[ZR] = 0.7; } else if (p.state === 'dance' || p.dance > 0) {
    k = 'dance'; const s = Math.sin(t * 9), v = Math.floor(p.seed) % 3; q[LL] = s * 0.25; q[LR] = -q[LL]; q[KL] = 0.3 + s * 0.25; q[KR] = 0.3 - s * 0.25; q[TW] = s * 0.25; q[HP] = Math.abs(s) * 0.15;
    if (v === 0) { q[AL] = q[AR] = -2.7 + s * 0.25; q[ZL] = q[ZR] = 0.35; q[EL] = q[ER] = -0.3 - s * 0.2; } else if (v === 1) { q[AL] = q[AR] = -1.9; q[ZL] = q[ZR] = 0.05 + Math.abs(s) * 0.35; q[EL] = q[ER] = -0.7; } else { q[AL] = -1.6 + s * 0.9; q[AR] = -1.6 - s * 0.9; q[EL] = q[ER] = -1; q[ZL] = q[ZR] = 0.3; }
  } else if (!p.grounded && p.y > groundH(p.x, p.z) + 0.3) { k = 'air'; q[LL] = -0.7; q[LR] = 0.3; q[KL] = 1; q[KR] = 0.7; q[AL] = -1; q[AR] = -0.8; q[ZL] = q[ZR] = 0.6; } else if (sp > 0.3) {
    k = 'go'; const v = p.gs = G.t - (p.drawn ?? -9) > 0.5 || p.gs === undefined ? sp : damp(p.gs, sp, 9, G.dt), s = Math.sin(p.phase), run = clamp((v - 2) / 3.5, 0, 1); steg(p.phase, v, run, LL, KL, FL); steg(p.phase + Math.PI, v, run, LR, KR, FR); gh = hofteH(p.phase, v, run);
    const w = (0.16 + 0.3 * clamp(v / 1.5, 0, 1)) + run * 0.35; q[AL] = s * w + run * 0.12; q[AR] = -s * w + run * 0.12; q[EL] = -0.34 - run * 1.25 + s * (0.1 + run * 0.18); q[ER] = -0.34 - run * 1.25 - s * (0.1 + run * 0.18); q[ZL] = q[ZR] = 0.08 + run * 0.06; q[LEAN] = 0.02 + run * 0.17; q[TW] = s * (0.05 + run * 0.09); q[HP] = -q[LEAN] * 0.7; q[HY] = -q[TW] * 0.8;
  } else { q[AL] += Math.sin(t * 1.3) * 0.03; q[AR] -= Math.sin(t * 1.3) * 0.03; q[LEAN] = Math.sin(t * 1.7) * 0.012; q[TW] = Math.sin(t * 0.4) * 0.05; }
  const act = p.cue !== undefined ? p.cue || null : k === 'idle' || (k === 'go' && sp < 2.4 && p.actT > 0) || (k === 'sit' && !p.car) ? actOf(p) : null; let mood = 0;
  if (act === 'phone') { q[AR] = -1.9; q[ER] = -2.1; q[ZR] = -0.12; q[HY] = -0.12; q[HP] = 0.08; } else if (act === 'laugh') { const s = Math.sin(t * 17); q[AL] = q[AR] = -0.45; q[EL] = q[ER] = -1.55; q[ZL] = q[ZR] = -0.22; q[LEAN] = -0.09 + s * 0.022; q[HP] = -0.24 + s * 0.05; mood = 2; } else if (act === 'wave') { q[AR] = -2.75; q[ER] = -0.35; q[ZR] = 0.32 + Math.sin(t * 11) * 0.3; mood = 1; } else if (act === 'look') q[HY] = Math.sin(t * 0.9) * 0.85; else if (act === 'talk') { q[AR] = -0.45 + Math.sin(t * 2.6) * 0.22; q[ER] = -1.1 + Math.sin(t * 3.7) * 0.3; q[AL] = -0.25; q[EL] = -0.75 + Math.sin(t * 2.1) * 0.25; q[HP] = Math.sin(t * 4.3) * 0.05; } else if (act === 'clap') { const s = Math.abs(Math.sin(t * 7)); q[AL] = q[AR] = -0.95; q[EL] = q[ER] = -0.8; q[ZL] = q[ZR] = -0.42 + s * 0.3; mood = 1; }
  else if (act === 'sing') { const s = Math.sin(t * 2.1); q[AL] = -0.75 + s * 0.25; q[AR] = -0.75 - s * 0.25; q[ZL] = q[ZR] = 0.42; q[EL] = q[ER] = -0.7; q[HP] = -0.16; q[TW] = s * 0.12; mood = 2; } else if (act === 'cold') { const s = Math.sin(t * 31) * 0.02; q[AL] = q[AR] = -0.62; q[EL] = q[ER] = -1.75; q[ZL] = q[ZR] = -0.3 + s; q[LEAN] = 0.09 + s; q[HP] = 0.12; q[KL] = q[KR] = 0.12; } else if (act === 'fold') { q[AL] = -0.55; q[AR] = -0.62; q[EL] = -1.6; q[ER] = -1.55; q[ZL] = q[ZR] = -0.42; } else if (act === 'nod') q[HP] = 0.08 + Math.max(0, Math.sin(t * 6)) * 0.16;
  else if (act === 'lean') { q[LEAN] = -0.12; q[LL] = 0.16; q[KL] = 0.02; q[LR] = -0.42; q[KR] = 1.05; q[AL] = q[AR] = -0.5; q[EL] = q[ER] = -1.6; q[ZL] = q[ZR] = -0.4; q[HP] = 0.06; } else if (act) gesture(p, act, t);
  if (p.aim > 0) { q[AR] = -1.55 + (p.aimPitch || 0); q[ER] = -0.05; q[ZR] = 0; if (p.aimBoth) { q[AL] = -1.5; q[ZL] = -0.3; q[EL] = -0.3; } }
  if (p.shout > 0) { q[AL] = q[AR] = -2.5; q[ZL] = q[ZR] = 0.6; q[EL] = q[ER] = -0.1; mood = 2; }
  if (p.kind === 'actor') { if (act !== 'ned') q[HY] = p.gy || 0; q[HP] += p.gp || 0; } else if (k === 'idle' && act !== 'look' && p !== G.player && G.player && !p.look.dummy && !G.stage) { const dx = G.focus.x - p.x, dz = G.focus.z - p.z; if (dx * dx + dz * dz < 36) { let a = Math.atan2(dx, dz) - p.h; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.9) q[HY] = clamp(a, -1.1, 1.1); } }
  if (p.gaze) { const dx = p.gaze.x - p.x, dz = p.gaze.z - p.z, a = Math.atan2(dx, dz) - p.h, w = Math.atan2(Math.sin(a), Math.cos(a)); p.gz = damp(p.gz || 0, Math.abs(w) < 2.1 && k !== 'fall' && k !== 'dance' ? clamp(w, -1.15, 1.15) : 0, 7, G.dt); q[HY] = p.gz; } else p.gz = 0;
  // Myk overgang når noen bytter fra én positur til en annen
  const key = k + (act || '') + (p.aim > 0 ? 'a' : '') + (p.shout > 0 ? 's' : ''); if (!p.j) { p.j = new Float32Array(N); p.from = new Float32Array(N); p.key = key; p.bt = 1; p.drawn = G.t; } if (key !== p.key) { p.from.set(p.j); p.key = key; p.bt = 0; }
  p.bt = G.t - p.drawn > 0.5 ? 1 : Math.min(1, p.bt + G.dt * 5.5); p.drawn = G.t; const e = p.bt * p.bt * (3 - 2 * p.bt); for (let i = 0; i < N; i++) p.j[i] = p.from[i] + (q[i] - p.from[i]) * e;
  const g = p.y; p.ys = p.grounded === false || p.car || p.ys === undefined || Math.abs(g - p.ys) > 0.45 || G.t - (p.yt ?? -9) > 0.3 ? g : damp(p.ys, g, 16, G.dt); p.yt = G.t; // fortauskanter tas i ett mykt steg
  return { k, act, gh, hofte, mood: k === 'dance' ? 2 : k === 'fall' ? -1 : mood };
}
function limb(base, x, y, z, rx, rz, l1, bend, l2, r1, r2, c1, c2, g1, g2) { // etterlater A ved håndleddet eller ankelen
  E.set(rx, 0, rz); T.makeRotationFromEuler(E); T.setPosition(x, y, z); A.multiplyMatrices(base, T); put(g1, A, 0, -l1 / 2, 0, r1 * 2, l1 + r1, r1 * 2, c1);
  T.makeRotationX(bend); T.setPosition(0, -l1, 0); A.multiply(T); put(g2, A, 0, -l2 / 2, 0, r2 * 2, l2 + r2, r2 * 2, c2);
}
const depth = (l, k, f) => THIGH * Math.cos(l) + SHIN * Math.cos(l + k) + FOOT + Math.abs(Math.sin(l + k + f)) * 0.09;

// Strekker armen til et punkt i verden, så to hender kan møtes. grip: { s: -1 | 1, x, y, z, k: styrke 0–1 }
const inv = new THREE.Matrix4(), aim = { r: 0, z: 0, e: 0 };
export function reach(g, sx, a0, z0, e0, base = B, sy = 0.5, l1 = 0.29, l2 = 0.31) {
  aim.r = a0; aim.z = z0; aim.e = e0; if (!g || !(g.k > 0.01)) return aim; pv.set(g.x, g.y, g.z).applyMatrix4(inv.copy(base).invert()); const x = pv.x - sx, y = pv.y - sy, z = pv.z, d = clamp(Math.hypot(x, y, z), 0.12, l1 + l2 - 0.006), f = d / (Math.hypot(x, y, z) || 1);
  const e = -Math.acos(clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)), a = l1 + l2 * Math.cos(e), b = -l2 * Math.sin(e), rz = Math.asin(clamp((x * f) / Math.max(a, 0.05), -1, 1)); let rx = Math.atan2(z * f, y * f) - Math.atan2(b, -a * Math.cos(rz)); rx = Math.atan2(Math.sin(rx), Math.cos(rx)); if (rx > 1.4) rx -= Math.PI * 2;
  aim.r = a0 + (rx - a0) * g.k; aim.z = z0 + (rz - z0) * g.k; aim.e = e0 + (e - e0) * g.k; return aim;
}
// Uttrykk: stemning (2 er latter), brynenes høyde og helning, munnens bue og bredde
const FEEL = { rolig: [0, 0, -0.1, 0.02, 0.075], varm: [1, 0.004, -0.2, 0.05, 0.092], glad: [1, 0.012, -0.14, 0.068, 0.1], ler: [2, 0.014, -0.16, 0.07, 0.1], alvor: [0, -0.004, 0.04, 0.008, 0.07], trist: [0, 0.006, -0.42, -0.034, 0.07], sint: [0, -0.012, 0.36, -0.016, 0.075], undrer: [0, 0.024, -0.24, 0.014, 0.05] };
export function drawPerson(p, d = 0) {
  const av = avatarFor(p, d); if (av?.vent) return; if (!av) p.gml = true; const k = av ? p.look : fjern(p), t = G.t + p.seed, sp = Math.hypot(p.vx, p.vz), near = d < 17, mid = d < 45, st = pose(p, t, sp), j = p.j, sit = st.k === 'sit', fat = k.wide || 1, robe = k.robe, skirt = k.skirt, her = k.her ?? (k.long || ['long', 'bob', 'bun', 'braids'].includes(k.hs)), hi = her ? 1 : 0;
  if (av) { tegnAvatar(av, p, st, t, sp); if (p.blessed || p.halo || k.halo) put(halos, av.hodeM, 0, 0.27 + Math.sin(t * 3) * 0.02, 0, 0.8, 0.8, 0.8, 0xffffff); if (st.act === 'phone') { M.copy(av.haandM); put(boxes, av.haandM, ...av.tlf, 0.012, 0.145, 0.07, 0x15151a); } return; }
  // Hoftene følger det beinet som står på bakken, så føttene verken svever eller synker.
  let hip = sit ? 0.47 : st.k === 'fall' || st.k === 'air' ? 0.9 : Math.max(depth(j[LL], j[KL], j[FL]), depth(j[LR], j[KR], j[FR])); if (st.gh) hip = st.gh; if (st.k === 'dance') hip += Math.abs(Math.sin(t * 9)) * 0.05; hip = st.hofte(p, hip);
  E.set(0, p.h + j[TW] * 0.3, 0); qa.setFromEuler(E); root.compose(pv.set(p.x, p.ys ?? p.y, p.z), qa, sv.setScalar(k.size || 1));
  if (p.tilt) { T.makeRotationX(-p.tilt * Math.PI / 2); T.setPosition(0, p.tilt * 0.15, 0); root.multiply(T); }
  const { pants, shirt, skin } = k, legs = robe ? shirt : skirt ? k.tights ?? skin : pants, shoe = k.shoes || 0x2a2622, lr = skirt ? 0.07 : 0.085 * Math.sqrt(fat);
  for (const s of [-1, 1]) { const i = s < 0 ? 0 : 1; limb(root, s * 0.095 * fat, hip, 0, j[LL + i], 0, THIGH, j[KL + i], SHIN, lr, lr * 0.76, sit && skirt ? k.skirt : legs, robe ? pants : legs, cut.thigh, skirt || k.knee ? cut.calf : cut.trouser); T.makeRotationX(j[FL + i]); T.setPosition(0, -SHIN, 0); A.multiply(T); if (mid) { put(cut.shoe, A, 0, 0, 0, 1.12, 1, 1, shoe); put(cut.sole, A, 0, 0, 0, 1.12, 1, 1, k.sole ?? 0xe9e4da); } else put(balls, A, 0, -0.015, 0.065, 0.115, 0.1, 0.29, shoe); }
  E.set(j[LEAN], j[TW], 0); T.makeRotationFromEuler(E); T.setPosition(0, hip, 0); B.multiplyMatrices(root, T); const top = k.jacket ?? shirt, w = 0.43 * fat, dp = 0.255 * (0.5 + fat / 2) * (fat > 1.08 ? 1.12 : 1);
  put(balls, B, 0, -0.035, 0, (her ? 0.33 : 0.315) * fat, 0.2, 0.2 * fat, robe ? shirt : skirt || pants); const fd = dp / 0.255, on = (g, c, e = 1) => put(g, B, 0, 0, 0, fat * e, 1, fd * e, c); on(cut['torso' + hi], k.jacket !== undefined ? shirt : top);
  if (skirt && !sit) { const l = k.long2 ? 0.72 : 0.42; put(cut.skirt, B, 0, 0.1 - l / 2, 0, (k.long2 ? 0.66 : 0.52) * fat, l, (k.long2 ? 0.6 : 0.46) + Math.min(sp, 6) * 0.05, skirt); if (k.apron && mid) on(cut.apron, k.apron); }
  if (robe && !sit) put(cut.robe, B, 0, -0.28, 0, 0.62 + Math.min(sp, 4) * 0.04, 0.74, 0.52 + Math.min(sp, 4) * 0.07, shirt);
  if (mid) {
    const suit = k.suit || k.tie !== undefined; if (k.jacket !== undefined) { on(cut[(suit ? 'blazer' : 'parka') + hi], k.jacket); if (near && suit) for (let i = 0; i < 2; i++) put(balls, B, 0.012, 0.15 - i * 0.075, dp * 0.52, 0.018, 0.018, 0.01, 0x15120f); }
    if (near && !robe && !k.scarf && !k.ruff) { if (k.tie !== undefined || k.wings) { on(cut.wings, shirt); if (k.tie !== undefined) on(cut.tie, k.tie); } else if (!k.collar) on(cut['crew' + hi], k.band2 ?? k.band ?? shirt); } if (k.hood) { on(cut.hood, shirt); if (near) on(cut.pocket, shirt); }
    if (k.band !== undefined && k.jacket === undefined) { on(cut['knitA' + hi], k.band); on(cut['knitB' + hi], k.band2 ?? k.band); }
    if (k.collar) put(rings, B, 0, 0.6, 0, 0.16, 0.05, 0.16, k.collar); if (k.ruff) on(cut.ruff, 0xffffff);
    if (k.stole) on(cut.stole, k.stole); if (k.silver && near) for (let i = 0; i < 3; i++) put(balls, B, 0, 0.42 - i * 0.09, dp * 0.52, 0.05, 0.05, 0.025, 0xdfe6ee); if (k.scarf) { on(cut.scarf, k.scarf, k.jacket !== undefined ? 1.06 : 1); }
    if (k.bag) put(boxes, B, 0, 0.31, -0.2, 0.32, 0.4, 0.16, k.bag);
  }
  put(cut.neck, B, 0, 0.61, 0.004, her ? 0.108 : 0.13, 0.17, her ? 0.112 : 0.132, skin, 0.1);
  // Hodet
  E.set(j[HP], j[HY], 0); T.makeRotationFromEuler(E); T.setPosition(0, 0.6, 0); H.multiplyMatrices(B, T); T.makeTranslation(0, -0.56, 0); H.multiply(T);
  const F = p.feel && FEEL[p.feel]; if (F) st.mood = F[0]; const talk = p.talk > G.t || (G.speaker && (G.speaker === p.name || G.speaker === k.name)), hw = her ? 0.965 : 1.03;
  if (near) face(p, k, st, F, t, talk, her, hw); else { put(balls, H, 0, 0.75, 0, 0.27, 0.31, 0.29, skin); if (mid) { put(balls, H, 0, 0.67, 0.02, 0.2, 0.17, 0.21, skin); put(balls, H, 0, 0.718, 0.145, 0.034, 0.05, 0.05, skin); for (const s of [-1, 1]) { put(balls, H, s * EX, EY, 0.126, 0.05, 0.042, 0.03, 0xffffff); put(balls, H, s * EX, EY, 0.136, 0.028, 0.032, 0.02, k.iris || 0x2a1a12); } } }
  hair(k, mid, near, hw);
  if (k.shades) { for (const s of [-1, 1]) { put(boxes, H, s * 0.055, 0.768, EZ + 0.022, 0.088, 0.056, 0.02, 0x0c0c0e, 0, -s * 0.06); put(boxes, H, s * 0.126, 0.778, 0.062, 0.006, 0.01, 0.13, 0x0c0c0e); } put(boxes, H, 0, 0.782, EZ + 0.026, 0.05, 0.009, 0.012, 0x0c0c0e); }
  if (p.blessed || p.halo || k.halo) put(halos, H, 0, 1.1 + Math.sin(t * 3) * 0.02, 0, 1, 1, 1, 0xffffff);
  // Armer og hender
  const sl = k.sleeve ?? top, sh = k.vest ? k.sleeve : top; for (const s of [-1, 1]) { const i = s < 0 ? 0 : 1, sx = s * (her ? 0.19 : 0.203) * (0.4 + fat * 0.6), v = reach(p.grip?.find((g) => g.s === s), sx, j[AL + i], s * j[ZL + i], j[EL + i]); limb(B, sx, 0.5, 0, v.r, v.z, 0.29, v.e, 0.25, her ? 0.055 : 0.063, her ? 0.044 : 0.05, sh, sl, cut.arm, cut.fore); if (near) { const z = k.gloves !== undefined ? 1.12 : her ? 0.94 : 1.06; put(cut['hand' + i], A, 0, -0.248, 0, z, z, z, k.gloves ?? skin); if (sl !== skin) put(rings, A, 0, -0.246, 0, her ? 0.074 : 0.084, 0.022, her ? 0.074 : 0.084, k.cuff ?? sl); } else put(balls, A, 0, -0.3, 0.005, 0.055, 0.14, 0.085, k.gloves ?? skin); if (s > 0 && st.act === 'phone') put(boxes, A, -0.045, -0.33, 0.01, 0.03, 0.17, 0.08, 0x15151a); }
}
const mixc = new Map(), blend = (a, b, f) => { const q = a * 31 + b * 7 + f; let c = mixc.get(q); if (c === undefined) { const m = (n) => Math.round(((a >> n) & 255) * (1 - f) + ((b >> n) & 255) * f); mixc.set(q, (c = (m(16) << 16) | (m(8) << 8) | m(0))); } return c; };
// Ansiktet på nært hold: modellert hode, øyne med lokk og vipper, bryn, lepper og ører.
function face(p, k, st, F, t, talk, her, hw) {
  if (k.dummy) { put(heads, H, 0, 0.75, 0, hw, 1, 1, k.skin); return; } // utstillingsdukke
  const skin = k.skin, laugh = st.mood === 2, sad = st.mood < 0 && !F, cyc = (t * 0.27) % 1, shut = laugh ? 0.55 : cyc > 0.965 ? 1 : 0, wide = p.feel === 'undrer' ? 0.006 : p.feel === 'glad' ? 0.002 : p.feel === 'sint' ? -0.003 : 0, dark = blend(skin, 0x1c0f0a, her ? 0.86 : 0.55), up = (st.mood > 0 || talk ? 0.004 : 0) + (F ? F[1] * 0.6 : 0);
  put(heads, H, 0, 0.75, 0, hw, 1, 1, skin);
  for (const s of [-1, 1]) {
    const x = s * EX * hw; put(balls, H, x, EY, EZ - 0.004, 0.05, 0.039, 0.032, 0xf4f1ec); put(balls, H, x - s * 0.001, EY, EZ + 0.0055, 0.027, 0.029, 0.0145, k.iris || 0x3a2416); put(balls, H, x - s * 0.001, EY, EZ + 0.0095, 0.0135, 0.0145, 0.009, 0x080607); put(balls, H, x + 0.005, EY + 0.0065, EZ + 0.0125, 0.0062, 0.0062, 0.0035, 0xffffff);
    const ly = EY + 0.0205 + wide - shut * 0.0165, lh = 0.03 + shut * 0.022; put(balls, H, x, ly, EZ - 0.002 + shut * 0.002, 0.06, lh, 0.036, blend(skin, 0x7a4030, 0.1), 0.1); put(balls, H, x, EY - 0.0235 + (st.mood > 0 ? 0.0035 : 0), EZ - 0.0045, 0.056, 0.02, 0.028, skin);
    put(smiles, H, x, ly - lh * 0.36 - shut * 0.004, EZ + 0.011, 0.054, shut > 0.8 ? 0.012 : -0.017, 0.05, dark); if (her) put(balls, H, x + s * 0.0275, ly - 0.009, EZ + 0.004, 0.016, 0.006, 0.01, dark, 0, s * 0.5);
    const base = k.hair ?? 0x5a4030, brow = blend(base, base > 0xb0a090 ? 0x8a7f70 : 0x20120a, 0.25), tl = F ? F[2] * (F[2] < 0 && F[2] > -0.4 ? 0.3 : 0.9) : sad ? -0.4 : p.kind === 'verge' ? 0.3 : 0, a = s * tl, th = her ? 0.82 : 1.2; put(cut['brow' + (s < 0 ? 0 : 1)], H, s * K.BROW[0] * hw, 0.75 + K.BROW[1] + up, BZ, hw, th, 1, brow, 0, a);
    put(balls, H, s * 0.133 * hw, 0.752, -0.008, 0.03, 0.068, 0.046, skin, 0.15, -s * 0.16); put(balls, H, s * 0.143 * hw, 0.754, 0.001, 0.014, 0.04, 0.024, blend(skin, 0x8a3a30, 0.28), 0.15, -s * 0.16);
  }
  const lip = blend(skin, her ? 0xa82a3c : 0x9a4038, her ? 0.55 : 0.3), my = 0.75 - 0.076, amp = Math.abs(Math.sin(t * 13) * Math.sin(t * 5.1));
  if (talk) put(opens, H, 0, my, MZ, hw * (0.86 - amp * 0.16), 0.3 + amp * 1.0, 1, lip); else if (laugh) put(grins, H, 0, my + 0.002, MZ, hw * 1.12, 1.25, 1, lip); else put(lips[sad || (F && F[3] < 0) ? 'sur' : F ? (F[3] > 0.04 ? 'smil' : F[3] > 0.012 ? 'rolig' : 'alvor') : p.blessed || st.mood > 0 ? 'smil' : 'rolig'], H, 0, 0.75, 0, hw, 1, 1, lip);
  if (k.glasses) { const gz = EZ + 0.024; for (const s of [-1, 1]) { put(rims, H, s * 0.055, EY, gz, 0.076, 0.062, 0.07, 0x2a2228); put(boxes, H, s * 0.122 * hw, EY + 0.006, 0.062, 0.006, 0.008, 0.13, 0x22222a, 0, 0); } put(boxes, H, 0, EY + 0.008, Math.max(gz, NZ + 0.004), 0.034, 0.007, 0.007, 0x22222a); }
}
function hair(k, mid, near, hw) {
  const c = k.hair, hatted = k.lue || k.hjelm || k.hat || k.mitra || k.kaps !== undefined;
  if (c !== null && c !== undefined) {
    const s = k.hs || (k.long ? 'long' : 'short'), form = s === 'bald' ? 'krans' : s === 'long' || s === 'bob' ? s : hatted || s === 'bun' || s === 'pony' || s === 'braids' ? 'tight' : s;
    if (mid) put(locks[form], H, 0, 0.75, 0, hw, 1, 1, c); else { if (s !== 'bald') put(hairs, H, 0, 0.755, -0.012, 0.315, hatted ? 0.31 : 0.35, 0.335, c); if (s === 'long') put(boxes, H, 0, 0.64, -0.105, 0.29, 0.42, 0.12, c); if (s === 'bob') put(balls, H, 0, 0.72, -0.05, 0.35, 0.33, 0.3, c); }
    if (s === 'bun') { if (!hatted) put(balls, H, 0, 0.95, -0.08, 0.16, 0.15, 0.16, c); } if (s === 'pony') { put(caps, H, 0, 0.7, -0.2, 0.09, 0.34, 0.09, c, 0.25); }
    if (s === 'braids') for (const e of [-1, 1]) { for (let i = 0; i < (mid ? 9 : 2); i++) put(balls, H, e * (0.128 + (mid ? (i % 2 ? 0.007 : -0.007) : 0.02)), 0.7 - i * (mid ? 0.034 : 0.12), 0.0 + Math.min(i, 5) * 0.012, 0.05 - i * 0.0018, mid ? 0.062 : 0.16, 0.05 - i * 0.0018, c, 0, e * (i % 2 ? 0.5 : -0.5)); if (near) put(rings, H, e * 0.128, 0.405, 0.06, 0.034, 0.016, 0.034, 0xd0303c); }
    if (s === 'curly' && !hatted && !mid) for (let i = 0; i < 5; i++) { const a = i * 2.4, r = 0.05 + i * 0.011; put(balls, H, Math.cos(a) * r, 0.98 - i * 0.022, Math.sin(a) * r - 0.045, 0.16, 0.15, 0.16, c); }
  }
  if (k.beard) { if (near) put(beards, H, 0, 0.75, 0, hw, 1, 1, k.beard); else put(balls, H, 0, 0.65, 0.05, 0.215, 0.17, 0.2, k.beard); }
  if (k.lue) { put(hairs, H, 0, 0.79, -0.012, 0.35, 0.36, 0.36, k.lue); put(rings, H, 0, 0.845, -0.01, 0.325, 0.055, 0.34, k.lue2 ?? 0xf2efe6, -0.12); put(balls, H, 0, 0.99, -0.06, 0.1, 0.1, 0.1, 0xffffff); }
  if (k.hjelm) { put(hairs, H, 0, 0.79, -0.012, 0.35, 0.38, 0.37, k.hjelm); put(rings, H, 0, 0.85, -0.01, 0.34, 0.03, 0.355, k.hjelm); }
  if (k.kaps !== undefined) { put(hairs, H, 0, 0.785, -0.012, 0.325, 0.36, 0.345, k.kaps); put(visors, H, 0, 0.862, 0, 1, 1, 1, k.kaps2 ?? k.kaps, 0.12); if (near) put(balls, H, 0, 0.963, -0.02, 0.02, 0.012, 0.02, k.kaps2 ?? k.kaps); } if (k.krans) for (let i = 0; i < 14; i++) { const a = i * 0.449; put(balls, H, Math.sin(a) * 0.142, 0.868 - Math.cos(a) * 0.012, Math.cos(a) * 0.148 - 0.012, 0.05, 0.045, 0.05, i % 2 ? 0x4f8a4a : [0xff8fb8, 0xfff2d8, 0xffc53d][i % 3]); }
  if (k.hat) { put(rings, H, 0, 0.885, 0, 0.48, 0.02, 0.48, k.hat); put(rings, H, 0, 0.955, 0, 0.29, 0.14, 0.3, k.hat); } if (k.mitra) { put(boxes, H, 0, 1.01, 0, 0.28, 0.32, 0.2, k.mitra); put(boxes, H, 0, 1.01, 0, 0.05, 0.33, 0.21, 0xffd23f); }
}
export const drawBall = (x, y, z, sx, sy, sz, c, r = 0) => { E.set(r, r * 0.7, 0); qa.setFromEuler(E); M.compose(pv.set(x, y, z), qa, sv.set(sx, sy, sz)); balls.add(M, col(c)); };
export const drawBox = (x, y, z, sx, sy, sz, c, r = 0, ry = 0) => { E.set(r, ry, 0); qa.setFromEuler(E); M.compose(pv.set(x, y, z), qa, sv.set(sx, sy, sz)); boxes.add(M, col(c)); };
export const figureLoad = () => all.map((b) => [b.m.count, b.max]);
export function flushPeople() { for (const b of all) b.flush(); flushAvatars(); }
