import * as THREE from 'three';
import { G, dist, clamp, rand, pick, writeSave, forceWeather } from './util.js';
import { I, tap } from './input.js';
import { PLACES, SHOPS, books, doors, groundH, roadPos, WATER } from './world.js';
import { makePerson, removePerson, LOOKS, addPoints, setSin, randomLook } from './people.js';
import { makeCar, removeCar, join } from './cars.js';
import { enterCar, leaveCar } from './player.js';
import { gave } from './garage.js';
import { rooms } from './interior.js';
import { popup, toast, big, bigOff, dialog, objective, timer, prompt, hasPrompt, bubble, RANKS, PIN, vaapen } from './hud.js';
import { sfx } from './audio.js';
import { speak, speakBible, nextBible, warmUp } from './voice.js';
import { PRAT, HVEM } from './prat.js';
import { cut, MONSEN } from './cutscene.js';
import { SCENES } from './scenes.js';
import { DAYS } from './story.js';
import { Form, salmebok } from './utstyr.js';

class Fail extends Error {}
let run = null, cleanup = [], failWhy = null, beams = [], left = null, items = [], bookMesh;
const J = 'Jonas', L = 'Lydia', B = 'Biskop Bodil', M = 'Mammon';

// ---------- Byggeklosser for oppdrag. Hver yield er ett bilde. ----------
function* say(...lines) {
  pratSlutt(); G.talking = true;
  // Bibelhistoriene er lest inn: da går samtalen videre av seg selv når replikken er sagt. «Neste» hopper fram som før.
  for (const [i, [who, text]] of lines.entries()) {
    dialog(who, text, true); const V = speakBible(who, text) || speak(KORT[who], text); if (lines[i + 1]) nextBible(...lines[i + 1]); let t = 0, blip = 0, gap = 0; yield;
    while (!(t > 0.35 && tap('next')) && gap < 0.55) { const on = V && !V.failed; t += G.dt; blip -= G.dt; if (on && (V.ended || t > V.dur + 3)) { gap += G.dt; G.speaker = null; } if (!on && blip < 0 && t < text.length * 0.03) { sfx('talk'); blip = 0.09; } G.safe = Math.max(G.safe, 0.5); yield; }
    V?.stop();
  }
  dialog(); G.talking = false;
}
const KORT = Object.fromEntries(Object.entries(HVEM).map(([k, n]) => [n, k]));
// Småprat mens spilleren kjører eller holder på med noe: replikkene går av seg selv og stopper ingenting. ring: telefonen ringer til den gir seg.
// Er alt sagt én gang, sies det ikke om igjen fra et sjekkpunkt.
let snakk = null;
export function prat(id, o = {}) { pratSlutt(); const husk = run.mem; if (husk[id]) return; warmUp(PRAT[id]); snakk = { id, husk, L: PRAT[id], i: -1, t: -(o.vent || 0), slutt: 0, ring: o.ring || 0, neste: 0 }; }
export const pratSlutt = () => { if (!snakk) return; snakk.V?.stop(); snakk = null; G.prat = false; G.speaker = null; dialog(); };
export function* pratFerdig() { while (snakk && !tap('next') && !tap('use')) yield; pratSlutt(); }
function updatePrat(dt) {
  const s = snakk; if (!s) return; const V = s.V && !s.V.failed ? s.V : null, tale = V ? V.dur : s.slutt * 0.7; s.t += dt; G.prat = true; if (s.ring > s.i && s.t > -1.5 && (s.neste -= dt) <= 0) { s.neste = 2.6; sfx('ring', null, s.i < 0 ? 1 : 0.6); }
  if (s.i >= 0) { G.speaker = (V ? !V.ended : s.t < tale) ? HVEM[s.L[s.i][0]] : null; if (V?.ended) s.gap += dt; if (V ? s.gap < 0.35 && s.t < V.dur + 3 : s.t < s.slutt) { if (!V && (s.blip -= dt) < 0 && s.t < tale) { sfx('talk'); s.blip = 0.09; } return; } } else if (s.t < 0) return;
  if (++s.i >= s.L.length) { s.husk[s.id] = true; pratSlutt(); return; } const [k, text] = s.L[s.i]; s.V?.stop(); s.V = speak(k, text); s.t = s.gap = s.blip = 0; s.slutt = clamp(1.4 + text.length * 0.062, 2, 8.5); dialog(HVEM[k], text);
}
function mark(p, o = {}) { const m = { x: p.x, z: p.z, r: 3.5, color: '#ff5db1', ...o }; G.markers.push(m); if (!o.quiet) G.target = m; return m; }
const unmark = (m) => { G.markers = G.markers.filter((q) => q !== m); if (G.target === m) G.target = null; };
function* go(p, text, o = {}) { objective(text); const m = mark(p, o); while (dist(G.focus, m) > m.r || (o.stop && G.car && Math.abs(G.car.f) > 2) || (o.foot && G.car)) { if (o.stop && G.car && dist(G.focus, m) < m.r) prompt('Stopp bilen'); else if (o.foot && G.car && dist(G.focus, m) < m.r) prompt(key('F', 'Gå ut av bilen')); yield; } unmark(m); objective(''); sfx('coin'); }
function* wait(s) { while ((s -= G.dt) > 0) yield; }
const npc = (look, p, h = 0, o = {}) => { const q = makePerson('mission', p.x, p.z, look); q.state = q.base = 'idle'; q.h = h; q.face = true; Object.assign(q, o); cleanup.push(() => removePerson(q)); return q; };
const car = (t, x, z, h, o = {}) => { for (const c of [...G.cars]) if (!c.keep && c.driver !== 'player' && Math.hypot(c.x - x, c.z - z) < 8) removeCar(c); const c = makeCar(t, x, z, h, { keep: { x, z }, ...o }); cleanup.push(() => { c.keep = null; c.left = 90; if (c.driver === 'mammon') c.driver = c.ai = null; }); return c; };
const key = (k, t) => (G.touch ? t : `[${k}] ${t}`);
// Ankeret henger inne i Arken: først døra, så gjenstanden
function* inArk(t, text) {
  const d = doors.find((q) => q.key === 'ark'), r = rooms.ark, q = item(t, r.x, -r.D / 2 + 3.4); let m = null, on = null;
  while (true) { const here = G.inside?.key === 'ark'; if (here !== on) { if (m) unmark(m); on = here; m = mark(here ? q : d, { r: 2, color: '#ffd23f' }); } objective(here ? 'Ta Håpets anker' : text); if (here && dist(G.player, q) < 2) break; yield; }
  unmark(m); objective(''); drop(q); sfx('coin');
}
const tick = () => { if (left !== null) { left -= G.dt; timer(Math.max(0, left)); if (left <= 0) throw new Fail('Tiden løp ut'); } };
const bodilPos = { x: -34, z: -13.6 };

// Klokka hopper når historien trenger det. Kirkeklokka skal ikke telle opp kollekten av den grunn.
export const setHour = (h) => { G.hour = h; G.lastHour = Math.floor(h); };
export { Fail, say, mark, unmark, go, wait, npc, car, item, drop, key };
export const onEnd = (f) => cleanup.push(f); // kjøres når oppdraget er over, uansett hvordan
// Sjekkpunkter. Et oppdrag er delt i etapper: if (at(2)) { … } spiller etappe 2, eller hopper over den når man prøver
// igjen fra et senere punkt. Stedet, bilen, klokka og utstyret huskes i det etappen begynner.
let cp = null, failed = null;
export const at = (k) => { if (k < run.from) return false; if (k > run.from || !cp) { cp = { i: run.i, k, mem: run.mem, snap: snapshot() }; if (k > 1) popup('Sjekkpunkt', '#9dffb0'); } return true; };
export const checkpoint = () => cp;
export const again = (k) => run.from > 0 && run.from === k; // begynte dette forsøket akkurat her?
export const mem = () => run.mem; // ting som skal være like når man prøver igjen
function snapshot() {
  const p = G.player, c = G.car || (G.ride && !G.ride.gone && !G.ride.driver && dist(G.ride, G.inside?.out || p) < 90 ? G.ride : null), o = G.inside?.out || G.car || p;
  return { x: o.x, z: o.z, h: p.h, yaw: G.inside ? 0 : G.cam.yaw, active: G.active, hour: G.hour, clock: G.clock, date: G.date, weapon: G.weapon, waffles: G.save.waffles, booms: G.save.booms, car: c && { c, type: c.type, color: c.color, mod: c.mod, x: c.x, z: c.z, h: c.h, on: !!G.car } };
}
function restore(s) {
  if (G.car) leaveCar(true); G.leaveRoom?.(true); G.sin = 0; G.caught = 0; G.vT = 6; for (const c of [...G.cars]) if (c.driver === 'verge' || (c.type === 'kalv' && !c.mine)) removeCar(c); for (const q of [...G.people]) if (q.kind === 'verge') removePerson(q);
  G.active = s.active; G.duo.forEach((p, i) => { const o = i === s.active ? 0 : 1.3; Object.assign(p, { x: s.x + Math.cos(s.h) * o, z: s.z - Math.sin(s.h) * o, vx: 0, vy: 0, vz: 0, h: s.h, tilt: 0, state: 'idle', pose: null, car: null, dance: 0 }); p.y = groundH(p.x, p.z); });
  Object.assign(G, { hour: s.hour, lastHour: Math.floor(s.hour), clock: s.clock, date: s.date, weapon: s.weapon, hp: 100, safe: 4, warm: 1.5 }); G.save.waffles = Math.max(G.save.waffles, s.waffles); G.save.booms = Math.max(G.save.booms, s.booms); G.cam.yaw = s.yaw; G.cam.pitch = 0.12;
  if (s.car) { let c = s.car.c; if (c.gone) { const m = c.mine; c = (m && G.cars.find((q) => q.mine === m)) || makeCar(s.car.type, s.car.x, s.car.z, s.car.h, { color: s.car.color, mod: s.car.mod }); if (m) c.mine = m; } for (const o of [...G.cars]) if (o !== c && !o.keep && !o.mine && !o.rail && o.driver !== 'player' && dist(o, s.car) < 6) removeCar(o); Object.assign(c, { x: s.car.x, z: s.car.z, y: groundH(s.car.x, s.car.z), h: s.car.h, vx: 0, vy: 0, vz: 0, yaw: 0, hp: 100, told: false, left: 90 }); if (s.car.on) enterCar(c); G.ride = c; }
}
function retry() { const c = cp; begin(MISSIONS[c.i].play(), c.i); cp = c; run.from = c.k; run.mem = c.mem; restore(c.snap); forceWeather('mission', 'snow'); toast(MISSIONS[c.i].name, c.k > 1 ? 'Fra siste sjekkpunkt' : 'Nytt forsøk', 2600); sfx('bell'); }
function openRetry() {
  const f = failed; failed = null; const m = MISSIONS[f.i], back = cp && cp.k > 0; bigOff(); G.bigT = 0; G.mode = 'shop'; document.exitPointerLock?.(); $('offer').classList.add('on'); $('odate').textContent = 'Oppdrag mislykket'; $('oname').textContent = m.name; $('osub').textContent = f.why; $('owhy').textContent = $('oreward').textContent = ''; $('olist').textContent = '';
  $('odesc').textContent = cp?.k > 1 ? 'Alt du har gjort fram til sjekkpunktet, teller fortsatt.' : 'Den som faller, får reise seg igjen. Det er liksom hele greia.'; $('oyes').textContent = back && cp.k > 1 ? 'Prøv igjen fra sjekkpunktet' : 'Prøv igjen'; $('ono').textContent = 'Avslutt oppdraget'; G.onAccept = retry;
}
export const setTime = (s) => { left = s; if (s === null) timer(null); }; // nedtelling. null slår den av

// ---------- Oppdragene ----------
export const MISSIONS = [
  { name: 'Kallet', desc: 'Kjør Valfarten til Allmennkirken, og hør hva biskop Bodil vil.', sub: 'Sju ubesvarte anrop', kr: 500, pts: 50, at: PLACES.home, *play() {
    if (at(0)) { const own = G.cars.find((c) => c.ours && c.hp > 40 && dist(c, { x: -126, z: 68 }) < 60), v = own || car('valfart', -126, 68, Math.PI / 2, { color: 0x7a2f2a }); if (own) cleanup.push(() => { own.keep = null; own.left = 90; own.ours = false; });
    yield* say([L, 'Bodil har ringt sju ganger.'], [J, 'Sju? Det er jo et hellig tall.'], [L, 'Det er et irritert tall. Sett deg inn.']);
    objective(`Sett deg i Valfart 240${G.touch ? '' : '. Trykk F'}`); const m = mark(v, { r: 0 }); while (!G.car) { m.x = G.car ? 0 : v.x; m.z = v.z; yield; } unmark(m);
    if (G.car !== v) yield* say([L, 'Det der er ikke bilen vår.'], [J, 'Herren sørger for.']); else yield* say([J, '740 000 på telleren. Hvor har du vært?'], [L, 'Her.'], [L, 'Følg den rosa linja. Og kjør pent, kirkevergene er strenge nå.']);
    yield* go({ x: -36, z: 3.5 }, 'Kjør til Allmennkirken', { r: 9, stop: true }); npc(LOOKS.bodil, bodilPos); yield* go(PLACES.church, 'Gå ut og snakk med biskop Bodil', { r: 3, foot: true });
    yield* cut(SCENES.kallet); } else npc(LOOKS.bodil, bodilPos);
    at(1);
    objective(`Velsign 3 personer med Halleluja. ${G.touch ? 'Trykk på «Velsign»' : 'Venstre museknapp'}`); G.weapon = 0; let n = 0; const o = G.onBless; G.onBless = () => { n++; objective(`Velsign folk med Halleluja: ${Math.min(n, 3)}/3`); }; while (n < 3) yield; G.onBless = o;
    yield* say([B, 'Se der. Byen er ikke død, den er bare norsk.'], [L, 'Du har fortsatt stemmen.'], [J, 'Den har ikke vært i bruk.'], [B, 'Kirken er åpen, barna mine. Orgelet også. Og kollekten går til taket.'], [B, 'Men meier dere ned noen, er det SYND. Da kommer kirkevergene.']);
  } },
  { name: 'Kirkekaffe', desc: 'Kast vafler til seks sultne i Edens hage og på Torget før tiden går ut.', sub: 'Ingen vekkelse på tom mage', kr: 1000, pts: 100, *play() {
    npc(LOOKS.bodil, bodilPos); if (at(0)) yield* cut(SCENES.kaffe); at(1);
    G.save.waffles = Math.max(G.save.waffles, 25); G.weapon = 1; left = 110; let n = 0; const S = [[22, -22], [50, -50], [36, -26], [-22, 34], [-50, 42], [-28, 30]].map(([x, z]) => npc(randomLook(), { x, z }, 0, { want: true }));
    const ms = S.map((q) => { bubble(q, 'Er det vafler?'); return mark(q, { r: 0, color: '#ffc04d', quiet: true }); }); G.onWaffle = (q) => { const i = S.indexOf(q); if (i < 0 || !q.want) return; q.want = false; unmark(ms[i]); n++; popup('Med brunost!', '#ffc04d'); sfx('coin'); left += 6; };
    while (n < 6) { if (G.save.waffles < 1) { G.save.waffles = 8; popup('Lydia steker en ny runde: +8', '#ffc04d'); } G.target = ms.filter((m, i) => S[i].want).sort((a, b) => dist(a, G.focus) - dist(b, G.focus))[0]; objective(`Kast vafler til de sultne: ${n}/6. ${G.touch ? 'Trykk på «Velsign»' : 'Venstre museknapp'}`); yield; } G.target = null;
    left = null; timer(null); yield* cut(SCENES.kaffeslutt);
  } },
  { name: 'Koret må fram', desc: 'Hent fire korsangere med Menighetsbussen, og få dem til kirken i tide.', sub: 'Fire stemmer, én buss', kr: 1200, pts: 150, *play() {
    npc(LOOKS.bodil, bodilPos); if (at(0)) yield* cut(SCENES.koret); const late = !at(1);
    const b = late ? G.car : car('buss', -66, 3.4, Math.PI / 2); objective('Sett deg i Menighetsbussen'); let m = mark(b, { r: 0 }); while (G.car !== b) { m.x = b.x; m.z = b.z; yield; } unmark(m); left = 230;
    const S = [['Sopran-Solveig', 172, 113], ['Alt-Astrid', 113, -185], ['Tenor-Terje', -185, -113], ['Bass-Birger', -113, 185]], K = S.map(([name, x, z]) => Object.assign(npc({ ...LOOKS.kor, hair: pick([0x3a2618, 0xe8cf8a, 0xb8622e]) }, { x, z }), { name })), ms = K.map((q) => mark(q, { r: 9, quiet: true })); let n = 0; if (late) { n = 4; K.forEach((q) => (q.hidden = true)); ms.forEach(unmark); }
    while (n < 4) { const op = ms.filter((_, i) => !K[i].hidden); G.target = op.sort((a, c) => dist(a, G.focus) - dist(c, G.focus))[0]; objective(G.car === b ? `Hent koret: ${n}/4` : 'Sett deg i Menighetsbussen igjen'); if (G.car !== b) G.target = b; K.forEach((q, i) => { if (!q.hidden && G.car === b && dist(q, b) < 10) { if (Math.abs(b.f) > 2) prompt('Stopp bussen'); else { q.hidden = true; unmark(ms[i]); n++; left += 8; sfx('door'); sfx('coin'); popup(`${q.name} er om bord`, '#9dffb0'); } } }); yield; }
    G.target = null; if (!late) mem().left = Math.max(left, 75); at(2); left = late ? mem().left : left; sfx('hallelujah'); prat('telefon', { vent: 3, ring: 3 }); yield* go({ x: -36, z: 3.5 }, 'Kjør koret til Allmennkirken', { r: 10, stop: true }); left = null; timer(null); yield* pratFerdig(); K.forEach((q, i) => { q.hidden = false; q.x = -44 + i * 5; q.z = -11; q.y = groundH(q.x, q.z); q.dance = 9; }); sfx('win'); yield* cut(SCENES.korslutt);
  } },
  { name: 'Vekkelse', desc: 'Velsign femten nye personer på to minutter, før bystyret stemmer.', sub: 'Hele byen skal høre det', kr: 1500, pts: 200, *play() {
    npc(LOOKS.bodil, bodilPos); if (at(0)) yield* cut(SCENES.vekkelse); at(1);
    G.save.booms += 2; G.save.waffles = Math.max(G.save.waffles, 15); left = 120; let n = 0; G.onBless = () => { n++; left += 1; }; while (n < 15) { objective(`Velsign 15 personer: ${n}/15. Prøv ${key('4', vaapen(3).name)} der det er folksomt`); yield; } left = null; timer(null); sfx('amen'); setHour(22.4); yield* cut(SCENES.tiljul);
  } },
  { name: 'Gullkalven', desc: 'Ta igjen gullbilen, og få kollekten tilbake.', sub: 'Ikke dans rundt den. Stopp den.', kr: 3000, pts: 300, *play() {
    npc(LOOKS.bodil, bodilPos); if (at(0)) yield* cut(SCENES.kollekten);
    if (at(1)) { if (!G.car) { car('testament', -52, 3.4, Math.PI / 2, { color: 0xf2f4f6 }); objective('Sett deg i Testament S, eller finn en rask bil'); const f = mark(G.cars.at(-1), { r: 0 }); while (!G.car) yield; unmark(f); }
    const k = car('kalv', 72 - 3.4, 60, 0, { driver: 'mammon', locked: true, ai: {} }); join(k); Object.assign(k.ai, { speed: 17, fast: true }); let hp = 100; const hitit = (d) => { hp -= d; if (d > 3) { popup(`Gullkalven: ${Math.max(0, Math.round(hp))} %`, '#ffd23f'); for (let i = 0; i < 1; i++) sfx('coin'); } }; G.onRam = (c, v) => { if (c === k) hitit(clamp(v * 1.8, 6, 30)); }; G.onHitCar = (c, d) => { if (c === k) hitit(d); };
    let far = 0, taunt = 5; k.hp = 1e5; while (hp > 0) { G.target = k; k.color = '#ffd23f'; objective(`Stopp Gullkalven! ${G.kind ? 'Dytt den forsiktig' : 'Ram den'}, kast vafler, spyl den. ${Math.max(0, Math.round(hp))} %`); k.ai.speed = dist(k, G.focus) > 90 ? 11 : 17 + (100 - hp) * 0.03; far = dist(k, G.focus) > 230 ? far + G.dt : 0; if (far > 14) throw new Fail('Mammon slapp unna'); taunt -= G.dt; if (taunt < 0 && dist(k, G.focus) < 45) { taunt = 9; dialog(M, pick(['Tid er penger, og dere kaster bort begge!', 'Dere kjører akkurat som før!', 'Jeg har advokater i alle sju himler!', 'Du er bak takten, Jonas!'])); G.dlgT = 5; } if (G.dlgT > 0 && (G.dlgT -= G.dt) <= 0) dialog(); yield; }
    dialog(); G.target = null; k.driver = null; k.ai = null; k.hp = 0; k.told = true; while (Math.abs(k.f) > 1) { k.vx *= 0.94; k.vz *= 0.94; yield; }
    // Gullbilen kommer seg akkurat hjem til tårnet før den gir opp
    const at = (o, x, z, h) => Object.assign(o, { x, z, h, y: groundH(x, z), vx: 0, vy: 0, vz: 0, yaw: 0 }); for (const c of [...G.cars]) if (!c.keep && c.driver !== 'player' && (Math.hypot(c.x - 34, c.z - 68) < 9 || Math.hypot(c.x - 48, c.z - 75.4) < 9)) removeCar(c); at(k, 34, 68, Math.PI / 2); if (G.car) at(G.car, 48, 75.4, -Math.PI / 2); else G.duo.forEach((p, i) => { if (!p.car) at(p, 42 + i * 1.3, 64.6, -Math.PI / 2); }); setHour(21.9); G.date = DAYS[4].date; yield* cut(SCENES.magnus); } else Object.assign(car('kalv', 34, 68, Math.PI / 2, { locked: true }), { hp: 0, told: true });
    npc(MONSEN, { x: 39.4, z: 64.4 }); if (at(2)) { const bag = item('bag', 36.4, 65.2); yield* go(bag, 'Plukk opp kollekten ved gullbilen', { r: 2.2, foot: true }); drop(bag); }
    at(3); G.vT = 5; setSin(2, 'Kirkevergene er bestukket!'); yield* go(PLACES.church, 'Rist av deg vergene og lever kollekten til Bodil', { r: 3.5, foot: true }); setSin(0); setHour(23.4); yield* cut(SCENES.halvparten);
  } },
  { name: 'Treenigheten', desc: 'Finn korset, ankeret og hjertet mens vergene jager dere, og bring dem til Bodil.', sub: 'Tro, håp og kjærlighet', kr: 3160, pts: 500, *play() {
    npc(LOOKS.bodil, bodilPos); if (at(0)) yield* cut(SCENES.noklene);
    G.save.booms = Math.max(G.save.booms, 3); const heat = (n) => { G.vT = 5; setSin(n, n < 3 ? 'Vergene er fortsatt betalt på forskudd!' : 'Siste rest av forskuddet!'); };
    const T = [['cross', PLACES.stave, 'Troens kors: ved Stavkirken i nord, over Den smale vei', [[J, 'Her lå vi i telt og skrev tre låter.'], [L, 'Jeg skrev. Dere snorket.'], [J, 'I takt?'], [L, 'I sju åttendedeler.']]], ['anchor', 'ark', 'Håpets anker: inne i Arken, ytterst på Arkebrygga i sør', [[J, 'Den første konserten vår. For elleve mennesker og en hund.'], [L, 'Hunden gikk.'], [J, 'Den kom tilbake.'], [L, 'Ja. Den gjorde det.']]], ['heart', { x: 36, z: -27.5 }, 'Kjærlighetens hjerte: i Edens hage', null]];
    for (const [i, [t, p, txt, l]] of T.entries()) {
      if (!at(i + 1)) continue; if (i) heat(i === 1 ? 1 : 2); if (p === 'ark') yield* inArk(t, `${txt} (${i}/3)`); else { const q = item(t, p.x, p.z); yield* go(q, `${txt} (${i}/3)`, { r: 2.6, foot: true, color: '#ffd23f' }); drop(q); }
      sfx('win'); G.save.points += 50; if (l) yield* say(...l); else { setHour(21.9); yield* cut(SCENES.hjertet); }
    }
    at(4); heat(3);
    yield* go(PLACES.church, 'Bring Treenigheten til Allmennkirken!', { r: 3.5, foot: true }); setSin(0); setHour(22.6); yield* cut(SCENES.velkommen);
    npc(MONSEN, { x: -30, z: -12 }); npc(LOOKS.verge, { x: -42, z: -11 }); npc(LOOKS.kor, { x: -39, z: -13 }); npc(LOOKS.kor, { x: -29, z: -15 }); G.finale = { t: 0 }; G.save.unlocked = true;
    sfx('amen'); sfx('bell'); yield* say([L, 'Vi må tjene 2,4 millioner på åtte dager.'], [J, 'Hva pleide vi å tjene på en konsert?'], ['Magnus', 'Pølser.'], [B, 'Da synger vi. Alle sammen. Også Birger.']);
    sfx('hallelujah'); yield* wait(1); big('AMEN', 'Rivingen er stoppet. Nå gjenstår banken.', 'pass'); yield* wait(6); bigOff(); toast('En gave fra Magnus: Lam-borghini Agnus', 'Den står utenfor Kollektivet. Han trenger den ikke lenger.', 6000);
  } },
];

function* taxi() {
  const spots = [[0, 100], [72, -180], [-216, 30], [144, 170], [-60, -216], [216, -60], [100, 216], [-180, 72], [30, -72], [-144, -30]], far = (p, a, b) => { const d = Math.hypot(p.x - G.focus.x, p.z - G.focus.z); return d > a && d < b; }, road = ([x, z]) => ({ x, z });
  toast('Pilegrimstaxi', 'Kjør folk dit de er kalt. Trykk T igjen for å avslutte.'); let n = 0;
  while (true) {
    const c = G.car, a = pick(spots.map(road).filter((p) => far(p, 40, 210))) || { x: 0, z: 100 }, on = Math.abs(a.x % 72) < 0.1, g = npc(randomLook(), { x: a.x + (on ? 8 : 0), z: a.z + (on ? 0 : 8) }); const chk = () => { if (G.car !== c) throw new Fail('Du forlot taxien'); };
    objective('Hent pilegrimen'); let m = mark(a, { r: 11, color: '#ffc04d' }); while (dist(c, m) > 11 || Math.abs(c.f) > 2) { chk(); if (dist(c, m) < 11) prompt('Stopp'); yield; } unmark(m); g.hidden = true; sfx('door');
    const D = pick(['church', 'gas', 'bonnpris', 'remi', 'kana', 'nadesen', 'aldershjem', 'bedehus', 'beach'].map((k) => PLACES[k]).filter((p) => far(p, 90, 600))), d = dist(c, D); left = 14 + d / 8.5; toast(`Til ${D.name}`, pick(['«Kjør som om noen ser deg. Noen gjør det.»', '«Jeg har dårlig tid og god samvittighet.»', '«Tar du Vipps eller velsignelser?»', '«Hvis du bruker kjøkenhage-snarveien, sier jeg det til presten.»'])); objective(`Kjør til ${D.name}`); m = mark(D, { r: 13, color: '#ffc04d' }); while (dist(c, m) > 13 || Math.abs(c.f) > 2) { chk(); if (dist(c, m) < 13) prompt('Stopp'); yield; }
    unmark(m); n++; const kr = Math.round(150 + d + left * 10); left = null; timer(null); G.save.kr += kr; addPoints(15); sfx('coin'); toast(`+${kr} kr`, `Pilegrim nr. ${n}. Neste venter.`, 2500); g.hidden = false; g.x = c.x + Math.cos(c.h) * 2; g.z = c.z - Math.sin(c.h) * 2; g.y = groundH(g.x, g.z); g.kind = 'ped'; Object.assign(g, { bi: clamp(Math.floor(g.x / 72 + 4), 0, 7), bj: clamp(Math.floor(g.z / 72 + 4), 0, 7), ci: 0, off: 26, dir: 1, pace: 1.4, base: 'walk' }); cleanup.length = 0; writeSave(); yield* wait(1);
  }
}

// ---------- Kjøring av oppdrag ----------
export function startMission(i) { const m = MISSIONS[i], d = DAYS[i]; begin(m.play(), i); G.played = true; G.storyStart(i); setHour(d.hour); forceWeather('mission', 'snow'); toast(m.name, `${d.date}. ${m.sub}`, 4000); sfx('bell'); }
// Oppdragskortet: ingenting starter før spilleren har godtatt.
const $ = (id) => document.getElementById(id); let chosen = 0;
function openOffer(i = Math.min(G.save.mission, MISSIONS.length - 1)) {
  chosen = i; G.onAccept = null; buttons(); const m = MISSIONS[i]; G.mode = 'shop'; document.exitPointerLock?.(); $('offer').classList.add('on'); const old = i < G.save.mission, f = old ? 0.5 : 1; $('oname').textContent = m.name; $('osub').textContent = m.sub; $('odesc').textContent = m.desc; $('odate').textContent = DAYS[i].date; $('owhy').textContent = DAYS[i].why; $('oreward').textContent = `Belønning: ${m.kr * f} kr og ${m.pts * f} nåde${old ? ' (halv for omspill)' : ''}`;
  $('olist').textContent = ''; MISSIONS.forEach((q, k) => { if (k > G.save.mission || G.save.mission === 0) return; const b = document.createElement('button'); b.textContent = `${k < G.save.mission ? '✓ ' : ''}${q.name}`; b.className = k === i ? 'sel' : ''; b.onclick = () => openOffer(k); $('olist').append(b); });
}
export const buttons = () => { $('oyes').textContent = 'Godta'; $('ono').textContent = 'Avslå'; };
export function initOffer() { $('oyes').onclick = () => { const f = G.onAccept; G.onAccept = null; G.resume(); idle = null; f ? f() : startMission(chosen); }; $('ono').onclick = () => { G.resume(); popup('Kanskje senere', '#cdbfe0'); }; }
// side: en aktivitet utenom oppdragene, med { name, stop, done, fail }. Den bruker i = -2.
export function begin(gen, i, side) { end(); cp = failed = null; run = { gen, i, side, from: 0, mem: {} }; G.mission = i; }
function end() { G.cut?.finish(); G.voice?.stop(); G.clock = G.date = null; forceWeather('mission', null); G.played = true; run?.side?.stop(); pratSlutt(); cleanup.forEach((f) => f()); cleanup = []; items.slice().forEach(drop); left = null; timer(null); objective(''); dialog(); G.talking = false; G.dlgT = 0; G.markers = []; G.target = null; G.onBless = G.onWaffle = G.onRam = G.onHitCar = null; run = null; G.mission = null; G.finale = null; }
G.onOver = (cls) => { if (run && cls !== 'dopt') failWhy = cls === 'busted' ? 'Du ble tatt til skriftemål' : 'Du trengte en hvil'; };
const next = () => (G.save.mission < MISSIONS.length ? MISSIONS[G.save.mission] : null);
export const missionInfo = () => ({ active: run ? run.side || MISSIONS[run.i] || null : null, side: !!run?.side, next: next() });
export function abortMission() { if (run) failWhy = 'Avbrutt'; G.cut?.finish(); }
G.hideBeams = () => [...beams, ...(bookMesh || [])].forEach((b) => (b.visible = false));

let idle = null, shopNear = null;
export function updateMissions(dt) {
  let offer = false; prompt(''); updateItems(dt);
  if (run) {
    try { if (failWhy) { const w = failWhy; failWhy = null; throw new Fail(w); } if (!G.over) { if (!G.talking) tick(); updatePrat(dt); if (run.i === -1 && tap('taxi')) throw new Fail(''); if (run.gen.next().done) { if (run.side) { const s = run.side; end(); s.done(); return; } const i = run.i, m = MISSIONS[i]; end(); const replay = i < G.save.mission; if (!replay) G.save.mission = i + 1; const f = replay ? 0.5 : 1; G.save.kr += m.kr * f; G.save.points += m.pts * f; sfx('win'); if (i !== 5) { big('OPPDRAG FULLFØRT', `${m.name}: +${m.kr * f} kr, +${m.pts * f} nåde`, 'pass'); G.bigT = 3.4; } G.storyDone(i, replay); writeSave(); unlocks(); } } } catch (e) { if (!(e instanceof Fail)) throw e; const i = run.i, t = i === -1, s = run.side; end(); if (i >= 0 && e.message !== 'Avbrutt') failed = { i, why: e.message, t: G.over ? 0.2 : 1.5 }; if (s) s.fail(e.message); else if (t) toast('Pilegrimstaxi avsluttet', e.message || 'Takk for turen', 2500); else { sfx('fail'); if (!G.over) { big('OPPDRAG MISLYKKET', e.message, 'failed'); G.bigT = 2.6; } else toast('Oppdrag mislykket', e.message); } }
  } else {
    failWhy = null; const n = next(), spot = n?.at || PLACES.church;
    if (failed && !G.over && G.mode === 'play' && (failed.t -= dt) <= 0) { openRetry(); return; }
    if (!idle) { idle = mark(spot, { r: 2.8, quiet: true, name: n ? `Oppdrag: ${n.name}` : 'Oppdrag på nytt' }); objective(''); } // ingen rute: spilleren velger selv når
    if (idle && (!G.markers.includes(idle) || idle.x !== spot.x)) { unmark(idle); idle = null; } else if (dist(G.player, idle) < idle.r && !G.car && !G.over && !failed) offer = true;
    if (G.car && !failed && tap('taxi')) { idle = null; begin(taxi(), -1); return; }
  }
  if (offer) { prompt(`${key('E', '«Bruk»:')} ${next() ? `Hør om oppdraget «${next().name}»` : 'Spill oppdrag på nytt'}`); if (tap('use')) openOffer(); }
  if (G.bigT > 0 && (G.bigT -= dt) <= 0 && !G.over) bigOff();
  // Butikker og skriftestol
  shopNear = null; const f = G.focus; for (const k of SHOPS) if (dist(f, PLACES[k]) < 5) shopNear = k;
  if (shopNear && G.car && shopNear === 'gas') { if (G.car.hp < 100 && Math.abs(G.car.f) < 2) { prompt(`${key('E', '«Bruk»:')} Reparer bilen (60 kr)`); if (tap('use')) { if (G.save.kr >= 60) { G.save.kr -= 60; G.car.hp = 100; G.car.told = false; sfx('win'); popup('Som ny! Gjenfødt, faktisk.', '#9dffb0'); } else popup('Ikke nok kollekt', '#ff9f9f'); } } } else if (!G.car && G.save.church.bod && G.save.waffles < 20 && Math.hypot(f.x + 28.5, f.z + 13) < 3) { G.save.waffles = 20; sfx('coin'); popup('Vaffelboden: fylt til 20!', '#ffc04d'); } else if (!G.car && dist(f, PLACES.confess) < 2.6 && G.sin > 0) { prompt(`${key('E', '«Bruk»:')} Skrift dine synder`); if (tap('use')) { setSin(0); G.sin = 0; sfx('amen'); popup('Alt er tilgitt!', '#9dffb0'); } } else if (!G.car && G.nearCar && !G.talking && !hasPrompt() && !G.nearCar.locked) prompt((G.touch ? '«Bil»: ' : '[F] ') + (G.nearCar.driver === 'npc' ? 'Lån bilen' : 'Sett deg inn') + (G.touch ? '' : ` (${G.nearCar.T.name})`));
  if (G.finale) { G.finale.t += dt; for (const p of G.people) if (p !== G.player && !p.car && p.state !== 'fall') p.dance = Math.max(p.dance, 0.5); }
}
export const unlocks = () => gave();

// ---------- Synlige markører og gjenstander ----------
const gold = () => new THREE.MeshStandardMaterial({ color: 0xffc93a, metalness: 0.9, roughness: 0.25, emissive: 0xff9a00, emissiveIntensity: 0.45 });
const ext = (s, d = 0.16) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }); g.center(); return g; };
function shape(t) {
  const s = new THREE.Shape(); if (t === 'cross') { [[-0.1, -0.7], [0.1, -0.7], [0.1, 0.12], [0.42, 0.12], [0.42, 0.32], [0.1, 0.32], [0.1, 0.7], [-0.1, 0.7], [-0.1, 0.32], [-0.42, 0.32], [-0.42, 0.12], [-0.1, 0.12]].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); return [ext(s)]; }
  if (t === 'heart') { s.moveTo(0, -0.6); s.bezierCurveTo(-0.9, 0.05, -0.55, 0.75, 0, 0.32); s.bezierCurveTo(0.55, 0.75, 0.9, 0.05, 0, -0.6); return [ext(s, 0.25)]; }
  if (t === 'anchor') return [new THREE.CapsuleGeometry(0.07, 1, 6, 14), new THREE.CapsuleGeometry(0.055, 0.5, 6, 12).rotateZ(Math.PI / 2).translate(0, 0.32, 0), new THREE.TorusGeometry(0.15, 0.05, 12, 28).translate(0, 0.68, 0), new THREE.TorusGeometry(0.46, 0.07, 12, 32, Math.PI).rotateZ(Math.PI).translate(0, -0.1, 0)];
  if (t === 'book') { const f = new Form(); salmebok(f); return [f.build()]; } return [new THREE.SphereGeometry(0.34, 28, 20).scale(1, 1.1, 1), new THREE.CylinderGeometry(0.18, 0.09, 0.2, 24).translate(0, 0.42, 0)];
}
function item(t, x, z) { const g = new THREE.Group(), m = gold(); shape(t).forEach((q) => g.add(new THREE.Mesh(q, m))); g.position.set(x, groundH(x, z) + 1.3, z); G.scene.add(g); const o = { x, z, g, t }; items.push(o); return o; }
function drop(o) { G.scene.remove(o.g); items = items.filter((q) => q !== o); }
function updateItems(dt) {
  for (const o of items) { o.g.rotation.y += dt * 2; o.g.position.y = groundH(o.x, o.z) + 1.3 + Math.sin(G.t * 2.5) * 0.12; }
  const lit = G.save.pin ? [...G.markers, { ...G.save.pin, r: 2, color: PIN }] : G.markers; while (beams.length < lit.length) { const g = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: 'varying float y; void main(){ y=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c*1.6, pow(max(1.-y,0.),1.7)*a); }' })); m.frustumCulled = false; G.scene.add(m); beams.push(m); }
  beams.forEach((b, i) => { const m = lit[i]; b.visible = !!m; if (!m) return; const d = dist(m, G.focus), r = clamp(m.r || 1.2, 1.2, 4); b.position.set(m.x, Math.max(groundH(m.x, m.z), WATER), m.z); b.scale.set(d > 60 ? 1.4 : r, d > 60 ? 70 : 3.2, d > 60 ? 1.4 : r); b.material.uniforms.c.value.set(m.color); b.material.uniforms.a.value = 0.5 + Math.sin(G.t * 3) * 0.12; });
  if (!bookMesh) { const bg = shape('book')[0], gm = gold(); gm.vertexColors = true; gm.color.set(0xffffff); gm.emissiveIntensity = 0.3; bookMesh = books.map((b) => { const m = new THREE.Mesh(bg, gm); m.position.set(b.x, groundH(b.x, b.z) + 1.1, b.z); G.scene.add(m); return m; }); }
  books.forEach((b, i) => { const m = bookMesh[i]; m.visible = !G.save.books.includes(i); if (!m.visible) return; m.rotation.y += dt * 1.8; if (dist(b, G.focus) < 2.6 && !G.over) { G.save.books.push(i); G.save.kr += 250; addPoints(20, true); sfx('coin'); toast(`Gullsalmebok ${G.save.books.length}/${books.length}`, G.save.books.length === books.length ? 'Alle funnet! Uendelig med amen i bazookaen.' : '+250 kr, +20 nåde'); if (G.save.books.length === books.length) G.save.booms += 99; writeSave(); } });
}
