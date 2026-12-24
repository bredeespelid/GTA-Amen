import * as THREE from 'three';
import { G, dist, clamp, rand, pick, writeSave } from './util.js';
import { I, tap } from './input.js';
import { PLACES, SHOPS, books, groundH, roadPos, WATER } from './world.js';
import { makePerson, removePerson, LOOKS, addPoints, setSin, randomLook } from './people.js';
import { makeCar, removeCar, join } from './cars.js';
import { popup, toast, big, bigOff, dialog, objective, timer, prompt, hasPrompt, bubble, RANKS } from './hud.js';
import { sfx } from './audio.js';

class Fail extends Error {}
let run = null, cleanup = [], failWhy = null, beams = [], left = null, items = [], bookMesh;
const J = 'Jonas', L = 'Lydia', B = 'Biskop Bodil', M = 'Magnus Mammon';

// ---------- Byggeklosser for oppdrag. Hver yield er ett bilde. ----------
function* say(...lines) {
  G.talking = true;
  for (const [who, text] of lines) { dialog(who, text, true); let t = 0, blip = 0; yield; while (!(t > 0.35 && tap('next'))) { t += G.dt; blip -= G.dt; if (blip < 0 && t < text.length * 0.03) { sfx('talk'); blip = 0.09; } G.safe = Math.max(G.safe, 0.5); yield; } }
  dialog(); G.talking = false;
}
function mark(p, o = {}) { const m = { x: p.x, z: p.z, r: 3.5, color: '#ff5db1', ...o }; G.markers.push(m); if (!o.quiet) G.target = m; return m; }
const unmark = (m) => { G.markers = G.markers.filter((q) => q !== m); if (G.target === m) G.target = null; };
function* go(p, text, o = {}) { objective(text); const m = mark(p, o); while (dist(G.focus, m) > m.r || (o.stop && G.car && Math.abs(G.car.f) > 2) || (o.foot && G.car)) { if (o.stop && G.car && dist(G.focus, m) < m.r) prompt('Stopp bilen'); else if (o.foot && G.car && dist(G.focus, m) < m.r) prompt(key('F', 'Gå ut av bilen')); yield; } unmark(m); objective(''); sfx('coin'); }
function* wait(s) { while ((s -= G.dt) > 0) yield; }
const npc = (look, p, h = 0, o = {}) => { const q = makePerson('mission', p.x, p.z, look); q.state = q.base = 'idle'; q.h = h; q.face = true; Object.assign(q, o); cleanup.push(() => removePerson(q)); return q; };
const car = (t, x, z, h, o = {}) => { for (const c of [...G.cars]) if (!c.keep && c.driver !== 'player' && Math.hypot(c.x - x, c.z - z) < 8) removeCar(c); const c = makeCar(t, x, z, h, { keep: { x, z }, ...o }); cleanup.push(() => { c.keep = null; c.left = 90; }); return c; };
const key = (k, t) => (G.touch ? t : `[${k}] ${t}`);
const tick = () => { if (left !== null) { left -= G.dt; timer(Math.max(0, left)); if (left <= 0) throw new Fail('Tiden løp ut'); } };
const bodilPos = { x: -34, z: -13.6 };

export { Fail, say, mark, unmark, go, wait, npc, car, item, drop, key };
export const onEnd = (f) => cleanup.push(f); // kjøres når oppdraget er over, uansett hvordan
export const setTime = (s) => { left = s; if (s === null) timer(null); }; // nedtelling. null slår den av

// ---------- Oppdragene ----------
export const MISSIONS = [
  { name: 'Kallet', desc: 'Biskop Bodil har ringt sju ganger. Kjør til Allmennkirken og hør hva hun vil.', sub: 'Alle begynner et sted', kr: 100, pts: 50, at: PLACES.home, *play() {
    const v = car('valfart', -126, 68, Math.PI / 2, { color: 0x7a2f2a });
    yield* say([L, 'Jonas. Våkne. Biskopen har ringt sju ganger.'], [J, 'Sju? Det er jo et hellig tall.'], [L, 'Det er et irritert tall. Kom igjen, Valfarten står i gata.']);
    objective(`Sett deg i Valfart 240. ${G.touch ? 'Trykk på «Bil»' : 'Trykk F'}`); const m = mark(v, { r: 0 }); while (!G.car) { m.x = G.car ? 0 : v.x; m.z = v.z; yield; } unmark(m);
    if (G.car !== v) yield* say([L, 'Det der er ikke bilen vår.'], [J, 'Herren sørger for.']); else yield* say([J, '740 000 på telleren, og den starter på første bønn.'], [L, 'Følg den rosa linja til Allmennkirken. Og kjør pent. Kirkevergen er streng nå.']);
    yield* go({ x: -36, z: 3.5 }, 'Kjør til Allmennkirken', { r: 9, stop: true }); npc(LOOKS.bodil, bodilPos); yield* go(PLACES.church, 'Gå ut og snakk med biskop Bodil', { r: 3, foot: true });
    yield* say([B, 'Endelig! Velkommen til GTA: Gospel Treenigheten Allmennkirke.'], [L, 'Heter vi fortsatt det?'], [B, 'Styrevedtak. Hør: Magnus Mammon vil kjøpe kirken og bygge luksusspa med betalingsmur.'], [J, 'Betalingsmur? I himmelen?'], [B, 'Premium-himmel. Vi trenger byen på vår side. Rop «Halleluja» til folk, så ser dere hva som skjer.']);
    objective(`Velsign 3 personer med Halleluja. ${G.touch ? 'Trykk på «Velsign»' : 'Venstre museknapp'}`); G.weapon = 0; let n = 0; const o = G.onBless; G.onBless = () => { n++; objective(`Velsign folk med Halleluja: ${Math.min(n, 3)}/3`); }; while (n < 3) yield; G.onBless = o;
    yield* say([B, 'Se der! Byen har håp. Alle dere velsigner, blir med i menigheten.'], [B, 'Gå inn i kirken når dere vil. Spill salmer på orgelet, og bruk kollekten på kirken.'], [B, 'Og husk: meier dere ned noen, får dere SYND. Da kommer kirkevergene.']);
  } },
  { name: 'Kirkekaffe', desc: 'Seks sultne sjeler venter i Edens hage og på Torget. Lever vafler før tiden går ut.', sub: 'Ingen vekkelse på tom mage', kr: 250, pts: 100, *play() {
    npc(LOOKS.bodil, bodilPos); yield* say([B, 'Kirkekaffen er avlyst. Mammon har kjøpt opp alt syltetøyet i byen.'], [L, 'Det er jo bare ondt.'], [B, 'Men vi har røre! Ta Vaffelkasteren. Seks sultne sjeler venter i Edens hage og på Torget.'], [J, 'Vi KASTER dem?'], [B, 'Med kjærlighet.']);
    G.save.waffles = Math.max(G.save.waffles, 25); G.weapon = 1; left = 110; let n = 0; const S = [[22, -22], [50, -50], [36, -26], [-22, 34], [-50, 42], [-28, 30]].map(([x, z]) => npc(randomLook(), { x, z }, 0, { want: true }));
    const ms = S.map((q) => { bubble(q, 'Er det vafler?'); return mark(q, { r: 0, color: '#ffc04d', quiet: true }); }); G.onWaffle = (q) => { const i = S.indexOf(q); if (i < 0 || !q.want) return; q.want = false; unmark(ms[i]); n++; popup('Med brunost!', '#ffc04d'); sfx('coin'); left += 6; };
    while (n < 6) { if (G.save.waffles < 1) { G.save.waffles = 8; popup('Lydia steker en ny runde: +8', '#ffc04d'); } G.target = ms.filter((m, i) => S[i].want).sort((a, b) => dist(a, G.focus) - dist(b, G.focus))[0]; objective(`Kast vafler til de sultne: ${n}/6. ${G.touch ? 'Trykk på «Velsign»' : 'Venstre museknapp'}`); yield; } G.target = null;
    left = null; timer(null); yield* say([L, 'Seks av seks. Rett i hånda.'], [J, 'Én av dem gikk i panna.'], [L, 'Håndspåleggelse, da.']);
  } },
  { name: 'Koret må fram', desc: 'Hent fire korsangere rundt i byen med Menighetsbussen, og få dem til kirken i tide.', sub: 'Fire stemmer, én buss', kr: 400, pts: 150, *play() {
    npc(LOOKS.bodil, bodilPos); yield* say([B, 'Koret synger om fire minutter. Alle står på feil sted, som alltid.'], [L, 'Tenorene også?'], [B, 'Spesielt tenorene. Ta Menighetsbussen. Kjør pent, sopranen blir bilsyk.']);
    const b = car('buss', -66, 3.4, Math.PI / 2); objective('Sett deg i Menighetsbussen'); let m = mark(b, { r: 0 }); while (G.car !== b) { m.x = b.x; m.z = b.z; yield; } unmark(m); left = 230;
    const S = [['Sopran-Solveig', 172, 113], ['Alt-Astrid', 113, -185], ['Tenor-Terje', -185, -113], ['Bass-Birger', -113, 185]], K = S.map(([name, x, z]) => Object.assign(npc({ ...LOOKS.kor, hair: pick([0x3a2618, 0xe8cf8a, 0xb8622e]) }, { x, z }), { name })), ms = K.map((q) => mark(q, { r: 9, quiet: true })); let n = 0;
    while (n < 4) { const op = ms.filter((_, i) => !K[i].hidden); G.target = op.sort((a, c) => dist(a, G.focus) - dist(c, G.focus))[0]; objective(G.car === b ? `Hent koret: ${n}/4` : 'Sett deg i Menighetsbussen igjen'); if (G.car !== b) G.target = b; K.forEach((q, i) => { if (!q.hidden && G.car === b && dist(q, b) < 10) { if (Math.abs(b.f) > 2) prompt('Stopp bussen'); else { q.hidden = true; unmark(ms[i]); n++; left += 8; sfx('door'); sfx('coin'); popup(`${q.name} er om bord`, '#9dffb0'); } } }); yield; }
    G.target = null; sfx('hallelujah'); yield* go({ x: -36, z: 3.5 }, 'Kjør koret til Allmennkirken', { r: 10, stop: true }); left = null; timer(null); K.forEach((q, i) => { q.hidden = false; q.x = -44 + i * 5; q.z = -11; q.y = groundH(q.x, q.z); q.dance = 9; }); sfx('win'); yield* say([B, 'Hør! Firstemt! Nesten på samme tone!'], [J, 'Birger er fortsatt i C-dur.'], [B, 'Birger er alltid i C-dur.']);
  } },
  { name: 'Vekkelse', desc: 'Velsign femten nye personer på to minutter og vis bystyret at folk bryr seg.', sub: 'Hele byen skal høre det', kr: 500, pts: 200, *play() {
    npc(LOOKS.bodil, bodilPos); yield* say([B, 'Bystyret stemmer over salget i kveld. Vi må vise at folk bryr seg.'], [B, 'Femten nye sjeler på to minutter. Bruk det dere har.'], [L, 'Også … den der?'], [B, 'Amen-bazookaen? Den er strengt tatt ikke godkjent av Kirkemøtet.'], [J, 'Så det er ikke et nei.']);
    G.save.booms += 2; G.save.waffles = Math.max(G.save.waffles, 15); left = 120; let n = 0; G.onBless = () => { n++; left += 1; }; while (n < 15) { objective(`Velsign 15 personer: ${n}/15. Prøv ${key('4', 'Amen-bazooka')} der det er folksomt`); yield; } left = null; timer(null); sfx('amen'); yield* say([L, 'Femten! Pluss en due.'], [J, 'Duen teller. Duen har alltid tellet.']);
  } },
  { name: 'Gullkalven', desc: 'Mammon har stjålet kollekten. Ta igjen gullbilen hans og få pengene tilbake.', sub: 'Ikke dans rundt den. Stopp den.', kr: 1000, pts: 300, *play() {
    npc(LOOKS.bodil, bodilPos); yield* say([B, 'Kollekten er stjålet! 48 000 kroner og en bukseknapp!'], [L, 'Mammon?'], [B, 'I gullbilen sin. Sist sett ved tårnet. Ta ham igjen, men la ham leve. Vi er tross alt … oss.']);
    if (!G.car) { car('testament', -52, 3.4, Math.PI / 2, { color: 0xf2f4f6 }); objective('Sett deg i Testament S, eller finn en rask bil'); const f = mark(G.cars.at(-1), { r: 0 }); while (!G.car) yield; unmark(f); }
    const k = car('kalv', 72 - 3.4, 60, 0, { driver: 'mammon', locked: true, ai: {} }); join(k); Object.assign(k.ai, { speed: 17, fast: true }); let hp = 100; const hitit = (d) => { hp -= d; if (d > 3) { popup(`Gullkalven: ${Math.max(0, Math.round(hp))} %`, '#ffd23f'); for (let i = 0; i < 1; i++) sfx('coin'); } }; G.onRam = (c, v) => { if (c === k) hitit(clamp(v * 1.8, 6, 30)); }; G.onHitCar = (c, d) => { if (c === k) hitit(d); };
    let far = 0, taunt = 5; k.hp = 1e5; while (hp > 0) { G.target = k; k.color = '#ffd23f'; objective(`Stopp Gullkalven! ${G.kind ? 'Dytt den forsiktig' : 'Ram den'}, kast vafler, spyl den. ${Math.max(0, Math.round(hp))} %`); k.ai.speed = dist(k, G.focus) > 90 ? 11 : 17 + (100 - hp) * 0.03; far = dist(k, G.focus) > 230 ? far + G.dt : 0; if (far > 14) throw new Fail('Mammon slapp unna'); taunt -= G.dt; if (taunt < 0 && dist(k, G.focus) < 45) { taunt = 9; dialog(M, pick(['Tid er penger, og dere kaster bort begge!', 'Lakken koster mer enn sjela di!', 'Jeg har advokater i alle sju himler!'])); G.dlgT = 5; } if (G.dlgT > 0 && (G.dlgT -= G.dt) <= 0) dialog(); yield; }
    dialog(); G.target = null; k.driver = null; k.ai = null; k.hp = 0; k.told = true; while (Math.abs(k.f) > 1) { k.vx *= 0.94; k.vz *= 0.94; yield; } const s = Math.sin(k.h), c = Math.cos(k.h), mm = npc(LOOKS.mammon, { x: k.x + c * 2, z: k.z - s * 2 }), bag = item('bag', k.x - c * 2.6, k.z + s * 2.6);
    yield* go(bag, 'Plukk opp kollekten', { r: 2.2, foot: true }); drop(bag); yield* say([M, 'Dere forstår ikke. Jeg er ENSOM på toppen av tårnet mitt!'], [L, 'Vi har plass i smågruppa på tirsdag.'], [M, '… Er det kaker?'], [J, 'Det er alltid kaker.'], [M, 'Hm. Men vergene er allerede betalt. Lykke til.']);
    setSin(2, 'Kirkevergene er bestukket!'); yield* go(PLACES.church, 'Rist av deg vergene og lever kollekten til Bodil', { r: 3.5, foot: true }); setSin(0); yield* say([B, '48 000. Og bukseknappen! Den er min.']);
  } },
  { name: 'Treenigheten', desc: 'Finn korset, ankeret og hjertet mens vergene jager dere, og redd kirken.', sub: 'Tro, håp og kjærlighet', kr: 3160, pts: 500, *play() {
    npc(LOOKS.bodil, bodilPos); yield* say([B, 'Det finnes ett dokument som stopper salget: gavebrevet fra 1316.'], [B, 'Det ligger låst bak tre symboler: Troens kors, Håpets anker og Kjærlighetens hjerte.'], [L, 'Tre deler, ett dokument.'], [B, 'Nettopp. Tre i ett. Det er liksom hele greia vår.'], [J, 'Og vergene?'], [B, 'Mammons advokater har sagt opp smågruppa. De kommer til å jage dere hele veien.']);
    G.save.booms = Math.max(G.save.booms, 3); let n = 0;
    for (const [t, p, txt, l] of [['cross', PLACES.stave, 'Troens kors: ved Stavkirken i nord, over Den smale vei', [J, 'Den smale vei. Kommunen har virkelig tatt navnet bokstavelig.']], ['anchor', PLACES.ark, 'Håpets anker: ytterst på Arkebrygga i sør', [L, 'Håpet sitter ytterst. Som regel.']], ['heart', { x: 36, z: -27.5 }, 'Kjærlighetens hjerte: i Edens hage', [J, 'Det lå midt i byen hele tiden.']]]) { const q = item(t, p.x, p.z); yield* go(q, `${txt} (${n}/3)`, { r: 2.6, foot: true, color: '#ffd23f' }); drop(q); n++; sfx('win'); G.save.points += 50; setSin(Math.min(4, n + 1), 'Kirkevergene er på vei!'); yield* say(l); }
    yield* go(PLACES.church, 'Bring Treenigheten til Allmennkirken!', { r: 3.5, foot: true }); setSin(0); G.finale = { t: 0 }; sfx('amen'); sfx('bell');
    const mm = npc(LOOKS.mammon, { x: -30, z: -12 }); npc(LOOKS.verge, { x: -42, z: -11 }); npc(LOOKS.kor, { x: -39, z: -13 }); npc(LOOKS.kor, { x: -29, z: -15 }); G.hour = 23.2;
    yield* say([B, 'Tro. Håp. Kjærlighet. Gavebrevet sier …'], [B, '«Kirken tilhører ALLE. Hilsen Hallvard. PS: Ikke selg den.»'], [M, 'Jeg … jeg har kaker med.'], [L, 'Velkommen, Magnus.'], [B, 'Da synger vi. Alle sammen. Også Birger.']); G.save.unlocked = true;
    sfx('hallelujah'); yield* wait(1); big('AMEN', 'Takk for at du spilte GTA: Gospel Treenigheten Allmennkirke', 'pass'); yield* wait(6); bigOff(); toast('Lam-borghini Agnus er låst opp', 'Den står utenfor Kollektivet. Byen er fortsatt din.', 6000);
  } },
];

function* taxi() {
  const spots = [[0, 100], [72, -180], [-216, 30], [144, 170], [-60, -216], [216, -60], [100, 216], [-180, 72], [30, -72], [-144, -30]], far = (p, a, b) => { const d = Math.hypot(p.x - G.focus.x, p.z - G.focus.z); return d > a && d < b; }, road = ([x, z]) => ({ x, z });
  toast('Pilegrimstaxi', 'Kjør folk dit de er kalt. Trykk T igjen for å avslutte.'); let n = 0;
  while (true) {
    const c = G.car, a = pick(spots.map(road).filter((p) => far(p, 40, 210))) || { x: 0, z: 100 }, on = Math.abs(a.x % 72) < 0.1, g = npc(randomLook(), { x: a.x + (on ? 8 : 0), z: a.z + (on ? 0 : 8) }); const chk = () => { if (G.car !== c) throw new Fail('Du forlot taxien'); };
    objective('Hent pilegrimen'); let m = mark(a, { r: 11, color: '#ffc04d' }); while (dist(c, m) > 11 || Math.abs(c.f) > 2) { chk(); if (dist(c, m) < 11) prompt('Stopp'); yield; } unmark(m); g.hidden = true; sfx('door');
    const D = pick(['church', 'gas', 'bonnpris', 'remi', 'kana', 'nadesen', 'aldershjem', 'bedehus', 'beach'].map((k) => PLACES[k]).filter((p) => far(p, 90, 600))), d = dist(c, D); left = 14 + d / 8.5; toast(`Til ${D.name}`, pick(['«Kjør som om noen ser deg. Noen gjør det.»', '«Jeg har dårlig tid og god samvittighet.»', '«Tar du Vipps eller velsignelser?»', '«Hvis du bruker kjøkenhage-snarveien, sier jeg det til presten.»'])); objective(`Kjør til ${D.name}`); m = mark(D, { r: 13, color: '#ffc04d' }); while (dist(c, m) > 13 || Math.abs(c.f) > 2) { chk(); if (dist(c, m) < 13) prompt('Stopp'); yield; }
    unmark(m); n++; const kr = Math.round(40 + d * 0.35 + left * 3); left = null; timer(null); G.save.kr += kr; addPoints(15); sfx('coin'); toast(`+${kr} kr`, `Pilegrim nr. ${n}. Neste venter.`, 2500); g.hidden = false; g.x = c.x + Math.cos(c.h) * 2; g.z = c.z - Math.sin(c.h) * 2; g.y = groundH(g.x, g.z); g.kind = 'ped'; Object.assign(g, { bi: clamp(Math.floor(g.x / 72 + 4), 0, 7), bj: clamp(Math.floor(g.z / 72 + 4), 0, 7), ci: 0, off: 26, dir: 1, pace: 1.4, base: 'walk' }); cleanup.length = 0; writeSave(); yield* wait(1);
  }
}

// ---------- Kjøring av oppdrag ----------
export function startMission(i) { const m = MISSIONS[i]; begin(m.play(), i); G.played = true; toast(m.name, m.sub, 4000); sfx('bell'); }
// Oppdragskortet: ingenting starter før spilleren har godtatt.
const $ = (id) => document.getElementById(id); let chosen = 0;
function openOffer(i = Math.min(G.save.mission, MISSIONS.length - 1)) {
  chosen = i; G.onAccept = null; const m = MISSIONS[i]; G.mode = 'shop'; document.exitPointerLock?.(); $('offer').classList.add('on'); const old = i < G.save.mission, f = old ? 0.5 : 1; $('oname').textContent = m.name; $('osub').textContent = m.sub; $('odesc').textContent = m.desc; $('oreward').textContent = `Belønning: ${m.kr * f} kr og ${m.pts * f} nåde${old ? ' (halv for omspill)' : ''}`;
  $('olist').textContent = ''; MISSIONS.forEach((q, k) => { if (k > G.save.mission || G.save.mission === 0) return; const b = document.createElement('button'); b.textContent = `${k < G.save.mission ? '✓ ' : ''}${q.name}`; b.className = k === i ? 'sel' : ''; b.onclick = () => openOffer(k); $('olist').append(b); });
}
export function initOffer() { $('oyes').onclick = () => { const f = G.onAccept; G.onAccept = null; G.resume(); idle = null; f ? f() : startMission(chosen); }; $('ono').onclick = () => { G.resume(); popup('Kanskje senere', '#cdbfe0'); }; }
// side: en aktivitet utenom oppdragene, med { name, stop, done, fail }. Den bruker i = -2.
export function begin(gen, i, side) { end(); run = { gen, i, side }; G.mission = i; }
function end() { G.played = true; run?.side?.stop(); cleanup.forEach((f) => f()); cleanup = []; items.slice().forEach(drop); left = null; timer(null); objective(''); dialog(); G.talking = false; G.dlgT = 0; G.markers = []; G.target = null; G.onBless = G.onWaffle = G.onRam = G.onHitCar = null; run = null; G.mission = null; G.finale = null; }
G.onOver = (cls) => { if (run && cls !== 'dopt') failWhy = cls === 'busted' ? 'Du ble tatt til skriftemål' : 'Du trengte en hvil'; };
const next = () => (G.save.mission < MISSIONS.length ? MISSIONS[G.save.mission] : null);
export const missionInfo = () => ({ active: run ? run.side || MISSIONS[run.i] || null : null, side: !!run?.side, next: next() });
export function abortMission() { if (run) failWhy = 'Avbrutt'; }

let idle = null, shopNear = null;
export function updateMissions(dt) {
  let offer = false; prompt(''); updateItems(dt);
  if (run) {
    try { if (failWhy) { const w = failWhy; failWhy = null; throw new Fail(w); } if (!G.over) { if (!G.talking) tick(); if (run.i === -1 && tap('taxi')) throw new Fail(''); if (run.gen.next().done) { if (run.side) { const s = run.side; end(); s.done(); return; } const i = run.i, m = MISSIONS[i]; end(); const replay = i < G.save.mission; if (!replay) G.save.mission = i + 1; const f = replay ? 0.5 : 1; G.save.kr += m.kr * f; G.save.points += m.pts * f; sfx('win'); if (i !== 5) { big('OPPDRAG FULLFØRT', `${m.name}: +${m.kr * f} kr, +${m.pts * f} nåde`, 'pass'); G.bigT = 3.4; } writeSave(); unlocks(); } } } catch (e) { if (!(e instanceof Fail)) throw e; const t = run.i === -1, s = run.side; end(); if (s) s.fail(e.message); else if (t) toast('Pilegrimstaxi avsluttet', e.message || 'Takk for turen', 2500); else { sfx('fail'); if (!G.over) { big('OPPDRAG MISLYKKET', e.message, 'failed'); G.bigT = 2.6; } else toast('Oppdrag mislykket', e.message); } }
  } else {
    failWhy = null; const n = next(), at = n?.at || PLACES.church;
    if (!idle) { idle = mark(at, { r: 2.8, color: '#ff5db1' }); if (!n) G.target = null; objective(''); }
    if (idle && (!G.markers.includes(idle) || idle.x !== at.x)) { unmark(idle); idle = null; } else if (dist(G.player, idle) < idle.r && !G.car && !G.over) offer = true;
    if (G.car && tap('taxi')) { idle = null; begin(taxi(), -1); return; }
  }
  if (offer) { prompt(`${key('E', '«Bruk»:')} ${next() ? `Hør om oppdraget «${next().name}»` : 'Spill oppdrag på nytt'}`); if (tap('use')) openOffer(); }
  if (G.bigT > 0 && (G.bigT -= dt) <= 0 && !G.over) bigOff();
  // Butikker og skriftestol
  shopNear = null; const f = G.focus; for (const k of SHOPS) if (dist(f, PLACES[k]) < 5) shopNear = k;
  if (shopNear && G.car && shopNear === 'gas') { if (G.car.hp < 100 && Math.abs(G.car.f) < 2) { prompt(`${key('E', '«Bruk»:')} Reparer bilen (60 kr)`); if (tap('use')) { if (G.save.kr >= 60) { G.save.kr -= 60; G.car.hp = 100; G.car.told = false; sfx('win'); popup('Som ny! Gjenfødt, faktisk.', '#9dffb0'); } else popup('Ikke nok kollekt', '#ff9f9f'); } } } else if (!G.car && G.save.church.bod && G.save.waffles < 20 && Math.hypot(f.x + 28.5, f.z + 13) < 3) { G.save.waffles = 20; sfx('coin'); popup('Vaffelboden: fylt til 20!', '#ffc04d'); } else if (!G.car && dist(f, PLACES.confess) < 2.6 && G.sin > 0) { prompt(`${key('E', '«Bruk»:')} Skrift dine synder`); if (tap('use')) { setSin(0); G.sin = 0; sfx('amen'); popup('Alt er tilgitt!', '#9dffb0'); } } else if (!G.car && G.nearCar && !G.talking && !hasPrompt() && !G.nearCar.locked) prompt((G.touch ? '«Bil»: ' : '[F] ') + (G.nearCar.driver === 'npc' ? 'Lån bilen' : 'Sett deg inn') + (G.touch ? '' : ` (${G.nearCar.T.name})`));
  if (G.finale) { G.finale.t += dt; for (const p of G.people) if (p !== G.player && !p.car && p.state !== 'fall') p.dance = Math.max(p.dance, 0.5); }
}
export function unlocks() { if (G.save.unlocked && !G.cars.some((c) => c.type === 'lam' && c.keep)) makeCar('lam', -112, 68, Math.PI / 2, { keep: { x: -112, z: 68 } }); }

// ---------- Synlige markører og gjenstander ----------
const gold = () => new THREE.MeshStandardMaterial({ color: 0xffc93a, metalness: 0.9, roughness: 0.25, emissive: 0xff9a00, emissiveIntensity: 0.45 });
const ext = (s, d = 0.16) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }); g.center(); return g; };
function shape(t) {
  const s = new THREE.Shape(); if (t === 'cross') { [[-0.1, -0.7], [0.1, -0.7], [0.1, 0.12], [0.42, 0.12], [0.42, 0.32], [0.1, 0.32], [0.1, 0.7], [-0.1, 0.7], [-0.1, 0.32], [-0.42, 0.32], [-0.42, 0.12], [-0.1, 0.12]].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); return [ext(s)]; }
  if (t === 'heart') { s.moveTo(0, -0.6); s.bezierCurveTo(-0.9, 0.05, -0.55, 0.75, 0, 0.32); s.bezierCurveTo(0.55, 0.75, 0.9, 0.05, 0, -0.6); return [ext(s, 0.25)]; }
  if (t === 'anchor') return [new THREE.BoxGeometry(0.14, 1.1, 0.14), new THREE.BoxGeometry(0.6, 0.12, 0.14).translate(0, 0.32, 0), new THREE.TorusGeometry(0.15, 0.05, 8, 18).translate(0, 0.68, 0), new THREE.TorusGeometry(0.46, 0.07, 8, 20, Math.PI).rotateZ(Math.PI).translate(0, -0.1, 0)];
  if (t === 'book') return [new THREE.BoxGeometry(0.5, 0.65, 0.16)]; return [new THREE.SphereGeometry(0.34, 14, 10).scale(1, 1.1, 1), new THREE.CylinderGeometry(0.18, 0.09, 0.2, 10).translate(0, 0.42, 0)];
}
function item(t, x, z) { const g = new THREE.Group(), m = gold(); shape(t).forEach((q) => g.add(new THREE.Mesh(q, m))); g.position.set(x, groundH(x, z) + 1.3, z); G.scene.add(g); const o = { x, z, g, t }; items.push(o); return o; }
function drop(o) { G.scene.remove(o.g); items = items.filter((q) => q !== o); }
function updateItems(dt) {
  for (const o of items) { o.g.rotation.y += dt * 2; o.g.position.y = groundH(o.x, o.z) + 1.3 + Math.sin(G.t * 2.5) * 0.12; }
  while (beams.length < G.markers.length) { const g = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: 'varying float y; void main(){ y=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c*1.6, pow(1.-y,1.7)*a); }' })); m.frustumCulled = false; G.scene.add(m); beams.push(m); }
  beams.forEach((b, i) => { const m = G.markers[i]; b.visible = !!m; if (!m) return; const d = dist(m, G.focus), r = clamp(m.r || 1.2, 1.2, 4); b.position.set(m.x, Math.max(groundH(m.x, m.z), WATER), m.z); b.scale.set(d > 60 ? 1.4 : r, d > 60 ? 70 : 3.2, d > 60 ? 1.4 : r); b.material.uniforms.c.value.set(m.color); b.material.uniforms.a.value = 0.5 + Math.sin(G.t * 3) * 0.12; });
  if (!bookMesh) { bookMesh = books.map((b) => { const m = new THREE.Mesh(shape('book')[0], gold()); m.position.set(b.x, groundH(b.x, b.z) + 1.1, b.z); G.scene.add(m); return m; }); }
  books.forEach((b, i) => { const m = bookMesh[i]; m.visible = !G.save.books.includes(i); if (!m.visible) return; m.rotation.y += dt * 1.8; if (dist(b, G.focus) < 2.6 && !G.over) { G.save.books.push(i); G.save.kr += 50; addPoints(20, true); sfx('coin'); toast(`Gullsalmebok ${G.save.books.length}/${books.length}`, G.save.books.length === books.length ? 'Alle funnet! Uendelig med amen i bazookaen.' : '+50 kr, +20 nåde'); if (G.save.books.length === books.length) G.save.booms += 99; writeSave(); } });
}
