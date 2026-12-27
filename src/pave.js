// Sideoppdraget «Paven på besøk»: kjøreturen, scenene, løpet mot Paven og Rallypresten, og premien.
// Paven er helt oppdiktet. Replikkene står i docs/MANUS-NY.md, og lyden slås opp på nøyaktig samme tekst.
import * as THREE from 'three';
import { G, clamp, dist, forceWeather, writeSave } from './util.js';
import { tap } from './input.js';
import { groundH, roadPos, blocked } from './world.js';
import { addPoints, makePerson, removePerson } from './people.js';
import { makeCar, removeCar } from './cars.js';
import { enterCar } from './player.js';
import { dialog, objective, prompt, popup, toast } from './hud.js';
import { sfx } from './audio.js';
import { puff } from './gfx.js';
import { speak, warmUp } from './voice.js';
import { cut, CAST } from './cutscene.js';
import { SCENES } from './scenes.js';
import { Fail, mark, unmark, npc, setHour, onEnd } from './missions.js';
import { confetti } from './missions2.js';
import { vaffelfat } from './utstyr.js';
import { companion } from './companion.js';
import { nyttLop, path, clock } from './race.js';
import { gavebil } from './garage.js';
import { $, addSpot, board, fade, nok, offer, runSide } from './side.js';

// ---------- Folkene ----------
export const PAVEN = { name: 'Paven', hode: 'm8', kvit: 1, skin: 0xc98d72, hair: 0xe6e3dc, hs: 'short', beard: 0xe6e3dc, wide: 1.2, size: 0.97, robe: true, shirt: 0xf6f4ee, pants: 0xf0ede4, shoes: 0x7a1f1a, glasses: true, pellerin: 0xf8f6f0, skjerp: 0xefece2, kors: 0xe0a92e, collar: 0xfaf8f2, kalott: 0xfaf8f2 };
const I_BIL = { ...PAVEN, robe: undefined, kropp: 'mkjole', skjerp: undefined, pants: 0x1c1c20, shoes: 0x1c1c20 }; // uten skjørtet på kjolen, som ellers stikker ut under lave biler
export const RALLY = { name: 'Rallypresten', hode: 'm3', skin: 0xd3a08a, hair: 0x33201a, hs: 'short', jacket: 0x1c1a1c, shirt: 0x17171b, pants: 0x23242a, shoes: 0x111113, collar: 0xf8f8f8, gloves: 0x1a1614, shades: true };
CAST.p = ['Paven', PAVEN]; CAST.r = ['Rallypresten', RALLY];

// ---------- Replikkene ute i byen. [hvem, tekst] ----------
export const PRAT = {
  by: [['p', 'Så fin by. Hvor er Peterskirken deres?'], ['l', 'Den der. Taket lekker.'], ['p', 'Vårt også. Ikke si det til noen.']],
  lop: [['p', 'Saligprisningene sier ingenting om fartsgrenser!'], ['r', 'Be for bremsene mine! Jeg har ikke brukt dem ennå!'], ['p', 'Unna, unna! Jeg velsigner dere i farta!']],
};
const PI = Math.PI, P = () => (G.save.side.pave ||= {}); // vunnet: 1 når løpet er vunnet, ferdig: 1 når oppdraget er fullført, bil: se garage.js
const N = (i, j) => ({ x: roadPos(i), z: roadPos(j) }), KIRKE = { x: -21, z: -9 }, TORG = { x: -36, z: 5 }, STRAND = { x: 150, z: 296 }, START = { x: 72, z: 206 }, PAVEBIL = { x: 77.6, z: 199, h: PI };
const FOLK = [{ skin: 0xe0ad8c, hair: 0xb89a68, hs: 'short', shirt: 0x3f6f8f, pants: 0x2a2f3a, lue: 0xc02a38 }, { skin: 0xd6a482, hair: 0x5a4634, hs: 'bob', shirt: 0xd8a93a, pants: 0x3a3f4a, scarf: 0x2f6e4a }, { skin: 0x9a6a48, hair: 0x2a1c14, hs: 'short', shirt: 0x7a2f2a, pants: 0x23262c }, { skin: 0xd9a282, hair: 0x3a2418, hs: 'bun', shirt: 0x6d8fc4, pants: 0x30343c, lue: 0xf2efe6 }];
const vaffel = (g) => { const f = vaffelfat(); f.scale.setScalar(0.72); g.add(f); const ost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.075), new THREE.MeshStandardMaterial({ color: 0xa8662c, roughness: 0.6 })); for (const [x, z, r] of [[0.03, 0.02, 0.3], [-0.04, -0.03, -0.5]]) { const q = ost.clone(); q.position.set(x, 0.075, z); q.rotation.y = r; g.add(q); } };
const bil = (S, t, x, z, h, o) => { const c = S.car(t, x, z, h, o); c.y = groundH(x, z); return c; };

// ---------- Scenene ----------
Object.assign(SCENES, {
  pave: { id: 'pave', hour: 13, music: 'lur', focus: [-34, -10], *play(S) {
    S.cast('b', -35.1, -14.1, 0, { feel: 'glad' }); S.cast('p', -33, -14, 0, { feel: 'varm', act: 'rekk' }); S.cast('j', -35.3, -11.4, 'b', { look2: 'p', feel: 'undrer' }); S.cast('l', -32.9, -11.4, 'p', { look2: 'p', feel: 'undrer' }); S.look('b', 'j'); S.look('p', 'j'); const c = bil(S, 'pave', -30.5, 3.4, -PI / 2);
    S.pan([-22, 1.5, -1], [-24.5, 1.8, -4], [-35, 5, -17], [-34.4, 2.2, -14], { fov: 50 }); yield* S.intro('Paven på besøk', 'Allmennkirken, klokka ett'); S.cu('b', 'j', { yaw: 0.3 }); yield* S.say('b', 'Barna mine. Dette er … ja. Dere ser jo hvem det er.', { act: 'rekk', feel: 'glad' });
    S.ots('p', 'j', { side: 1 }); yield* S.say('j', 'Er det …', { feel: 'undrer', act: '' }); S.cu('p', 'j', { yaw: -0.3, d: 1.7 }); yield* S.say('p', 'Ja. Men si det ikke til noen. Jeg er på ferie.', { feel: 'glad', act: 'prat' }); S.look('p', 'l'); S.cu('l', 'p', { yaw: 0.38 }); yield* S.say('l', 'Du har på deg hele drakten.', { act: '' });
    S.cam({ see: ['p'], face: ['p'], fov: 34, tau: 8, at: (k) => [[-34.1 + k * 0.1, 1.7, -11.2], [-33.1, 1.35, -14]] }); S.act('p', 'rekk'); yield* S.say('p', 'Det er feriedrakten.', { act: 'rekk', feel: 'glad' }); S.look('l', 'b'); S.look('j', 'b'); S.look('p', 'b'); S.act('p', '');
    S.cam({ see: ['b', 'p'], fov: 34, tau: 8, at: (k) => [[-34 + k * 0.2, 1.8, -10.4], [-34, 1.45, -14]] }); yield* S.say('b', 'Han har ett ønske. Han vil se Nådevik, og han vil smake brunost.', { feel: 'varm' }); S.look('p', [c.x, 1, c.z]); S.cam({ see: [], fov: 40, tau: 7, up: 0.04, at: (k) => [[-34.6 + k * 0.6, 1.75, 8.6], [c.x, 1.05, c.z]] }); yield* S.say('p', 'Pavemobilen min går i tjue. Kjører dere fortere?', { feel: 'varm' });
    S.look('p', 'j'); S.look('j', 'p'); S.look('l', 'j'); S.two(['j', 'l'], { side: 1, d: 2.6, bias: 0.45 }); yield* S.say('j', 'Lydia mener det.', { feel: 'varm' }); S.look('l', 'p'); S.cu('l', 'p', { yaw: 0.38 }); yield* S.say('l', 'Jeg har aldri sagt at det er bra.', { act: 'kors', feel: 'rolig' }); S.feel('p', 'ler'); S.act('p', 'laugh'); S.cu('p', 'l', { yaw: 0.3, d: 1.8 }); yield* S.hold(1.4);
  } },
  pavetorg: { id: 'pavetorg', hour: 13.4, music: 'lur', focus: [-24, 37], *play(S) {
    S.cast('p', -25.4, 36.6, 0.5, { feel: 'undrer', act: 'baere' }); S.cast('j', -23.6, 38, 'p', { look2: 'p', feel: 'varm' }); S.cast('l', -25.6, 38.8, 'p', { look2: 'p', feel: 'varm' }); const f = S.prop(vaffel); S.hold2(f, 'p', 'R', [-0.17, -0.05, 0.05], [1.45, 0, 0]);
    S.pan([-28.8, 2, 43.4], [-28, 1.8, 42.2], [-25, 1.3, 37.6], [-25, 1.3, 37.6], { fov: 44, see: ['p', 'j', 'l'], tau: 8 }); S.card('Torget', 'Vaffel med brunost'); S.look('p', f.position); yield* S.hold(1.6); S.cu('p', 'j', { yaw: 0.34, d: 1.75 }); yield* S.say('p', 'Brunt. Søtt. Og det er ost?', { act: 'baere', feel: 'undrer' });
    S.look('p', 'j'); S.cu('j', 'p', { yaw: -0.35 }); yield* S.say('j', 'Vi diskuterer det fortsatt.', { act: 'skuld', feel: 'varm' }); S.card(); S.cu('p', 'j', { yaw: 0.34, d: 1.6 }); yield* S.say('p', 'Dette må vi ha i Vatikanet.', { act: 'baere', feel: 'glad' }); S.look('l', 'j'); S.look('j', 'l'); S.two(['j', 'l'], { side: 1, d: 2.8, bias: -0.3 }); S.feel('l', 'ler'); S.feel('j', 'glad'); yield* S.hold(1.2);
  } },
  pavestrand: { id: 'pavestrand', hour: 14.2, music: 'minne', focus: [150, 306], *play(S) {
    S.cast('p', 150, 307, 0, { feel: 'varm' }); S.cast('l', 148.4, 306.6, 'p', { look2: 'p', feel: 'varm' }); S.cast('j', 151.7, 306.6, 'p', { look2: 'p', feel: 'glad' }); S.look('p', [150, 1.5, 340]); FOLK.forEach((l, i) => S.extra(143.5 + i * 1.5, 314.6 + (i % 2) * 0.9, 'p', l, { act: 'wave', feel: 'glad', look2: 'p' }));
    S.pan([146, 2.6, 300], [147, 2.2, 302.2], [150.4, 1.5, 312], [150.2, 1.4, 311], { fov: 52, up: 0.04 }); S.card('Solstranda', 'Utsikten'); yield* S.hold(2.2); S.look('p', [146, 1.5, 315]); S.act('p', 'wave'); S.cu('p', [146.5, 1.6, 315], { yaw: 0.45, d: 1.8 }); yield* S.say('p', 'I Roma står jeg på en balkong og vinker. Her vinker folk først.', { act: 'wave', feel: 'glad' }); S.card();
    S.act('p', ''); S.look('p', 'l'); S.cu('l', 'p', { yaw: -0.4 }); yield* S.say('l', 'De tror du er en snømann.', { act: '', feel: 'varm' }); yield* S.hold(0.5); S.cu('p', 'l', { yaw: 0.35, d: 1.6 }); S.feel('p', 'glad'); yield* S.say('p', 'Det er det fineste noen har trodd om meg.', { act: 'varme', feel: 'glad' });
    S.look('p', [146, 1.5, 315]); S.act('p', 'wave'); S.cam({ see: ['l', 'p', 'j'], fov: 42, tau: 8, at: (k) => [[149, 1.8, 313.4 + k * 0.6], [150, 1.2, 307]] }); yield* S.hold(1.8);
  } },
  utfordring: { id: 'utfordring', hour: 14.8, music: 'lur', focus: [72, 195], *play(S) {
    const pm = bil(S, 'pave', 68.4, 199.5, PI); bil(S, 'valfart', 76.4, 199.8, PI, { color: 0x7a2f2a }); const te = bil(S, 'testament', 72.3, 232, PI, { color: 0x20242a, sjåførLook: RALLY, kjent: 1 }); te.driver = 'racer';
    S.cast('p', 70.9, 193.2, 0.4, { feel: 'varm' }); S.cast('j', 72.7, 192.8, 0, { feel: 'rolig' }); S.cast('l', 74.2, 193.2, -0.35, { feel: 'rolig', act: 'kors' }); S.cast('r', 72.4, 196.6, PI, { feel: 'rolig', act: 'lomme' }); S.a.r.hidden = true; for (const k of 'pjl') S.look(k, [72.3, 1, 215]); let v = 15; const stopp = 203.4;
    S.each = () => { if (te.z > stopp) { const d = te.z - stopp; v = Math.min(15, 0.4 + d * 1.25); te.z = Math.max(stopp, te.z - v * G.dt); te.spin += (v / te.T.r) * G.dt; } te.y = groundH(te.x, te.z); te.g.position.set(te.x, te.y, te.z); }; sfx('honk');
    S.cam({ see: ['p', 'j', 'l'], fov: 46, tau: 7, up: 0.06, at: (k) => [[69.4 - k * 0.4, 1.8, 188], [72.4, 1.15, 199]] }); S.card('Nådevik Grand Prix', 'Startstreken'); yield* S.until(() => te.z <= stopp + 0.3, 5); te.z = Math.min(te.z, stopp); te.driver = null; sfx('door'); S.a.r.hidden = false; S.card(); for (const k of 'pjl') S.look(k, 'r');
    S.look('r', 'p'); S.cu('r', 'j', { yaw: 0.35, d: 1.7 }); yield* S.say('r', 'Står dere stille? Med de motorene?', { feel: 'undrer', act: 'lomme' }); S.look('j', 'p'); S.cu('j', 'r', { yaw: 0.4 }); yield* S.say('j', 'Rallypresten. Han bremser bare for nattverd.', { act: '', feel: 'varm' }); S.look('j', 'r'); S.look('r', 'p'); S.ots('r', 'p', { side: 1 }); yield* S.say('p', 'Kjører du fort, min sønn?', { feel: 'varm' });
    S.cu('r', 'p', { yaw: -0.35 }); yield* S.say('r', 'Bare når Ånden driver meg. Den driver ganske hardt.', { act: 'kors', feel: 'alvor' }); S.cu('p', 'r', { yaw: 0.35, d: 1.65 }); yield* S.say('p', 'Tre biler. Én runde. Den siste må synge på gudstjenesten på søndag.', { act: 'peke', feel: 'glad' });
    S.look('l', 'p'); S.look('p', 'l'); S.look('j', 'p'); S.cu('l', 'p', { yaw: -0.42 }); yield* S.say('l', 'Du sa at den går i tjue.', { act: 'kors', feel: 'undrer' }); S.cu('p', 'l', { yaw: 0.35, d: 1.55 }); yield* S.say('p', 'Jeg sa ikke i hvilket gir.', { act: '', feel: 'glad' });
    S.cam({ see: [], fov: 46, tau: 6, up: 0.02, at: (k) => [[72.4, 0.85 + k * 0.3, 190.6 - k], [72.4, 1, 200]] }); for (const k of 'pjlr') S.a[k].hidden = true; pm.sjåførLook = PAVEN; pm.kjent = 1; pm.driver = te.driver = 'racer'; S.each = () => { pm.spin += 0.0001; te.spin += 0.0001; }; yield* S.hold(1.7);
  } },
  pavevant: { id: 'pavevant', hour: 15.2, music: 'lur', focus: [72, 152], *play(S) {
    const pm = mål(S); for (let i = 0; i < 40; i++) puff(72, 4, 152, { color: [0xff5db1, 0xffc04d, 0x4fd8c4][i % 3], vy: 4, spread: 12, g: 6, life: 1.8, size: 0.2 }); S.feel('j', 'glad');
    S.cam({ see: ['p', 'j', 'l', 'r'], fov: 46, tau: 8, at: (k) => [[72.3, 1.9, 145.6 + k * 0.5], [72.3, 1.2, 152]] }); S.card('Først i mål', 'Jonas og Lydia vant'); yield* S.hold(1.6); S.cu('p', 'j', { yaw: 0.35, d: 1.7 }); yield* S.say('p', 'Slått av en mann med gitar uten strenger. Det skal jeg skrifte.', { feel: 'glad' }); S.card();
    S.look('j', 'r'); S.look('p', 'r'); S.cu('r', 'j', { yaw: -0.35 }); yield* S.say('r', 'Jeg var foran helt til jeg ikke var det.', { act: 'kors', feel: 'alvor' }); S.look('p', 'j'); S.look('j', 'p'); S.look('r', 'p'); S.cu('p', 'j', { yaw: 0.35, d: 1.6 }); yield* S.say('p', 'Ta Pavemobilen. Jeg skal ikke ha mer enn jeg trenger, og jeg trenger en taxi.', { act: 'rekk', feel: 'varm' });
    S.look('j', [pm.x, 1.2, pm.z]); S.cam({ see: [], fov: 40, tau: 6, up: 0.04, at: (k) => [[64.7 + k * 0.7, 1.7, 151.4], [pm.x, 1.05, pm.z]] }); yield* S.hold(1.3); S.look('j', 'p'); S.cu('j', 'p', { yaw: -0.35 }); yield* S.say('j', 'Får jeg den? På ordentlig?', { act: '', feel: 'undrer' }); S.cu('p', 'j', { yaw: 0.35, d: 1.5 }); yield* S.say('p', 'Kjør den som om noen du er glad i, sitter bak.', { act: 'varme', feel: 'varm' });
    S.look('j', 'l'); S.look('l', 'j'); S.face('j', 'l'); S.face('l', 'j'); S.act('j', ''); S.feel('l', 'varm'); S.feel('j', 'varm'); S.two(['j', 'l'], { side: 1, d: 2.7 }); yield* S.hold(1.7);
  } },
  pavetapte: { id: 'pavetapte', hour: 15.2, music: 'lur', focus: [72, 152], *play(S) {
    mål(S); S.feel('j', 'trist'); S.act('j', 'skuld'); S.cam({ see: ['p', 'j', 'l', 'r'], fov: 46, tau: 8, at: (k) => [[72.3, 1.9, 145.6 + k * 0.5], [72.3, 1.2, 152]] }); S.card('I mål', 'Noen må synge på søndag'); yield* S.hold(1.5); S.cu('p', 'j', { yaw: 0.35, d: 1.7 }); yield* S.say('p', 'De siste skal bli de første. Men ikke i dag.', { feel: 'glad' }); S.card();
    S.act('j', ''); S.cu('j', 'p', { yaw: -0.35 }); yield* S.say('j', 'Hvilken salme vil dere høre?', { feel: 'varm' }); S.look('p', 'l'); yield* S.hold(0.4); S.look('p', 'j'); S.cu('p', 'j', { yaw: 0.35, d: 1.5 }); yield* S.say('p', 'Alle versene.', { feel: 'glad', act: '' });
    S.feel('l', 'ler'); S.act('l', 'laugh'); S.feel('r', 'glad'); S.look('l', 'j'); S.look('j', 'l'); S.face('j', 'l'); S.face('l', 'j'); S.two(['j', 'l'], { side: 1, d: 2.7 }); yield* S.hold(1.7);
  } },
});
function mål(S) { // etter målstreken: de tre bilene på rad, og alle fire foran dem
  const pm = bil(S, 'pave', 68.2, 157.4, PI - 0.35); bil(S, 'testament', 76.6, 157.6, PI + 0.35, { color: 0x20242a }); bil(S, 'valfart', 72.4, 160.2, PI, { color: 0x7a2f2a });
  S.cast('p', 70.6, 151.6, PI - 0.5, { feel: 'glad' }); S.cast('j', 72, 151.2, 'p', { look2: 'p' }); S.cast('l', 73.3, 151.6, 'p', { look2: 'p', feel: 'glad' }); S.cast('r', 74.7, 152.1, 'p', { look2: 'p', feel: 'rolig' }); S.look('p', 'j'); return pm;
}

// ---------- Prat i farta ----------
// Går ved siden av kjøringen: spilleren styrer hele tiden. E eller «Neste» tar neste replikk.
function* prat(L) {
  for (const [k, text] of L) {
    dialog(CAST[k][0], text, true); const V = speak(k, text), les = clamp(1.6 + text.length * 0.065, 2.4, 6); let t = 0, gap = 0; yield;
    while (!(t > 0.3 && (tap('use') || tap('next'))) && (V && !V.failed ? gap < 0.45 && t < V.dur + 3 : t < les)) { t += G.dt; if (V?.ended) gap += G.dt; yield; } V?.stop();
  } dialog();
}
const ved = (gen, w = 0) => { let ferdig = false; return () => { if (!ferdig && (w -= G.dt) <= 0) ferdig = gen.next().done; return ferdig; }; };

// ---------- Løpet ----------
const LOP = { id: 'pave', name: 'Paven på besøk', way: [N(5, 4), N(7, 4), N(7, 2), N(3, 2), N(3, 7), N(5, 7), { x: 72, z: 190 }, { x: 72, z: 152 }], pay: [4000, 1500, 1500], v: 25, cs: 11, foes: [['Paven', 'pave', 0xf7f5ee, { sjåførLook: PAVEN, kjent: 1 }], ['Rallypresten', 'testament', 0x20242a, { sjåførLook: RALLY, kjent: 1 }]] };
// De to holder seg i nærheten, så løpet er åpent til siste sving. Ligger de foran, letter de litt på gassen.
function jevn(me) { const s0 = me.P[me.i].s, topp = Math.min(LOP.v, me.car.T.vmax * (me.car.boost || 1) * 0.8); me.foes.forEach((q, i) => { const r = q.race, d = r.P[r.i].s - s0, k = clamp(0.93 - d * 0.008, 0.64, s0 > LOP.len - 200 ? 0.84 : 1.05); r.v = (topp - i * 0.7) * k; r.cs = (LOP.cs - i * 0.3) * clamp(k, 0.85, 1.08); }); }
function* løpet(T) { // svarer med plasseringen. 3 om bilen ble døpt eller forlatt underveis
  const L = (T.lop = nyttLop(LOP)), me = L.me, si = PRAT.lop.map((q, i) => ({ at: [5, 24, 46][i], q: ved(prat([q])) })); G.hp = 100; let plass = 3, tid = 0;
  try { while (true) { companion.state.quiet = 6; if (me.go) { jevn(me); if (me.place) { if (si.length) { si.length = 0; G.voice?.stop(); dialog(); } } else if (si[0] && me.t > si[0].at && si[0].q()) si.shift(); } if (L.gen.next().done) break; yield; } plass = me.place; tid = me.time; } catch (e) { if (!(e instanceof Fail)) throw e; dialog(); toast('Ut av løpet', e.message, 3200); let w = 1.6; while ((w -= G.dt) > 0 || G.over) yield; }
  const rad = me.foes.map((q) => [q.name, q.T.name, q.race.done ? clock(q.race.done) : 'På vei', q.race.done || 1e4 - q.race.i]).concat([['Jonas', me.car?.T.name || '', tid ? clock(tid) : 'Kom ikke i mål', tid || 1e5]]).sort((a, b) => a[3] - b[3]).map(([a, b, c], i) => [`${i + 1}. ${a}`, b, c]);
  dialog(); G.voice?.stop(); L.rydd(); T.lop = null; return { plass, rad };
}
function* velg(res) { // tapte: prøv en gang til, eller ta plassen som den er
  let svar = null; const A = $('sideagain'), før = A.textContent, rydd = () => (A.textContent = før), vis = () => { board({ title: `${res.plass}. plass`, sub: 'Paven venter gjerne. Rallypresten later som han ikke bryr seg.', rows: res.rad, close: 'Godta plassen', again: () => (svar = 'igjen') }); A.textContent = 'Prøv løpet på nytt'; $('sideclose').onclick = () => { svar = 'godta'; G.resume(); }; };
  onEnd(rydd); vis(); yield; while (!svar) { if (G.mode === 'play') vis(); yield; } rydd(); fade(); return svar;
}

// ---------- Kjøreturen ----------
const ledig = (x, z) => { for (let r = 2.2; r < 9; r += 1.6) for (let a = 0; a < 6.2; a += 0.7) { const q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (!blocked(q.x, q.z)) return q; } return { x, z }; };
const kant = (p) => { const j = clamp(Math.round(p.z / 72 + 4), 1, 7), z = roadPos(j) + 3.6, x = clamp(p.x, -200, 200); for (let k = 0; k < 14; k++) { const q = { x: x + (k % 2 ? 1 : -1) * k * 3, z }; if (!G.cars.some((c) => dist(c, q) < 5.5)) return q; } return { x, z }; }; // en ledig plass langs nærmeste gate
const brukbar = (c) => !c.gone && !c.rail && !c.locked && !c.driver && c.hp > 0 && c.T.L < 7;
function lån(T, p, h = -PI / 2) { const c = makeCar('valfart', p.x, p.z, h, { color: 0x7a2f2a, keep: { x: p.x, z: p.z } }); T.biler.push(c); return c; }
const flytt = (p, o) => Object.assign(p, { x: o.x, z: o.z, y: groundH(o.x, o.z), vx: 0, vy: 0, vz: 0, goal: null, state: 'idle', tilt: 0 });
// Sørger for at Paven er med: han går etter til fots, setter seg inn når spilleren gjør det, og går ut igjen når bilen forlates. Svarer true når han sitter i bilen.
function følge(T) {
  const p = T.paven, c = G.car, f = G.focus; companion.state.quiet = 6;
  if (T.bil && (T.bil !== c || T.bil.gone)) { const b = T.bil; b.gjest = null; T.bil = null; flytt(p, b.gone || dist(b, f) > 40 ? ledig(f.x, f.z) : ledig(b.x, b.z)); p.hidden = false; }
  if (T.bil) { Object.assign(p, { x: c.x, z: c.z, y: c.y }); return true; }
  if (G.inside) { objective('Paven venter ute'); return false; } if (dist(p, f) > 45) flytt(p, ledig(f.x, f.z));
  if (c) { if (c.T.L > 7) { objective('Paven vil helst ha en vanlig bil'); return false; } if (dist(p, c) < 4.4 && Math.abs(c.f || 0) < 2) { T.bil = c; c.gjest = I_BIL; p.hidden = true; p.goal = null; sfx('door'); return true; } p.goal = { x: c.x, z: c.z }; p.goalSpeed = 4.4; p.goalR = 3; objective('Vent på Paven. Han går så fort kjolen tillater.'); return false; }
  p.goal = dist(p, f) > 4 ? { x: f.x, z: f.z } : null; p.goalSpeed = 3.6; p.goalR = 3; if (!(T.siste && brukbar(T.siste) && dist(T.siste, f) < 70)) T.siste = G.cars.find((q) => brukbar(q) && dist(q, f) < 26) || lån(T, kant(f)); const b = T.siste;
  objective('Sett deg i bilen, så setter Paven seg inn'); if (!T.merkeB) T.merkeB = mark(b, { r: 0, color: '#ffd23f' }); T.merkeB.x = b.x; T.merkeB.z = b.z; G.target = T.merkeB; return false;
}
function* kjør(T, mål, tekst, r, sier) {
  T.merke = mark(mål, { r }); const si = sier && ved(prat(sier), 5);
  while (true) { if (følge(T)) { if (T.merkeB) { unmark(T.merkeB); T.merkeB = null; } G.target = T.merke; objective(tekst); si?.(); if (dist(G.focus, mål) < r) { if (Math.abs(G.car.f) < 2.5) break; prompt('Stopp bilen'); } } yield; }
  unmark(T.merke); T.merke = null; objective(''); dialog(); G.voice?.stop(); sfx('coin'); T.siste = G.car;
}
function iBil(T) { // før løpet: Jonas må sitte i noe som kan kjøre fort nok
  if (G.car && G.car.T.L < 7 && G.car.hp > 20 && !G.car.gone) return; if (G.car) { G.car.driver = null; for (const q of G.duo) { q.car = null; q.pose = null; } } G.leaveRoom?.(true); const o = { x: 74.7, z: 204.5 }; for (const q of [...G.cars]) if (!q.keep && !q.mine && dist(q, o) < 6) removeCar(q);
  const c = T.siste && brukbar(T.siste) ? T.siste : lån(T, o, PI); Object.assign(c, { ...o, y: groundH(o.x, o.z), vx: 0, vz: 0, h: PI }); for (const q of G.duo) flytt(q, c); enterCar(c);
}
function* oppdrag(T) {
  G.hp = 100; setHour(13.2); forceWeather('mission', 'snow'); warmUp([...PRAT.by, ...PRAT.lop]); bareJonas(T); yield* cut(SCENES.pave); fade();
  T.paven = npc(PAVEN, { x: -26, z: -5.5 }, 1); T.paven.name = 'Paven'; const pm = makeCar('pave', PAVEBIL.x, PAVEBIL.z, PAVEBIL.h, { color: 0xf7f5ee, keep: PAVEBIL, locked: true }); T.biler.push(pm);
  if (!G.car) T.siste = G.cars.find((c) => brukbar(c) && dist(c, G.focus) < 26) || lån(T, kant({ x: -27, z: 0 }));
  yield* kjør(T, TORG, 'Kjør Paven til Torget. Han vil smake brunost.', 8, PRAT.by); yield* cut(SCENES.pavetorg); fade();
  yield* kjør(T, STRAND, 'Vis Paven utsikten på Solstranda', 11); yield* cut(SCENES.pavestrand); fade();
  yield* kjør(T, START, 'Kjør Paven tilbake til Pavemobilen, ved startstreken', 10); yield* cut(SCENES.utfordring); fade();
  if (T.bil) { T.bil.gjest = null; T.bil = null; } T.paven.hidden = true; removeCar(pm); let res;
  do { iBil(T); T.siste = G.car; res = yield* løpet(T); } while (res.plass > 1 && (yield* velg(res)) === 'igjen');
  T.vant = res.plass === 1; yield* cut(SCENES[T.vant ? 'pavevant' : 'pavetapte']); fade();
}
// Dette er løpet til Jonas. Er Lydia valgt, bytter de plass så lenge oppdraget varer.
function bareJonas(T) { T.active = G.active; const i = G.duo.findIndex((q) => q.name === 'Jonas'); G.bareJonas = true; if (i >= 0) bytt(i); }
function bytt(i) {
  if (i === G.active) return; const a = G.player, b = G.duo[i]; if (a.car) { b.car = a.car; b.pose = 'sit'; } else { const o = { x: b.x, y: b.y, z: b.z, h: b.h }; b.car = null; b.pose = null; Object.assign(b, { x: a.x, y: a.y, z: a.z, h: a.h }); Object.assign(a, o); }
  G.active = i; Object.assign(b, { state: 'idle', tilt: 0, dance: 0 });
}
function start() {
  const T = { biler: [], time: G.hour }; runSide('Paven på besøk', oppdrag(T), {
    stop() { T.lop?.rydd(); T.lop = null; G.bareJonas = false; dialog(); for (const c of G.cars) c.gjest = null; for (const c of T.biler) if (!c.gone) { if (c.driver === 'player') { c.keep = null; c.left = 90; } else removeCar(c); } if (T.active !== undefined && !G.over) bytt(T.active); setHour(T.time); },
    done() { ferdig(T); }, fail(why) { toast('Pavebesøket er avbrutt', why === 'Avbrutt' ? 'Paven tok en taxi. Han venter ved kirken.' : why, 3400); },
  });
}
function ferdig(T) {
  const s = P(), full = T.vant ? !s.vunnet : !s.ferdig, k = full ? 1 : 0.5, kr = (T.vant ? 4000 : 1500) * k, nåde = 200 * k; let bil = ''; if (T.vant) { if (!s.bil) { gavebil(66.4, 158, PI); bil = s.bil === 1 ? 'Pavemobilen er din. Den står ved veikanten.' : 'Pavemobilen er din. Den kommer når det er plass i garasjen.'; } s.vunnet = 1; }
  s.ferdig = 1; G.save.kr += kr; addPoints(nåde, true); writeSave(); sfx(T.vant ? 'hallelujah' : 'win'); if (T.vant) confetti(G.focus.x, 1.5, G.focus.z); popup(`+${nok(kr)}, +${nåde} nåde`, '#9dffb0'); toast(T.vant ? 'Paven på besøk: seier!' : 'Paven på besøk', bil || (T.vant ? 'Paven og Rallypresten vil ha omkamp.' : 'Øv på salmen. Alle versene.'), 5200);
}
// Paven står og venter ved kirken så lenge stedet er åpent, også midt i andre oppdrag
let gjest = null;
function vent() {
  const s = pave.spot, vis = s && s.når() && !G.inside && G.mission !== -2, x = s.x, z = s.z - 0.9; if (!vis || gjest?.gone) { if (gjest && !gjest.gone) removePerson(gjest); gjest = null; if (!vis) return; }
  if (!gjest) { gjest = makePerson('venter', x, z, PAVEN); Object.assign(gjest, { name: 'Paven', state: 'idle', base: 'idle', h: 0, face: true, feel: 'glad' }); } if (!G.people.includes(gjest)) G.people.push(gjest);
  if (dist(gjest, s) > 1.5 && dist(gjest, G.focus) > 30) Object.assign(gjest, { x, z, y: groundH(x, z), vx: 0, vz: 0, state: 'idle', tilt: 0 });
}
export const pave = { LOP, PRAT, PAVEN, RALLY, spot: null, start, jevn, vent, get gjest() { return gjest; } };
export function initPave() {
  path(LOP); pave.spot = addSpot({ ...KIRKE, r: 2.6, up: 3.3, icon: '🔑', color: '#d9a21b', name: 'Paven på besøk', ask: 'Hør om «Paven på besøk»', når: () => G.save.mission >= 2, open() {
    const s = P(); offer({ name: 'Paven på besøk', sub: 'Biskop Bodil har fått en gjest', desc: `En hvitkledd mann på ferie vil se Nådevik. Vis ham rundt: vaffel på Torget, så utsikten på Solstranda. Du kjører som Jonas. Etterpå kan det bli litt fart, ${(LOP.len / 1000).toFixed(1).replace('.', ',')} km av den.`, reward: s.vunnet ? `Du har vunnet før. Nå er premien ${nok(2000)} og 100 nåde ved seier.` : `Premie: ${nok(4000)}, 200 nåde og en overraskelse ved seier, ellers ${nok(s.ferdig ? 750 : 1500)} og ${s.ferdig ? 100 : 200} nåde.`, yes: start });
  } });
}
