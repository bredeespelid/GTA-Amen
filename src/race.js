// Billøp: følg portene rundt i byen og kom først i mål.
import * as THREE from 'three';
import { G, clamp, wrap, dist, pick, writeSave } from './util.js';
import { signTex, puff } from './gfx.js';
import { Form, tingmat, fagverk } from './utstyr.js';
import { roadPos, groundH, addBoxCollider } from './world.js';
import { makeCar, removeCar } from './cars.js';
import { enterCar } from './player.js';
import { bubble, big, bigOff, popup, prompt, objective, toast } from './hud.js';
import { addPoints } from './people.js';
import { sfx } from './audio.js';
import { Fail, mark, unmark } from './missions.js';
import { $, addSpot, board, fade, nok, offer, runSide } from './side.js';

const SX = roadPos(5), LINE = 190; // startstreken går over veien ved x = SX, og alle starter mot nord
const N = (i, j) => ({ x: roadPos(i), z: roadPos(j) });
const home = [{ x: SX, z: LINE }, { x: SX, z: 152 }];
// Hjørnene er kryss i veinettet. fart: toppfart og svingfart for den raskeste motstanderen.
export const COURSES = [
  { id: 'runden', name: 'Søndagsrunden', sub: 'En rolig tur rundt sentrum, med stoppeklokke', way: [N(5, 5), N(3, 5), N(3, 3), N(6, 3), N(6, 7), N(5, 7), ...home], pay: [600, 300, 150], v: 22, cs: 10.5, foes: [['Diakon Diesel', 'valfart', 0x3f5f7d], ['Søster Turbo', 'frelsevogn', 0xe07a3f], ['Konfirmant Kim', 'bobla', 0xffd166]] },
  { id: 'smal', name: 'Den smale vei', sub: 'Fra byen til Stavkirken. Fjorden venter på begge sider.', way: [N(5, 5), N(7, 5), N(7, 2), N(5, 2), N(5, 0), N(4, 0), { x: 0, z: -436 }, { x: 0, z: -452 }], pay: [900, 500, 250], v: 25, cs: 11.5, foes: [['Rallypresten', 'testament', 0x20242a], ['Søster Turbo', 'frelsevogn', 0xe07a3f], ['Kantor Klutsj', 'valfart', 0x7a2f2a]] },
  { id: 'store', name: 'Den store misjonsreisen', sub: 'Halve Nådevik på halvannet minutt', way: [N(5, 2), N(2, 2), N(2, 4), N(4, 4), N(4, 6), N(1, 6), N(1, 7), ...[N(5, 7)], ...home], pay: [1200, 650, 300], v: 28, cs: 12.5, foes: [['Prost Pedal', 'lam', 0xf7f4ee], ['Rallypresten', 'testament', 0x20242a], ['Diakon Diesel', 'valfart', 0x3f5f7d]] },
];
export const race = { COURSES, get state() { return R; }, path, brain, spot: null };
let R = null; const STEP = 2;

// ---------- Løypa som en rekke punkter, med avrundede svinger og fartsgrense ----------
export function path(c) {
  if (c.pts) return c.pts; const V = [{ x: SX, z: 212 }, ...c.way], P = [], line = (a, b) => { const d = dist(a, b), n = Math.max(1, Math.round(d / STEP)); for (let k = 0; k < n; k++) P.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); }; let at = V[0]; const rad = 15;
  for (let k = 1; k < V.length - 1; k++) {
    const a = V[k - 1], b = V[k], e = V[k + 1], u = { x: (b.x - a.x) / dist(a, b), z: (b.z - a.z) / dist(a, b) }, w = { x: (e.x - b.x) / dist(b, e), z: (e.z - b.z) / dist(b, e) }; if (u.x * w.x + u.z * w.z > 0.9) { line(at, b); at = b; continue; }
    const s = { x: b.x - u.x * rad, z: b.z - u.z * rad }, o = { x: s.x + w.x * rad, z: s.z + w.z * rad }; line(at, s); const n = Math.round((rad * 1.571) / STEP); for (let q = 0; q < n; q++) { const t = (q / n) * 1.571; P.push({ x: o.x - w.x * rad * Math.cos(t) + u.x * rad * Math.sin(t), z: o.z - w.z * rad * Math.cos(t) + u.z * rad * Math.sin(t), bend: 1 }); } at = { x: b.x + w.x * rad, z: b.z + w.z * rad };
  }
  line(at, V.at(-1)); P.push(V.at(-1)); let s = 0; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = dist(a, b) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; if (i) s += dist(P[i - 1], p); p.s = s; });
  P.forEach((p, i) => { p.narrow = P.slice(Math.max(0, i - 6), i + 7).some((q) => q.bend) ? 0.35 : 1; let d = 999; for (let k = i; k < Math.min(P.length, i + 45); k++) if (P[k].bend) { d = P[k].s - p.s; break; } p.turn = d; });
  // Portene ligger i kryssene. Siste port er målstreken, og resten av løypa er utrulling.
  let from = 0; c.gates = c.way.slice(0, -1).map((g) => { let b = -1; for (let i = from; i < P.length; i++) { const d = dist(P[i], g); if (d < 14 && (b < 0 || d < dist(P[b], g))) b = i; else if (b >= 0 && d > 16) break; } from = b + 4; return { ...g, i: b, s: P[b].s }; });
  c.len = c.gates.at(-1).s; return (c.pts = P);
}
// Nærmeste punkt på løypa, søkt litt framover fra forrige.
function follow(P, o, i, ahead = 14) { let b = i; for (let k = Math.max(0, i - 4); k <= Math.min(P.length - 1, i + ahead); k++) if (dist(P[k], o) < dist(P[b], o)) b = k; return b; }
const side = (p, o) => (o.x - p.x) * -p.tz + (o.z - p.z) * p.tx; // meter til høyre for midten

// ---------- Motstanderne ----------
export function brain(c, dt) {
  const r = c.race, P = r.P; r.i = follow(P, c, r.i); const p = P[r.i], s = Math.sin(c.h), k = Math.cos(c.h), f = c.f || 0, end = r.i >= P.length - 3; if (c.hp < 40) c.hp = 40;
  if (R && !R.go) { c.vx = c.vz = 0; c.thr = c.brk = 0; return; }
  let want = Math.min(r.v, Math.sqrt(r.cs * r.cs + 16 * Math.max(0, p.turn - 3))), off = r.off; if (r.done && P[r.i].s > r.stop) want = 0;
  const mine = side(p, c); let near = 99;
  for (const o of G.cars) { // finn vei rundt biler som er i veien
    if (o === c || Math.abs(o.x - c.x) > 40 || Math.abs(o.z - c.z) > 40) continue; const dx = o.x - c.x, dz = o.z - c.z, fw = dx * p.tx + dz * p.tz, vo = o.vx * p.tx + o.vz * p.tz, see = 7 + Math.max(0, f - vo) * 1.5; if (fw < 1 || fw > see || fw > near) continue;
    const q = side(P[Math.min(P.length - 1, r.i + Math.round(fw / STEP))], o); if (Math.abs(q) > 6.6 || Math.abs(q - off) > 2.6) continue; near = fw; let g = mine >= q ? q + 3.1 : q - 3.1; if (Math.abs(g) > 4.6) g = q - Math.sign(g) * 3.1; off = g; if (fw < 7.5 && Math.abs(q - mine) < 1.8) want = Math.min(want, Math.max(3, vo));
  }
  r.lat += clamp(off - r.lat, -dt * 5, dt * 5); const t = P[Math.min(P.length - 1, r.i + Math.round((5 + Math.abs(f) * 0.42) / STEP))], l = r.lat * (near < 99 ? 1 : t.narrow), tx = t.x - t.tz * l, tz = t.z + t.tx * l, a = wrap(Math.atan2(tx - c.x, tz - c.z) - c.h);
  c.str = clamp(-a * 2.6, -1, 1); if (Math.abs(a) > 0.8) want = Math.min(want, 8); if (end) want = 0; c.hand = false;
  if (r.rev > 0) { r.rev -= dt; c.thr = 0; c.brk = 1; c.str = r.rs; } else { const e = want - f; c.thr = clamp(e * 0.5, 0, 1); c.brk = e < -1 && f > 1 ? clamp(-e * 0.22, 0, 1) : 0; if (want === 0) { c.hand = true; if (f < 2) { c.vx *= 0.9; c.vz *= 0.9; c.brk = 0; } } if (want > 2 && Math.abs(f) < 0.8) { r.stuck += dt; if (r.stuck > 0.9) { r.rev = 0.9; r.rs = -Math.sign(c.str || 1); r.stuck = 0; } } else r.stuck = 0; }
  // Helt fast? Da løfter vi bilen tilbake på veien, som en god nabo.
  if (p.s > r.best + 3) { r.best = p.s; r.idle = 0; } else if (want > 0) r.idle += dt; if ((r.idle > 7 || c.y < -2) && !end) { const n = P[Math.min(P.length - 1, r.i + 2)]; if (!G.cars.some((o) => o !== c && dist(o, n) < 6)) { Object.assign(c, { x: n.x, z: n.z, y: groundH(n.x, n.z), h: Math.atan2(n.tx, n.tz), vx: n.tx * 6, vz: n.tz * 6, yaw: 0 }); r.idle = r.lat = 0; r.resets++; for (let q = 0; q < 12; q++) puff(c.x, c.y + 1, c.z, { color: 0xffe08a, vy: 3, spread: 4, life: 0.8, size: 0.2, glow: 1.5 }); } }
  for (const q of G.people) { if (q.car || q.hidden || q === G.player || q.state === 'fall' || !q.grounded) continue; const dx = q.x - c.x, dz = q.z - c.z, fw = dx * s + dz * k, lt = dx * k - dz * s; if (fw > 0 && fw < c.T.L / 2 + 0.6 + f * 0.22 && Math.abs(lt) < 1.7 && f > 3) { const e = Math.sign(lt || 1) * (2.1 - Math.abs(lt)); q.x += k * e; q.z -= s * e; q.vy = 5; q.grounded = false; if (!(q.hopT > G.t)) { q.hopT = G.t + 4; bubble(q, pick(['Oi! Heia!', 'Hopp!', 'Er det rally igjen?', 'Kjør, Diesel!'])); } } }
}

// ---------- Startplassen ----------
export function initRace() {
  const g = new Form(); for (const s of [-1, 1]) { g.ved(SX + s * 8, 0, LINE - 2, () => fagverk(g, 7.7)); addBoxCollider(SX + s * 8, LINE - 2, 0.5, 0.5, 6); } g.ved(SX + 8.2, 5.85, LINE - 2, () => fagverk(g, 16.4, 0.16), 0, 1, 0, Math.PI / 2); g.ved(SX + 8.2, 7.7, LINE - 2, () => fagverk(g, 16.4, 0.16), 0, 1, 0, Math.PI / 2); g.rund(SX, 6.12, LINE - 2, 14.8, 1.46, 0.14, 0x123c44, 0.04); for (let i = 0; i < 28; i++) for (let j = 0; j < 2; j++) g.box(SX - 6.75 + i * 0.5, 0.012, LINE - 0.25 + j * 0.5, 0.5, 0.012, 0.5, (i + j) % 2 ? 0x15151a : 0xf6f6f6);
  G.scene.add(g.mesh(tingmat())); const m = new THREE.MeshBasicMaterial({ map: signTex('NÅDEVIK GRAND PRIX', '', '#17616b', '#ffffff', 2048, 186) }); for (const s of [0, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 1.3), m); q.position.set(SX, 6.85, LINE - 2 + (s ? -0.1 : 0.1)); q.rotation.y = s * Math.PI; G.scene.add(q); }
  race.spot = addSpot({ x: SX + 5.5, z: 180, r: 5, up: 3.6, drive: true, icon: '🏁', color: '#17818f', name: 'Billøp', title: 'Nådevik Grand Prix', menu: () => COURSES.map((c) => ({ label: c.name, sub: saved(c) ? `${saved(c).place}. plass, ${clock(saved(c).t)}` : `${c.pay[0]} kr`, fn: () => open(c) })) });
}
const saved = (c) => G.save.side.race[c.id]; export const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const prize = (c, place) => { const o = saved(c), p = c.pay[place - 1] || 0; return !o || place < o.place ? p : Math.round(p / 2); };
function open(c) {
  const o = saved(c); path(c); const car = G.car ? `Du kjører ${G.car.T.name}.` : 'Uten bil låner du en Testament S.';
  offer({ name: c.name, sub: c.sub, desc: `${(c.len / 1000).toFixed(1).replace('.', ',')} km mot ${c.foes.map((f) => f[0]).join(', ').replace(/, ([^,]*)$/, ' og $1')}. Kjør gjennom de turkise portene i rekkefølge. ${car}`, reward: `Premie: ${c.pay.join(' / ')} kr. Halv premie når du ikke forbedrer plasseringen.${o ? ` Din rekord: ${clock(o.t)}, ${o.place}. plass` : ''}`, yes: () => start(c) });
}
// Et løp som kan kjøres som sideaktivitet eller som en del av et oppdrag (se pave.js). rydd() skal alltid kalles etterpå.
export function nyttLop(c) {
  const me = (R = { c, P: path(c), t: 0, go: false, foes: [], done: [], gate: 0, i: 0, car: null, lent: false, out: 0, marks: [], place: 0 });
  return { me, gen: play(), rydd() { G.raceOn = false; G.hold = null; me.marks.forEach(unmark); me.foes.forEach((q) => removeCar(q)); if (me.car && !me.car.gone && me.lent) { me.car.keep = null; if (me.car.driver !== 'player') me.car.left = 60; } document.body.classList.remove('racing'); $('race').hidden = true; if (R === me) R = null; } };
}
function start(c) {
  const { me, gen, rydd } = nyttLop(c);
  runSide('Billøp', gen, {
    stop: rydd,
    done() { result(me); }, fail(why) { toast('Løpet er avbrutt', why === 'Avbrutt' ? 'Du parkerte pent og gikk av banen' : why, 3000); },
  });
}
const SLOTS = [[-2.7, 194.5], [2.7, 197], [-2.7, 202], [2.7, 204.5]];
function* play() {
  const c = R.c, P = R.P; G.raceOn = true; document.body.classList.add('racing'); fade();
  let car = G.car; if (!car) { car = makeCar(c.lan || 'testament', SX + 2.7, 204.5, Math.PI, { color: 0xf2f4f6, keep: { x: SX + 2.7, z: 204.5 } }); R.lent = true; G.player.x = car.x; G.player.z = car.z; enterCar(car); } R.car = car;
  for (const o of [...G.cars]) if (o !== car && !o.keep && (Math.hypot(o.x - SX, o.z - LINE) < 45 || o.driver === 'npc')) removeCar(o);
  c.foes.forEach(([name, type, color, mer], i) => { const [dx, z] = SLOTS[i], q = makeCar(type, SX + dx, z, Math.PI, { color, driver: 'racer', locked: true, keep: { x: SX + dx, z }, brain, boost: { valfart: 1.35, frelsevogn: 1.5, bobla: 1.45 }[type] || 1, ...mer }); q.name = name; q.race = { P, i: 0, off: dx > 0 ? 2.4 : -1.2, lat: dx, v: c.v - i * 1.4, cs: c.cs - i * 0.45, stuck: 0, rev: 0, best: 0, idle: 0, resets: 0, done: 0, stop: c.len + 18 + i * 7 }; R.foes.push(q); });
  Object.assign(car, { x: SX + SLOTS[c.foes.length][0], z: SLOTS[c.foes.length][1], y: 0, h: Math.PI, vx: 0, vz: 0, vy: 0, yaw: 0, f: 0, hp: 100, told: false }); G.cam.yaw = Math.PI; G.cam.pitch = 0.16; $('race').hidden = false; objective(''); const lock = () => { car.vx = car.vz = 0; car.thr = car.brk = 0; car.hand = true; }; G.hold = lock; next();
  for (let n = 3; n > 0; n--) { big(String(n), ['', 'La oss be …', 'Klar …', 'Fest beltet'][n], 'pass'); sfx('honk'); let w = 0.95; while ((w -= G.dt) > 0) { hud(); yield; } }
  G.hold = null; R.go = true; big('KJØR!', '', 'pass'); sfx('bell'); G.bigT = 0.9;
  while (R.gate < c.gates.length) {
    R.t += G.dt; watch(); const f = G.car === car; if (car.gone) throw new Fail('Bilen ble døpt. Det går ikke an å kjøre den igjen med én gang.'); if (G.car && !f) throw new Fail('Man bytter ikke bil midt i et løp'); if (f && car.y < -4) throw new Fail('Bilen ble døpt');
    if (!f) { R.out += G.dt; if (R.out > 12 || G.inside || dist(G.player, car) > 60) throw new Fail('Du forlot bilen'); prompt(`Tilbake i bilen! ${Math.ceil(12 - R.out)}`); } else R.out = 0;
    const g = c.gates[R.gate]; R.i = follow(P, car, R.i, Math.max(0, g.i + 8 - R.i)); if (R.i > g.i + 4) R.i = g.i; if (dist(car, g) < 13 && (R.gate < c.gates.length - 1 || P[R.i].s >= c.len - 2.5)) { R.gate++; if (R.gate < c.gates.length) { sfx('coin'); next(); } } hud(); yield;
  }
  R.place = R.done.length + 1; R.time = R.t; G.hold = () => { car.str = 0; car.thr = 0; car.brk = Math.abs(car.f) > 1 ? 0.7 : 0; }; R.marks.forEach(unmark); G.target = null; hud(); objective(''); sfx(R.place === 1 ? 'hallelujah' : 'win'); big(R.place === 1 ? 'SEIER!' : `${R.place}. PLASS`, R.place === 1 ? 'De siste skal bli de første. Du startet sist.' : 'De siste skal bli de første. Snart.', 'pass'); for (let k = 0; k < 40; k++) puff(car.x, 5, car.z, { color: pick([0xff5db1, 0xffc04d, 0x4fd8c4]), vy: 4, spread: 12, g: 6, life: 1.6, size: 0.25 });
  let w = 3; while ((w -= G.dt) > 0) { R.t += G.dt; watch(true); yield; } bigOff();
}
function next() { R.marks.forEach(unmark); const g = R.c.gates; R.marks = []; const a = R.gate; if (a + 1 < g.length) R.marks.push(mark(g[a + 1], { r: 4, color: '#2a7f8f', quiet: true })); R.marks.push(mark(g[a], { r: 9, color: a === g.length - 1 ? '#ffd23f' : '#4fd8c4' })); }
function watch(after) { for (const q of R.foes) if (!q.race.done && R.P[q.race.i].s >= R.c.len - 2) { q.race.done = R.t; R.done.push(q); if (!after) popup(`${q.name} er i mål`, '#4fd8c4'); } }
const placing = () => 1 + R.foes.filter((q) => q.race.done || q.race.P[q.race.i].s > R.P[R.i].s).length;
function hud() { $('rpos').textContent = `${R.place || placing()}. plass av ${R.foes.length + 1}`; $('rtime').textContent = clock(R.time || R.t); $('rcp').textContent = R.gate >= R.c.gates.length - 1 ? 'Mål!' : `Port ${R.gate + 1} av ${R.c.gates.length - 1}`; }
function result(r) {
  const c = r.c, t = r.time, old = saved(c), kr = prize(c, r.place), rec = !old || t < old.t; G.save.kr += kr; addPoints([40, 20, 10, 5][r.place - 1], true); G.save.side.race[c.id] = { t: old ? Math.min(old.t, t) : t, place: old ? Math.min(old.place, r.place) : r.place }; writeSave();
  const row = (q) => [q.name, q.T.name, q.race.done ? clock(q.race.done) : 'På vei'], first = r.done.slice(0, r.place - 1), rest = r.foes.filter((q) => !first.includes(q)).sort((a, b) => (a.race.done || 1e4 - a.race.i) - (b.race.done || 1e4 - b.race.i)), all = [...first.map(row), ['Du', r.car.T.name, clock(t)], ...rest.map(row)];
  board({ title: r.place === 1 ? 'Først i mål!' : `${r.place}. plass`, sub: `${c.name}. ${rec && old ? 'Ny bestetid! ' : ''}Rekord: ${clock(G.save.side.race[c.id].t)}. ${kr ? `Premie: +${nok(kr)}` : 'Ingen premie, men god kondisjon.'}`, rows: all.map(([a, b, e], i) => [`${i + 1}. ${a}`, b, e]), again: () => start(c) });
}
