// Motortypene, og en kort sløyfe med tenningene til hver av dem. Bare regning, så det kan kjøres i en egen tråd (arbeider.js).
const even = (n) => Array.from({ length: n }, (_, i) => i / n), CYC = 12;
export const REF = 3000;
export const KIND = {
  rekke5: { fire: even(5), idle: 820, red: 5200, sub: 1.25, res: [75, 150, 300], bright: 1, rough: 0.16, gears: 5 },
  bokser: { fire: [0, 0.225, 0.5, 0.735], idle: 900, red: 4300, sub: 1, res: [80, 165, 320], bright: 0.9, rough: 0.3, gears: 4, rattle: 0.5 },
  diesel: { fire: even(6), idle: 620, red: 2500, sub: 1.5, res: [60, 120, 240], bright: 0.8, rough: 0.2, gears: 5, rattle: 1 },
  v10: { fire: [0, 0.09, 0.2, 0.29, 0.4, 0.49, 0.6, 0.69, 0.8, 0.89], idle: 1050, red: 5600, sub: 1, res: [85, 190, 420], bright: 1.35, rough: 0.12, gears: 6, pop: 1 },
  v12: { fire: even(12), idle: 780, red: 4600, sub: 1, res: [70, 160, 340], bright: 1.1, rough: 0.12, gears: 6, pop: 0.5 },
  v8: { fire: [0, 0.1, 0.25, 0.375, 0.5, 0.64, 0.75, 0.875], idle: 680, red: 4300, sub: 1, res: [60, 130, 290], bright: 1.05, rough: 0.26, gears: 5, pop: 0.8 },
  v6: { fire: [0, 0.15, 0.333, 0.483, 0.667, 0.817], idle: 800, red: 5000, sub: 1.5, res: [75, 160, 320], bright: 1.05, rough: 0.16, gears: 6, pop: 0.4 },
};
export function smell(sr, id, hard) {
  const K = KIND[id], cyc = Math.round((sr * 120) / REF), n = cyc * CYC, d = new Float32Array(n), len = Math.round((sr * (hard ? 0.02 : 0.03) * 4) / K.fire.length);
  const own = K.fire.map(() => 1 + (Math.random() - 0.5) * K.rough * 1.6); // hver sylinder låter litt ulikt
  for (let c = 0; c < CYC; c++) K.fire.forEach((a, i) => {
    const at = Math.round((c + a + (Math.random() - 0.5) * 0.006) * cyc), amp = own[i] * (1 + (Math.random() - 0.5) * K.rough); let lp = 0;
    for (let k = 0; k < len; k++) { const t = k / len, att = Math.min(1, k / (hard ? 48 : 80)), w = Math.random() * 2 - 1; lp += (w - lp) * (hard ? 0.16 : 0.08); d[(at + k + n) % n] += amp * att * (Math.exp(-t * 7) * Math.cos(t * Math.PI * 2.2) + lp * Math.exp(-t * 11) * (hard ? 0.5 : 0.25) + (K.rattle || 0) * (k > 40 ? w * Math.exp(-(t - 0.05) * 26) * 0.07 : 0)); }
  });
  let m = 0, s = 0; for (const v of d) m += v / n; for (let i = 0; i < n; i++) { d[i] -= m; s += d[i] * d[i]; } const g = 0.25 / Math.sqrt(s / n); for (let i = 0; i < n; i++) d[i] *= g;
  return d;
}
