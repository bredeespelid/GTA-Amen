// Rommene til klesbutikken og bilbutikken.
import { G } from './util.js';
import { ROOMS, indoor, staff } from './rooms.js';
import { openWardrobe } from './wardrobe.js';
import { openCars, workMenu, carMenu, stock, clear, turnShow } from './garage.js';

// Et klesstativ med plagg på rad
const rack = (k, x, z, f, w, C) => { const o = k.at(x, z, f); for (const s of [-1, 1]) o.box(s * w / 2, 0, 0, 0.05, 1.5, 0.05, 0x2a2c30).box(s * w / 2, 0, 0, 0.06, 0.05, 0.6, 0x2a2c30); o.box(0, 1.46, 0, w, 0.04, 0.04, 0x9aa0a8); for (let a = -w / 2 + 0.14, i = 0; a < w / 2 - 0.08; a += 0.115, i++) { const c = C[i % C.length], h = 0.72 + (i % 3) * 0.1; o.box(a, 1.36 - h, 0, 0.07, h, 0.42, c).box(a, 1.32 - h * 0.55, 0.26, 0.06, h * 0.55, 0.12, c).box(a, 1.32 - h * 0.55, -0.26, 0.06, h * 0.55, 0.12, c).box(a, 1.36, 0, 0.02, 0.11, 0.02, 0x9aa0a8); } return o.block(0, 0, w, 0.7, 1.5).shadow(0, 0, w, 0.6); };
const pile = (k, x, z, C) => { const o = k.table(x, z, 1.9, 1, 0.8, 0xb08a5a); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o.box(-0.66 + i * 0.44, 0.8 + j * 0.075, 0, 0.36, 0.07, 0.5 - (j % 2) * 0.03, C[(i * 3 + j) % C.length]); };
const doll = (l) => ({ skin: 0xe4dccf, hair: null, dummy: true, pants: 0x2b2d42, ...l });

ROOMS.klaer = { W: 17, D: 14, H: 4, music: 'heis', light: 9, seed: 41, wall: { c: 0xf0e6d6, low: 0x2f5a45, sill: 1, trim: 0x24402f, rail: 0xc9a04a, crown: 0x24402f }, floor: { plank: 0.35, c: 0xb08a5a }, ceil: 0xf2ece0,
  build(k) {
    const { at, on } = k; at(0, -3.1).cyl(0, 0, 0, 1.75, 1.75, 0.012, 0xc9a04a, 32).cyl(0, 0.004, 0, 1.6, 1.6, 0.012, 0x8a1f3a, 32); on(0).box(0, 0, 0.08, 6.4, 3.1, 0.06, 0x24402f).box(-1.9, 0.15, 0.13, 1.5, 2.6, 0.04, 0xc9a04a).box(-1.9, 0.22, 0.16, 1.36, 2.46, 0.03, 0xb8d0da).box(1.9, 0.15, 0.13, 1.5, 2.6, 0.04, 0xc9a04a).box(1.9, 0.22, 0.16, 1.36, 2.46, 0.03, 0xb8d0da).text(0, 2.05, 0.12, 2.1, 0.8, 'FIKENBLADET', 'Klær siden 1. Mosebok', '#24402f', '#f7e6c0', 160);
    for (const s of [-1.9, 1.9]) for (let i = 0; i < 5; i++) for (const e of [-1, 1]) on(0).bulb(s + e * 0.75, 0.4 + i * 0.5, 0.2, 0.05, 0.05, 0.07, 0xfff0c8, 8);
    rack(k, -6.2, -4.2, 1, 3, [0x1f3557, 0x8a1f2a, 0xd9d2c2, 0x2f6e4a]); rack(k, -6.2, 0.2, 1, 3, [0xd8336f, 0x3fb8b0, 0xf0c020, 0x6a2fa0]); rack(k, 6.2, -4.2, 3, 3, [0x15151a, 0x26304a, 0x1c1a1c, 0x3f5f8a]); rack(k, 6.2, -0.4, 3, 2.4, [0x7a1f2a, 0x1d2f5a, 0x1f4a35, 0xf6f3ea]); pile(k, -3.4, 1.6, [0xd8336f, 0x1f3557, 0xffd166, 0xf2f2f2]);
    k.till(5.2, 3.4, 3, 2.8, 0x24402f, 0xc9a04a, false); k.menu(3.6, 3.4, 'Fikenbladet', () => [{ label: 'Prøv og kjøp klær', sub: 'speil', fn: () => openWardrobe() }], 1.7); k.point(0, -2.6, 'Prøv klær', () => openWardrobe(), 2.3);
    k.shelf(1, 4, 2.6, 2.2, 0x8a5a36, false).box(-0.8, 0.95, 0.2, 0.3, 0.16, 0.3, 0xc0392b).box(0, 0.95, 0.2, 0.3, 0.12, 0.3, 0x3a2618).box(0.8, 0.95, 0.2, 0.3, 0.16, 0.3, 0x1f5a8a).box(-0.4, 1.5, 0.2, 0.6, 0.1, 0.26, 0xd8336f).box(0.6, 1.5, 0.2, 0.3, 0.22, 0.26, 0x4f7f4a).box(-0.6, 0.45, 0.2, 0.5, 0.14, 0.28, 0x2a2622).box(0.5, 0.45, 0.2, 0.5, 0.14, 0.28, 0x7a4a26); k.rug(0, 3.4, 2.4, 4.6, 0x8a1f3a, 0xc9a04a); for (const x of [-5, 0, 5]) k.pendant(x, 0.4, 0xc9a04a, 2.8, 0.34); k.plant(-7.6, 6, 1.3); k.plant(7.6, 6, 1.2); on(3, 3).text(0, 1.9, 0.03, 3, 0.9, 'BYTTERETT', 'til dommedag, med kvittering', '#f7f0dc', '#24402f');
  },
  greet: ['Velkommen til Fikenbladet! Nakne kom vi, men dere går herfra påkledd.', 'Se dere rundt! Bunaden er dyr, men den er evig.', 'Prøverommet er det røde teppet. Speilet er ærlig.'],
  people(put) { put(6.6, 3.4, staff(0x24402f, { vest: true, sleeve: 0xffffff, her: true, hs: 'bun', band: 0xc9a04a }), { h: -Math.PI / 2 }); const D = [[-2.9, -5.3, { her: true, shirt: 0x1d2f5a, vest: true, sleeve: 0xffffff, skirt: 0x1d2f5a, long2: true, apron: 0xf6f3ea, band: 0xc0392b, silver: true, tights: 0xf6f3ea, shoes: 0x15151a }], [2.9, -5.3, { shirt: 0xffffff, jacket: 0x26304a, tie: 0xd8336f, pants: 0x26304a, shoes: 0x15151a }], [-3.4, 3.6, { shirt: 0xd8336f, hood: true }]]; for (const [x, z, l] of D) put(x, z, doll(l), { h: x < -3 ? 0.6 : 0, cue: '' }); put(-1.2, 4.9, indoor(), { h: 2.4 }); } };

ROOMS.bil = { W: 27, D: 20, H: 5.4, music: 'heis', light: 34, tint: 0xf4f6ff, start: 3.2, seed: 42, wall: { c: 0x4a5060, low: 0x2a2e38, sill: 1.1, trim: 0x101216, rail: 0xff5db1, crown: 0x101216 }, floor: { tile: 1.5, c: 0x9aa0a8, c2: 0x8e949c }, ceil: 0x5a606c,
  build(k) {
    const { at, on } = k; at(0, -1.6).cyl(0, 0, 0, 3.3, 3.3, 0.22, 0x1c1e24, 44).bulb(0, 0.2, 0, 3.32, 3.32, 0.035, 0xff5db1, 44).cyl(0, 0.235, 0, 3.15, 3.15, 0.02, 0x4a4e58, 44).block(0, 0, 4.8, 4.8, 1.4);
    for (const x of [-9.2, 9.2]) for (const z of [-5, 1.6]) { k.disc(x, z, 3.1, 0x33373f, 0x4a4e58); at(x, z).block(0, 0, 3.6, 3.9, 1.4).shadow(0, 0, 3, 3.6); }
    [['lam', -9.2, -5, 'LAM-BORGHINI AGNUS', '6 500 kr'], ['noah', -9.2, 1.6, 'NOAH 4x4', '2 600 kr'], ['kalv', 9.2, -5, 'GULLKALVEN V12', '7 800 kr'], ['apostel', 9.2, 1.6, 'APOSTEL GT 12', '3 600 kr']].forEach(([id, x, z, n, kr]) => { const s = Math.sign(x), X = x - s * 3.2; at(X, z + 1.7).box(0, 0, 0, 0.06, 1.05, 0.06, 0x2a2c30).text(0, 1, 0.05, 1.3, 0.5, n, kr, '#14161c', '#ffc04d', 190); k.point(X, z, `Se på ${n.toLowerCase().replace(/(^|[ -])\S/g, (c) => c.toUpperCase())}`, () => openCars(id), 1.7); });
    k.point(0, 2.4, 'Se alle bilene', () => openCars(), 2.1); on(0).box(0, 1.9, 0.05, 11, 2.2, 0.08, 0x101216).text(0, 2.1, 0.11, 10, 1.8, 'DAMASKUS BIL', 'Mange har sett lyset på veien hit', '#101216', '#ff5db1', 100);
    k.counter(-9.4, 6.4, 1, 3, 0x1c1e24, 0xff5db1).box(-0.6, 1.05, 0, 0.5, 0.3, 0.06, 0x111114).box(0.5, 1.05, 0, 0.4, 0.05, 0.3, 0xffc04d); k.menu(-7.8, 6.4, 'Mine biler', () => carMenu(true), 1.8);
    on(3, 6.4).box(0, 0, 0.05, 5, 3.6, 0.08, 0xffc04d).box(0, 0, 0.09, 4.6, 3.4, 0.08, 0x8a9098).text(0, 2.5, 0.15, 3.4, 0.7, 'VERKSTED', 'Vi tilgir bulker', '#14161c', '#ffc04d', 120); k.shelf(3, 3.9, 0.9, 2, 0x4a4e58, false); at(11.3, 8.9).solid(0, 0, 1.4, 0.6, 1, 0xc0392b).box(0, 1, 0, 1.42, 0.05, 0.62, 0x2a2c30); for (let i = 0; i < 4; i++) at(12.4, 3.4).cyl(0, i * 0.26, 0, 0.36, 0.36, 0.24, 0x16171a, 16); k.menu(10.4, 6.4, 'Verkstedet', workMenu, 2.2);
    for (const x of [-9, 0, 9]) for (const z of [-5, 1.6]) k.panel(x, z, 3.4, 0.5); k.sofa(-4.6, 7.6, 2, 0xd8336f, 2.2); k.plant(4.4, 8.6, 1.3); k.plant(-12.6, 9, 1.3); k.rug(0, 7.2, 2.6, 4.6, 0x1c1e24, 0xff5db1);
  },
  greet: ['Velkommen til Damaskus Bil! Folk faller stadig av hesten her.', 'Alle bilene er velsignet. Garantien er litt mer jordisk.', 'Kontant, kort eller kollekt?'],
  people(put) { stock(); put(-10.4, 6.4, staff(0xffffff, { jacket: 0xff5db1, tie: 0x14161c, pants: 0x14161c, her: false, hs: 'short', wide: 1.1 }), { h: Math.PI / 2 }); put(9.6, 7.9, staff(0x2f5f8a, { kaps: 0xffc04d, pants: 0x2f5f8a, gloves: 0x2a2c30, her: true, hs: 'pony' }), { h: 2.4 }); put(4.7, 3.4, indoor(), { h: -2.6 }); },
  frame(r, dt) { if (!G.stage) turnShow(dt); }, leave: clear };
