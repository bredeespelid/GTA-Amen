// Fredheim: huset Jonas og Lydia kan flytte inn i, og garasjen der bilene deres står. Innflytting og bilene styres av garage.js.
import { G } from './util.js';
import { addBoxCollider } from './world.js';
import { ROOMS, nap, here } from './rooms.js';
import { ART } from './roomkit.js';
import { openWardrobe } from './wardrobe.js';
import { popup } from './hud.js';
import { sfx } from './audio.js';
import { puff } from './gfx.js';
import { BAAS, baasNavn, baasMeny, tomBaas, stall, tomStall } from './garage.js';

const EIK = 0x9a6a3e, GRONN = 0x2f4a44, GULL = 0xc9a04a;

ROOMS.fredheim = { W: 19, D: 15, H: 3.8, music: 'stue', light: 9, tint: 0xffdcae, start: 3.4, seed: 91, wall: { c: 0xe2d8c4, f0: { c: GRONN }, low: 0xd2c6ae, sill: 0.9, trim: 0xf2ece0, rail: 0xf2ece0, crown: 0xf2ece0 }, floor: { plank: 0.3, parkett: 1, c: 0xb08050 }, ceil: 0xf0eadc, tak: 'puss',
  build(k) {
    const { at, on } = k;
    // Stua rundt peisen
    k.fire(0, 0, 0x6e6a64); k.rug(0, -3, 3.6, 5.2, 0x7a2f3a, GULL); k.sofa(-2.5, -3.4, 1, 0x3f5f5a, 2.4); k.sofa(2.5, -3.4, 3, 0x3f5f5a, 2.4); k.pute(at(-2.5, -3.4, 1), 0.7, 0.46, 0.04, 0xe0a83a, 0.42, -0.35); k.pute(at(-2.5, -3.4, 1), -0.7, 0.46, 0.04, 0xf2ead8, 0.42, 0.4); k.pute(at(2.5, -3.4, 3), 0.7, 0.46, 0.04, 0xd8336f, 0.42, -0.3);
    const sb = at(0, -3.2).block(0, 0, 1.5, 0.8, 0.45); k.sofabord(sb, 1.5, 0.8, 0.45, EIK); k.vafler(sb, 0.4, 0.45, 0, 5); k.kopp(sb, 0, 0.45, 0.2); k.kopp(sb, 0.02, 0.45, -0.22, 0xd8336f); k.bok(sb, -0.45, 0.45, 0.02, 0.3, 0.05, 0.21, 12, 1, true); k.blomst(sb, 0.62, 0.45, -0.2);
    k.shelf(0, -4.2, 2.6, 2.5, EIK); k.shelf(0, 4.2, 2.6, 2.5, EIK); k.pic(0, -2.05, 1.5, 0.9, 1.1, ART.plakat('VALFART|1987', '#1f3557', '#ffd23f', '#d84a4a'), 0x2a2622, 140); k.pic(0, 2.05, 1.5, 0.9, 1.1, ART.plakat('HALLELUJA-|KLUBBEN', '#d8336f', '#fff', '#ffc04d'), 0x2a2622, 140);
    // Kjøkken og spiseplass
    k.kitchen(3, -2.8, 4.2, 0xdfe4da, 0x3a3f42); k.vaffeljern(on(3, -2.8), 1.4, 0.92, 0.34); k.fridge(3, -5.5, 0xe8e4da); const t = k.table(6, 2.6, 2.4, 1.1, 0.75, EIK); k.vafler(t, 0, 0.75, 0, 4); k.kopp(t, -0.7, 0.75, 0.24); k.kopp(t, 0.7, 0.75, -0.24, 0xd8336f); k.potte(t, 0.62, 0.75, 0.2, 0xd8336f, 0.8); for (const s of [-1, 1]) for (const a of [-0.6, 0.6]) k.chair(6 + a, 2.6 + s * 0.95, s > 0 ? 2 : 0, EIK, GRONN); k.pendant(6, 2.6, GULL, 2.5, 0.36);
    // Sovehjørnet, klesskapet og pianoet
    k.bed(-8, -5.6, 0, 0x1f3557); k.bed(-6, -5.6, 0, 0xd8336f); k.lamp(-7, -6.7, 0xff9ad0); k.rug(-7, -3.4, 3.2, 1.6, 0x6a7a8a, 0xe8e0d0); k.klesskap(on(1, -1.6), 2.4, 2.3, 0.65, EIK); k.piano(-8.6, 3, 1, 0x1c1614);
    for (const u of [-5.4, 5.4]) k.window(2, u, { cur: 0xc9803a, w: 2, h: 1.9, y: 0.8 }); k.window(1, -4.6, { cur: 0xc9803a }); k.pic(1, -5.4, 1.4, 1.5, 1, ART.fjord, GULL, 120); k.pic(3, -4.6, 1.5, 1.2, 0.9, ART.sau, GULL, 120);
    k.lenke(on(0), 30, (i) => [-9 + i * 0.6, 3.42 - Math.abs(Math.sin(i * 0.52)) * 0.18, 0.09], [0xffd166, 0xff7ab0, 0x7cd8ff]); k.pendant(0, 1.6, 0xd8336f, 2.7, 0.4); k.pendant(-6, 1, GULL, 2.7, 0.34); k.plant(-8.8, 6.6, 1.5); k.plant(4.2, 6.7, 1.2); k.rug(0, 4.2, 1.8, 3.4, 0x2f4a44, GULL); k.cat(-1.2, 0.02, -1.2, 0);
    // Døra til garasjen
    { const o = on(3, 5.6).m('lakk'); for (const s of [-1, 1]) o.box(s * 0.62, 0, 0.03, 0.14, 2.3, 0.08, 0xf2ece0); o.box(0, 2.2, 0.03, 1.4, 0.14, 0.09, 0xf2ece0).m('tre').box(0, 0.02, 0.03, 1.1, 2.18, 0.05, EIK); k.luke(o, 0, 0.2, 0.06, 0.8, 0.85, EIK, 'tre'); k.luke(o, 0, 1.2, 0.06, 0.8, 0.85, EIK, 'tre'); o.m('gull').ball(0.42, 1.05, 0.12, 0.045, 0xd8b45a).m().text(0, 2.42, 0.03, 1.5, 0.3, 'GARASJE', '', '#2c3a3e', '#ffe0a0', 160); for (let i = 0; i < 4; i++) k.nokler(on(3, 4.5 + i * 0.13), 0, 1.6, 0.05, i % 2 ? 0xe8c34a : 0xc8ccd0); }
    k.point(8.2, 5.6, 'Gå til garasjen', () => G.enterRoom('garasje'), 1.3);
    k.point(0, -5.3, 'Legg på en vedkubbe', () => { k.r.fire.t = G.t; sfx('throw'); G.hp = 100; for (let i = 0; i < 22; i++) puff(k.r.fire.x, 0.6, k.r.fire.z, { color: 0xffa040, vy: 2, spread: 1.2, life: 0.9, size: 0.07, size1: 0.01, glow: 1.8 }); popup('God og varm', '#ffc04d'); }, 1.3);
    k.menu(-7, -3.6, 'Sov', () => [{ label: 'Til i morgen', sub: 'kl. 8', fn: () => nap(8) }, { label: 'Til i kveld', sub: 'kl. 21', fn: () => nap(21) }], 1.7); k.point(-7.6, -1.4, 'Bytt klær', () => openWardrobe(true), 1.5);
    k.point(7.6, -2.6, 'Stek vafler', () => { if (G.save.waffles >= 25) { popup('Kjøleskapet sier stopp ved 25', '#ffc04d'); return; } G.save.waffles = 25; sfx('coin'); popup('Nystekte vafler: 25', '#ffc04d'); }, 1.6);
  },
  frame(r, dt) { const f = r.fire, hot = f.t ? Math.max(0, 1 - (G.t - f.t) / 6) : 0; here.lamp.intensity = here.base * (0.97 + Math.sin(G.t * 9) * 0.02 + hot * 0.25); if (Math.random() < dt * (3 + hot * 14)) puff(f.x + (Math.random() - 0.5) * 0.5, 0.4, f.z - 0.1, { color: 0xff9a30, vy: 1.1, spread: 0.3, life: 0.6, size: 0.08, size1: 0.02, glow: 1.6 }); } };

ROOMS.garasje = { W: 33, D: 19, H: 4.4, music: 'stue', light: 40, tint: 0xf6f4ff, start: 3.2, seed: 92, wall: { c: 0xd4d6d4, low: 0x33424a, sill: 1.2, trim: 0x22282c, rail: 0xffb040, crown: 0x22282c }, floor: { tile: 1.6, c: 0x7c8086, c2: 0x74787e }, ceil: 0xa8acb0, tak: 'puss', enkel: 1,
  build(k) {
    const { at, on } = k; G.baas = [];
    BAAS.forEach(([x, z, h], i) => { // gule streker, nummer og en usynlig kasse rundt bilen når den er hjemme
      const o = at(x, z).m('malt'); for (const s of [-1, 1]) o.box(s * 2.4, 0.004, 0, 0.1, 0.006, 5.2, 0xffc04d, { r: 0 }); o.box(0, 0.004, h ? 2.6 : -2.6, 4.8, 0.006, 0.1, 0xffc04d, { r: 0 }).m(); on(h ? 2 : 0, h ? -x : x).text(0, 2.55, 0.05, 0.9, 0.6, String(i + 1), '', '#22282c', '#ffc04d', 110);
      const c = addBoxCollider(k.r.x + x, z, 2, 4.6, 1.6); c.h = -1; G.baas.push(c); k.menu(x, z + (h ? -3.3 : 3.3), () => baasNavn(i), () => baasMeny(i), 1.9); k.r.pointList.at(-1).av = () => tomBaas(i);
    });
    // Portene sett innenfra, ett felt på hver side av døra
    for (const u of [-10, 10]) { const p = on(2, u).m('lakk').box(-4.9, 0, 0.09, 0.2, 2.85, 0.1, 0xf2ece0).box(4.9, 0, 0.09, 0.2, 2.85, 0.1, 0xf2ece0).box(0, 2.76, 0.09, 10, 0.18, 0.1, 0xf2ece0); for (let i = 0; i < 5; i++) { p.m('tre').box(0, 0.02 + i * 0.55, 0.06, 9.6, 0.53, 0.05, i % 2 ? EIK : 0x925b31, { flat: true }); if (i === 4) for (let j = 0; j < 7; j++) p.m('glass').box(-3.9 + j * 1.3, 0.1 + i * 0.55, 0.09, 1, 0.36, 0.02, 0x2a3440, { flat: true }); } p.m(); }
    on(0).text(0, 3.62, 0.06, 7, 0.62, 'FREDHEIM GARASJE', 'Alle biler skal hjem', '#22282c', '#ffc04d', 120);
    // Verktøyveggen
    k.verktoyvogn(at(-15.6, -0.9, 1).block(0, 0, 1.4, 0.6, 1)); k.donkraft(at(-15.4, 1, 0)); { const h = k.shelf(3, -0.6, 1.8, 2.2, 0x4a4e58, false); for (let i = 0; i < 5; i++) k.goods(h, 0, 0.075 + (i / 5) * 2.13, 0.2, 1.7, 0.36, 'bil', 0.28); } for (let i = 0; i < 4; i++) k.dekk(at(15.6, 1.4), 0, i * 0.23, 0);
    on(1, 0.4).text(0, 1.9, 0.05, 2.4, 0.9, 'HUSKEREGEL', 'Rust er også en form for alderdom', '#f4f1e8', '#a8322a', 170); for (const x of [-10, 0, 10]) for (const z of [-5.4, 3.6]) k.panel(x, z, 5, 0.5);
    k.point(-2.2, 7.4, 'Gå inn i huset', () => G.enterRoom('fredheim'), 1.3); k.rug(0, 7.4, 2.4, 2.4, 0x33424a, 0xffb040);
  },
  people() { stall(); }, leave: tomStall };
