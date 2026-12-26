// Rommet inne i Arken: båser med to av hvert slag, og en liten scene ytterst i skroget.
import { G, pick } from './util.js';
import { popup } from './hud.js';
import { sfx } from './audio.js';
import { ROOMS, once } from './rooms.js';

const NOA = { name: 'Noa', skin: 0xc98d62, hair: 0xe9e4da, beard: 0xe9e4da, shirt: 0x7a5a36, jacket: 0x2d5a4a, pants: 0x4a3a2a, wide: 1.12 };
// De enkle dyrene under er bare til nød, om de ordentlige i dyr.js ikke lar seg hente.
// Et dyr på fire bein. o vender dit dyret ser, l er lengden, h beinlengden og r tykkelsen.
export function beast(o, { c, c2 = c, l = 0.8, h = 0.5, r = 0.32, leg = 0.07, neck = 0.2, lean = 0.2, head = 0.17, snout = c2, ear = 0.1, spots }) {
  const y = h + r * 0.8, n = 5; for (let i = 0; i < n; i++) { const t = i / (n - 1) - 0.5; o.ball(0, y + (t > 0 ? t * 0.1 : 0), t * l, r * (1 - Math.abs(t) * 0.22), c, 0.95); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) o.cyl(s * r * 0.55, 0, e * l * 0.42, leg * 0.8, leg, h + r * 0.4, c, 8).cyl(s * r * 0.55, 0, e * l * 0.42, leg * 1.05, leg, 0.08, 0x2a221c, 8);
  const m = Math.max(2, Math.round(neck / 0.16)), b0 = l / 2 + r * 0.35; for (let i = 0; i <= m; i++) { const t = i / m; o.ball(0, y + r * 0.45 + neck * t, b0 + lean * t, Math.max(leg * 1.5, r * (0.62 - t * 0.3)), c, 1.1); }
  const hy = y + r * 0.5 + neck, hb = b0 + lean + head * 0.5; o.ball(0, hy, hb, head, c2).ball(0, hy - head * 0.28, hb + head * 0.85, head * 0.68, snout, 0.85);
  for (const s of [-1, 1]) { o.ball(s * head * 0.62, hy + head * 0.32, hb + head * 0.62, head * 0.17, 0x111111).ball(s * head * 1.0, hy + head * 0.6, hb - head * 0.2, ear, c2, 0.55).ball(s * head * 0.28, hy - head * 0.25, hb + head * 1.46, head * 0.1, 0x2a1a18); }
  if (spots) for (let i = 0; i < 14; i++) { const a = (i * 2.4) % 6.28, t = ((i * 0.37) % 1) - 0.5; o.ball(Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.8, t * l, r * 0.24, spots); }
  o.cyl(0, y - r * 0.4, -l / 2 - r * 0.85, 0.025, 0.02, r * 0.9, c2, 5).shadow(0, 0, r * 1.6, l + r); return { y, hy, hb };
}
export const kinds = {
  sjiraff: (o) => { const a = beast(o, { c: 0xe0b060, l: 1.05, h: 1.35, r: 0.4, leg: 0.085, neck: 1.75, lean: 0.55, head: 0.19, snout: 0xf0d8a8, spots: 0x8a5426 }); for (let i = 0; i < 6; i++) o.ball(i % 2 ? 0.1 : -0.1, a.y + 0.45 + i * 0.27, 0.78 + i * 0.075, 0.085, 0x8a5426); for (const s of [-1, 1]) o.cyl(s * 0.08, a.hy + 0.13, a.hb - 0.05, 0.02, 0.02, 0.16, 0x8a5426, 6).ball(s * 0.08, a.hy + 0.31, a.hb - 0.05, 0.04, 0x3a2414); },
  elefant: (o) => { const c = 0x8c9198, a = beast(o, { c, l: 1.0, h: 0.75, r: 0.66, leg: 0.19, neck: 0.18, lean: 0.12, head: 0.42, ear: 0.02 }); for (const s of [-1, 1]) { o.box(s * 0.56, a.hy - 0.42, a.hb - 0.15, 0.07, 0.72, 0.55, 0x9aa0a8).box(s * 0.57, a.hy - 0.34, a.hb - 0.13, 0.08, 0.54, 0.4, 0xc79a9a); for (let i = 0; i < 4; i++) o.ball(s * 0.2, a.hy - 0.3 - i * 0.015, a.hb + 0.45 + i * 0.09, 0.05 - i * 0.007, 0xf6f0e0); } for (let i = 0; i < 12; i++) o.ball(0, a.hy - 0.15 - i * 0.1, a.hb + 0.5 + Math.sin(i * 0.26) * 0.14, 0.15 - i * 0.007, c); },
  sau: (o) => { const a = beast(o, { c: 0xf0ece0, c2: 0x3a322e, l: 0.55, h: 0.36, r: 0.33, leg: 0.05, neck: 0.12, lean: 0.12, head: 0.14, ear: 0.07 }); for (let i = 0; i < 16; i++) { const t = i * 2.4; o.ball(Math.cos(t) * 0.24, a.y + 0.1 + (i % 3) * 0.08, Math.sin(t) * 0.36, 0.13, i % 2 ? 0xf6f2e8 : 0xe6e0d2); } },
  elg: (o) => { const a = beast(o, { c: 0x5a4030, c2: 0x6a4c38, l: 0.95, h: 0.95, r: 0.4, leg: 0.07, neck: 0.42, lean: 0.34, head: 0.21, snout: 0x7a5c46 }); o.ball(0, a.hy - 0.34, a.hb + 0.06, 0.08, 0x4a3426, 1.6); for (const s of [-1, 1]) { o.box(s * 0.26, a.hy + 0.2, a.hb - 0.08, 0.3, 0.06, 0.07, 0xc8b088).box(s * 0.5, a.hy + 0.22, a.hb - 0.06, 0.3, 0.09, 0.34, 0xc8b088); for (let i = 0; i < 4; i++) o.cyl(s * (0.38 + i * 0.085), a.hy + 0.3, a.hb + 0.06 - i * 0.05, 0.03, 0.008, 0.2 + (i % 2) * 0.06, 0xd8c29a, 6); } },
  gris: (o) => { const a = beast(o, { c: 0xe8a8a0, l: 0.6, h: 0.22, r: 0.3, leg: 0.065, neck: 0.04, lean: 0.1, head: 0.19, ear: 0.075, snout: 0xf0b8b0 }); o.cyl(0, a.hy - 0.12, a.hb + 0.28, 0.075, 0.075, 0.12, 0xd88a84, 10); },
  pingvin: (o) => { o.ball(0, 0.36, 0, 0.21, 0x1c2028, 1.6).ball(0, 0.34, 0.06, 0.175, 0xf8f8f4, 1.6).ball(0, 0.76, 0.01, 0.135, 0x1c2028).ball(0, 0.73, 0.055, 0.1, 0xf8f8f4).ball(0, 0.74, 0.16, 0.045, 0xffa02e, 0.6); for (const s of [-1, 1]) o.ball(s * 0.055, 0.79, 0.12, 0.02, 0x111111).box(s * 0.215, 0.2, 0, 0.04, 0.36, 0.13, 0x1c2028).ball(s * 0.09, 0.03, 0.1, 0.075, 0xffa02e, 0.4); o.shadow(0, 0, 0.35, 0.35); },
};
const BAY = [['sjiraff', -1, 4.6, 'SJIRAFF', 'Klapp sjiraffene', ['Den bøyde seg ned og spiste lua di. Nesten.', 'Lang hals, kort oppmerksomhet.']], ['elefant', -1, -0.6, 'ELEFANT', 'Hils på elefantene', ['Den husker deg. Fra 2009.', 'Snabelen tok lommeboka. Og ga den tilbake.']], ['sau', 1, 4.6, 'SAU', 'Klapp sauene', ['Bæ.', 'Disse to kom frivillig. Ronny gjorde ikke det.']], ['elg', 1, -0.6, 'ELG', 'Klapp elgene', ['De har billett. De viste den ved døra.', 'Hun fnyser. Det betyr «fred».']]];
const plank = 0x7a5030, dark = 0x4a2e1a;

ROOMS.ark = { W: 15, D: 22, H: 6.6, music: 'kirke', light: 17, tint: 0xffcf96, seed: 77, start: 3.8, wall: { c: 0x8a5c36, logs: 0.42, trim: dark, crown: dark }, floor: { plank: 0.42, c: 0x86603c }, ceil: 0x5a3a22, door: dark,
  build(k) {
    const { at, on } = k;
    // Spantene i skroget
    for (const z of [7.3, 2, -3.3]) { for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const t = i / 6; at(s * (7.3 - t * t * 1.9), z).box(0, i * 0.95, 0, 0.36, 1.0, 0.34, i % 2 ? dark : 0x54361f); } k.g.box(0, 6.1, z, 14, 0.36, 0.34, dark, { bottom: true }); }
    k.g.box(0, 6.35, 0, 0.5, 0.24, 21.6, 0x54361f, { bottom: true });
    for (const [kind, s, z, name, label, talk] of BAY) {
      const x = s * 5, o = at(x, z), front = s * 2.85; o.box(0, 0, 0, 4.4, 0.05, 4.7, 0xd8b45a); for (let i = 0; i < 26; i++) o.box((k.R() - 0.5) * 4, 0.05, (k.R() - 0.5) * 4.4, 0.4 * k.R() + 0.1, 0.02, 0.04, 0xeacb78);
      for (const e of [-1, 1]) at(x, z + e * 2.45).solid(0, 0, 4.5, 0.14, 1.5, plank).box(0, 1.5, 0, 4.6, 0.08, 0.2, dark);
      for (const y of [0.35, 0.72, 1.08]) at(front, z).box(0, y, 0, 0.09, 0.15, 4.8, y > 1 ? dark : plank); for (const e of [-1, 0, 1]) at(front, z + e * 2.4).box(0, 0, 0, 0.18, 1.4, 0.18, dark); at(x + s * 0.1, z).block(0, 0, 4.7, 5, 6); at(front, z).box(0, 1.3, 0, 0.12, 0.42, 1.7, dark); at(front - s * 0.075, z, s > 0 ? 3 : 1).text(0, 1.33, 0, 1.6, 0.36, name, '', '#f0dcae', '#3a2210', 120);
      const big = kind === 'sjiraff' || kind === 'elefant' || kind === 'elg'; for (const e of [-1, 1]) { const a = x + s * (big ? 0.55 : -0.6 + (e > 0 ? 0.6 : 0)), b = z + e * (big ? 1.12 : 0.85); k.dyr(kind, a, 0.06, b, s > 0 ? 3 : 1, kinds[kind], { skala: kind === 'sau' ? 1.05 : 1 }); }
      at(x - s * 1.6, z + 1.9).cyl(0, 0, 0, 0.24, 0.3, 0.38, 0x8a8f94, 12).cyl(0, 0.34, 0, 0.27, 0.27, 0.03, kind === 'elg' ? 0x5aa84a : 0x7ab0d0, 12);
      k.point(s * 2.05, z, label, () => { sfx(kind === 'sau' ? 'jump' : 'ui'); popup(once(kind) ? talk[0] : pick(talk), '#ffe08a'); }, 1.3);
    }
    // Den lille scenen der de spilte sin første konsert
    at(0, -8.7).box(0, 0, 0, 14.4, 0.16, 4.2, 0x6a4426).box(0, 0.04, 2.1, 14.4, 0.12, 0.06, 0xc9a04a); on(0).box(0, 1.5, 0.05, 7.4, 2.7, 0.06, dark).box(0, 1.6, 0.1, 7.2, 2.5, 0.04, 0x7a1f2a).text(0, 2.35, 0.14, 5.4, 1.4, 'TO AV HVERT SLAG', 'Første konsert: elleve mennesker og en hund', '#7a1f2a', '#ffe0a0', 130);
    for (let i = 0; i < 25; i++) at(0, -10.6).bulb(-3.6 + i * 0.3, 4.2 - Math.sin((i / 24) * Math.PI) * 0.34, 0.1, 0.05, 0.03, 0.09, [0xffc04d, 0xff7a5a, 0xffe9b0][i % 3], 6);
    const amp = (x) => at(x, -9.7).solid(0, 0, 1.1, 0.6, 1.3, 0x1e1c1c, 0.16).box(0, 0.26, 0.31, 0.95, 0.85, 0.02, 0x3a3634).glow(0.4, 1.28, 0.31, 0.05, 0.05, 0.02, 0xff5030); amp(-4.6); amp(4.6);
    at(-2.4, -9.2).cyl(0, 0.16, 0, 0.2, 0.2, 0.04, 0x222222, 12).cyl(0, 0.16, 0, 0.018, 0.018, 1.4, 0x9aa0a8, 6).ball(0, 1.6, 0.03, 0.06, 0x222222); at(2.5, -9.5).box(0, 0.2, 0, 0.42, 0.55, 0.12, 0xc0722a).box(0, 0.72, 0, 0.32, 0.36, 0.12, 0xc0722a).box(0, 1.05, 0.02, 0.07, 0.75, 0.05, 0x3a2414).cyl(0, 0.5, 0.062, 0.09, 0.09, 0.012, 0x1a1010, 12);
    // Penguinene har fått plass på scenekanten, grisene ligger ved siden av
    for (const [i, x] of [-5.9, -5.2].entries()) k.dyr('pingvin', x, 0.16, -7.2 - i * 0.2, i * 0.12, kinds.pingvin); for (const [i, x] of [5.15, 6.15].entries()) k.dyr('gris', x, 0.16, -7.45, 0, kinds.gris, { hvile: !i }); for (const s of [-1, 1]) at(s * 5.7, -6.5).box(0, 0.16, 0, 2.5, 0.5, 0.08, plank).box(0, 0.66, 0, 2.6, 0.07, 0.14, dark).block(0, 0, 2.6, 0.3, 1.2);
    k.point(-4, -5.6, 'Se på pingvinene', () => popup('To pingviner. Nå var det tre. Nei, to.', '#ffe08a'), 1.2);
    // Lanterner, tønner, sekker og passasjerlista
    for (const z of [4.6, -0.6, -5.4]) at(0, z).cyl(0, 4.7, 0, 0.015, 0.015, 1.5, 0x222222, 5).cyl(0, 4.62, 0, 0.2, 0.05, 0.12, 0x2a2622, 10).bulb(0, 4.28, 0, 0.13, 0.13, 0.34, 0xffd08a, 10).cyl(0, 4.22, 0, 0.18, 0.18, 0.06, 0x2a2622, 10);
    for (const [x, z] of [[-6.3, 9.6], [-5.5, 9.9], [-5.9, 8.8]]) at(x, z).cyl(0, 0, 0, 0.32, 0.36, 0.45, plank, 12).cyl(0, 0.45, 0, 0.36, 0.32, 0.45, plank, 12).cyl(0, 0.2, 0, 0.365, 0.37, 0.06, 0x2a2622, 12).cyl(0, 0.66, 0, 0.37, 0.365, 0.06, 0x2a2622, 12).block(0, 0, 0.7, 0.7, 0.9).shadow(0, 0, 0.7, 0.7);
    for (const [x, z, y] of [[5.4, 9.7, 0], [6.3, 9.7, 0], [5.85, 9.7, 0.42]]) at(x, z).ball(0, y + 0.24, 0, 0.42, 0xc8a870, 0.62).cyl(0, y + 0.44, 0, 0.09, 0.05, 0.14, 0xb89458, 8); at(5.8, 9.7).block(0, 0, 1.7, 0.8, 1);
    on(2, 3.4).box(0, 1.1, 0.04, 1.5, 1.7, 0.05, dark).text(0, 1.2, 0.08, 1.36, 1.5, 'PASSASJERER|SAU × 2|ELG × 2|MÅKE × 2', 'Enhjørning: rakk det ikke', '#f4ead0', '#3a2210', 150); k.point(-3.4, 9.2, 'Les passasjerlista', () => popup(pick(['«Enhjørning: sa de skulle komme litt senere.»', '«Mygg × 2. Hvem slapp inn myggen?»', '«Hummer: egen inngang.»']), '#ffe08a'), 1.3);
    k.rug(0, 1.2, 1.5, 13, 0x7a1f2a, 0xa8842a);
  },
  greet: ['Velkommen om bord! Tørk av føttene. Alle fire.', 'To av hvert slag. Dere er to, så det går fint.', 'Det skal bli regn, sier de. Jeg har hørt den før.'],
  people(put) { put(-1.7, 7.4, { ...NOA }, { h: 0.5, name: 'Noa' }); },
};
