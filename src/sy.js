// Syr sammen hode, kropp og klær til én figur. Bare regning, så det kan kjøres i en egen tråd (arbeider.js).
import { plagg } from './plagg.js';
export const B = { pel: 0, sp: 1, sp1: 2, sp2: 3, neck: 4, head: 5, eyeL: 6, eyeR: 7, arm: [8, 18], leg: [28, 32] }, NB = 36; // arm og leg: [venstre, høyre]
const HALS = [[0, 1.521, -0.012], [0, 1.454, -0.072]]; // mann, kvinne
export function sy(H, K, X) {
  const nH = H.n, nK = K.n, L = []; for (let i = 0; i < NB; i++) L.push([K.ledd[i * 3] / 100, K.ledd[i * 3 + 1] / 100, K.ledd[i * 3 + 2] / 100]);
  const a = HALS[H.kvinne ? 1 : 0], b = HALS[K.kvinne ? 1 : 0], off = [0, b[1] - a[1], b[2] - a[2]], hs = K.kvinne || !H.kvinne ? 1 : 1.04; if (off[1]) for (const i of [B.eyeL, B.eyeR]) L[i] = [Math.sign(L[i][0]) * 0.0302 * hs, (1.612 - a[1]) * hs + b[1], (0.029 - a[2]) * hs + b[2]];
  const P = [], N = [], U = [], S = [], W = [], D = [], I0 = [], I1 = [], I2 = [], rom = { P, N, U, S, W, D, I0, I1, L, nH, H, K, off, X };
  for (let i = 0; i < nH; i++) { P.push((H.pos[i * 3] / 3e4 - a[0]) * hs + b[0], (H.pos[i * 3 + 1] / 3e4 + 0.9 - a[1]) * hs + b[1], (H.pos[i * 3 + 2] / 3e4 - a[2]) * hs + b[2]); D.push(H.del[i], 1, 0.6, 0); }
  for (let i = 0; i < nK; i++) { P.push(K.pos[i * 3] / 3e4, K.pos[i * 3 + 1] / 3e4 + 0.9, K.pos[i * 3 + 2] / 3e4); D.push(K.del[i], 1, 0.8, 0); }
  for (const q of [H, K]) { for (let i = 0; i < q.n; i++) N.push(q.nor[i * 3] / 127, q.nor[i * 3 + 1] / 127, q.nor[i * 3 + 2] / 127); for (const v of q.uv) U.push(v / 65535); S.push(...q.si); for (const v of q.sw) W.push(v / 255); }
  // Halsen klippes like under kragen, så hud og hals aldri stikker ut gjennom klærne.
  const krage = (x, z) => { const v = (Math.atan2(x, z - (K.kvinne ? -0.055 : 0)) / Math.PI) * 18, i = Math.round(v); return Math.min(...[-1, 0, 1].map((e) => K.krage[(((i + e) % 36) + 36) % 36] || 200)); };
  const under = (i) => { if (D[i * 4] === 5) return true; if (D[i * 4] !== 3) return false; const y = P[i * 3 + 1] * 100, k = krage(P[i * 3], P[i * 3 + 2]); return k < 190 && y < k - 1.6; };
  const inn = (ut, src, o) => { for (let t = 0; t < src.length; t += 3) { const q = [src[t] + o, src[t + 1] + o, src[t + 2] + o]; if (!o && q.every(under)) continue; if (rom.skjul && q.every(rom.skjul)) continue; ut.push(...q); } };
  const etter = plagg(rom); inn(I0, H.i0, 0); inn(I0, K.i0, nH); inn(I1, H.i1, 0); inn(I1, K.i1, nH); inn(I2, H.i2 || H.i1, 0); inn(I2, K.i2 || K.i1, nH); etter?.(); for (let t = 0; t < I1.length; t += 3) if (I1[t] >= nH + nK) I2.push(I1[t], I1[t + 1], I1[t + 2]);
  const stor = P.length / 3 > 65535, I = [I0, I1, I2].map((q) => (stor ? new Uint32Array(q) : new Uint16Array(q)));
  return { nH, L, P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), S: new Uint8Array(S), W: new Float32Array(W), D: new Float32Array(D), I };
}
