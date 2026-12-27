import { G, clamp, damp, dampAngle, dist, pick, rand, smooth, writeSave } from './util.js';
import { I, tap } from './input.js';
import { PLACES, blocked, groundH, doors, props, books, WATER } from './world.js';
import { moveBody, bless, addPoints, priest } from './people.js';
import { updateCamera } from './player.js';
import { puff } from './gfx.js';
import { popup, toast, bubble, dialog, choose, hasPrompt, SIDE } from './hud.js';
import { sfx, duet, station } from './audio.js';
import { rooms } from './interior.js';
import { TALKS, SMALL, findTalk, fits } from './talks.js';
import { REMARKS } from './remarks.js';
import { MOMENTS, initMoments, shotAt, heaven } from './moments.js';
import { speak, warmUp } from './voice.js';
import { chauffeur, release, DRIVES } from './chauffeur.js';

// Samspillet mellom Jonas og Lydia. Fasit: docs/HISTORIE.md
// Den spilleren ikke styrer, er makkeren: går ved siden av, prater, kjører, synger og hjelper til.
// Samtaler og øyeblikk er generatorer, der hver yield er ett bilde. De gir seg straks noe annet tar styringen.
const $ = (id) => document.getElementById(id), hyp = Math.hypot;
export const STAGES = ['Kjølig', 'Tiner', 'Makkere', 'Nære', 'Treenige'];
const PERKS = ['', 'Makkeren sier fra om kirkevergene', 'Makkeren velsigner folk og hjelper deg opp', 'Dere kan holde hender, og makkeren leter etter gullsalmebøker', 'Duetten rekker over halve kvartalet'];
const C = {
  run: null, held: false, talk: false, line: '', shot: null, shotT: 0, blend: 0, me: null, spot: null, cancel: false, freeStick: false, // det som pågår
  hands: false, grip: 0, wait: null, rest: null, side: 1, dir: 0, crumbs: [], los: 0, seeT: 0, stuck: 0, dodge: 0, dodgeS: 1, still: 0, goal: null, last: null, gazeT: 0, actT: 6, // kroppen
  menu: null, stand: 0, faced: false, sub: null, moment: null, momentT: 0, talkT: 40, songT: 0, bookT: 0, blessT: 0, warnT: 0, helpT: 0, lastTalk: null, // valg
  log: {}, cd: {}, quiet: 6, was: {}, auto: null, warmT: {}, driveT: 0, pageN: 0, showT: 0,
};
export const companion = { state: C, TALKS, MOMENTS, REMARKS, SMALL, fits, findTalk, ctx: () => ctx(), begin: (t) => begin(talk(t)), moment: (m) => begin(moment(m)), drive: (p) => drive(p), stage: () => stage(), addBond: (n) => addBond(n), free: () => free(), open: () => open('key'), dests: DRIVES };
const pal = () => G.duo[1 - G.active], voice = () => (pal().name === 'Lydia' ? 'L' : 'J');
const stageOf = (b) => (b < 20 ? 0 : b < 45 ? 1 : b < 70 ? 2 : b < 90 ? 3 : 4);
// Etter oppdrag 5 er de uvenner, uansett hvor nære de var.
export const stage = () => { const s = stageOf(G.save.bond || 0); return G.save.mission === 5 ? Math.min(s, 1) : s; };

// ---------- Samhold ----------
export const addBond = (n) => {
  const old = G.save.bond || 0, b = (G.save.bond = clamp(old + n, 0, 100)); if (b === old) return; C.showT = 4; if (n > 0) sfx('hjerte'); if (!G.duo?.length) return;
  if (stageOf(b) > stageOf(old)) toast(`Samhold: ${STAGES[stageOf(b)]}`, PERKS[stageOf(b)], 4500);
};
export const hearts = (b = G.save.bond || 0) => { const n = b / 20; return Array.from({ length: 5 }, (_, i) => (n >= i + 1 ? '♥' : '♡')).join(''); };
export const bondLine = () => `${hearts()} Samhold ${G.cut ? 'mellom Jonas og Lydia' : `med ${pal().name}`}: ${STAGES[stageOf(G.save.bond || 0)].toLowerCase()} (${Math.round(G.save.bond || 0)} av 100)`;
// Det man gjør sammen, varmer, men historien må få komme først.
const cap = () => { const m = G.save.mission; return m < 1 ? 30 : m < 5 ? 62 : m === 5 ? 55 : m < 11 ? 89 : 100; };
function warm(n, kind) { if (kind) { if (C.warmT[kind] > G.t) return; C.warmT[kind] = G.t + 420; } n = Math.min(n, cap() - (G.save.bond || 0)); if (n > 0) addBond(n); }

// ---------- Hva som er lov akkurat nå ----------
const idle = () => (G.mission ?? null) === null && !G.finale;
const free = () => G.mode === 'play' && idle() && !G.over && !G.talking && !G.hold && !G.view && !C.run;
const foreign = () => (G.view && G.view !== viewer) || (G.hold && G.hold !== hold);
const ctx = () => { const f = G.focus; return { by: voice(), bond: G.save.bond || 0, m: G.save.mission, night: G.night > 0.6, weather: G.weather, inside: !!G.inside, car: !!G.car, near: (k, r) => !G.inside && dist(PLACES[k], f) < r, room: (k) => G.inside?.id === k, recent: (e, s) => C.log[e] !== undefined && G.t - C.log[e] < s }; };

// ---------- Kjøring av samtaler og øyeblikk ----------
function begin(gen, { still = true } = {}) { if (C.run) finish(); C.menu = null; C.run = gen; C.cancel = false; C.push = 0; C.freeStick = false; C.held = still && !G.car; if (C.held) { G.hold = hold; document.body.classList.add('samtale'); } C.rest = null; if (pal().pose === 'sit' && !pal().car) pal().pose = null; }
function finish() {
  const o = G.player, p = pal(); C.run = null; if (G.hold === hold) G.hold = null; if (C.talk) { if ($('dialog').querySelector('span').textContent === C.line) dialog(); G.talking = false; C.talk = false; } hush(); G.duet = false;
  for (const q of [o, p]) { q.grip = null; q.close = false; q.actT = 0; q.gaze = null; if (q.pose === 'sit' && !q.car) { q.pose = null; q.y = groundH(q.x, q.z); q.grounded = true; } if (q.vy > 0) q.vy = 0; }
  C.me = C.spot = C.each = C.shotKey = C.shot = null; C.held = false; C.film = 0; document.body.classList.remove('samtale', 'film', 'svar'); if (G.view === viewer) { C.blend = 1; if (G.over || foreign() || !idle()) G.view = null; } C.stand = 0; C.faced = true; C.still = 0; C.goal = null;
}
// Spilleren står stille, eller går til merket sitt.
function hold(dt) { const a = G.player; G.nearCar = null; G.cool = Math.max(0, G.cool - dt); G.safe = Math.max(G.safe, 0.3); if (C.me) toward(a, C.me, dt); else { a.vx = a.vz = 0; moveBody(a, dt); } if (Math.hypot(I.x, I.y) > 0.5) { if (C.freeStick && (C.push = (C.push || 0) + dt) > 0.45) C.cancel = true; } else { C.freeStick = true; C.push = 0; } }
function toward(p, s, dt, v = 2.6) { // går pent til et merke og snur seg riktig vei
  const dx = s.x - p.x, dz = s.z - p.z, d = hyp(dx, dz); if (s.at || d < 0.05) { s.at = true; p.x = damp(p.x, s.x, 14, dt); p.z = damp(p.z, s.z, 14, dt); p.vx = p.vz = 0; if (s.h !== undefined) p.h = dampAngle(p.h, s.h, 9, dt); if (s.pose) p.pose = s.pose; p.y = damp(p.y, groundH(p.x, p.z) + (s.y || 0), 12, dt); p.grounded = true; p.vy = 0; return; }
  const k = Math.min(v, d * 6 + 0.15); p.vx = (dx / d) * k; p.vz = (dz / d) * k; if (d > 0.25) p.h = dampAngle(p.h, Math.atan2(dx, dz), 10, dt); else if (s.h !== undefined) p.h = dampAngle(p.h, s.h, 10, dt); moveBody(p, dt, 0.2); s.t = (s.t || 0) + dt; if (s.t > 2.6) s.at = true;
}
const ready = () => (!C.me || C.me.at) && (!C.spot || C.spot.at);
function* arrive(max = 3) { let t = 0; while (!ready() && t < max) { t += G.dt; yield; } }
function* pause(s, f) { for (let t = 0; t < s; t += G.dt) { f?.(t, clamp(t / s, 0, 1)); yield; } }

// ---------- Kamera ----------
const from = { p: [0, 0, 0], l: [0, 0, 0], fov: 62 }, now = { p: [0, 0, 0], l: [0, 0, 0], fov: 62 };
function put(s) { const c = G.camera; c.position.set(...s.p); c.lookAt(...s.l); if (Math.abs(c.fov - s.fov) > 0.05) { c.fov = s.fov; c.updateProjectionMatrix(); } }
function tuck(s) { // trekker kameraet inn når noe står i veien
  let k = 1; const [x, y, z] = s.p, [a, b, c] = s.l; for (let i = 3; i <= 12; i++) { const t = i / 12, u = a + (x - a) * t, v = b + (y - b) * t, w = c + (z - c) * t; if (blocked(u, w, v) || (G.inside && v > G.inside.H - 0.2) || v < groundH(u, w) + 0.12) { k = Math.max(0.2, t - 0.12); break; } } return k === 1 ? s : { p: [a + (x - a) * k, b + (y - b) * k, c + (z - c) * k], l: s.l, fov: s.fov };
}
const viewer = (real) => {
  if (!C.shot) { updateCamera(real); C.blend -= real / 0.45; if (C.blend <= 0) { G.view = null; return; } const e = smooth(C.blend), c = G.camera, d = dirOf(c); put({ p: [0, 1, 2].map((i) => c.position.getComponent(i) * (1 - e) + now.p[i] * e), l: [0, 1, 2].map((i) => (c.position.getComponent(i) + d[i] * 6) * (1 - e) + now.l[i] * e), fov: c.fov * (1 - e) + now.fov * e }); return; }
  C.shotT += real; const s = tuck(C.shot(C.shotT)); if (C.blend > 0) { C.blend -= real / 0.6; const e = smooth(1 - C.blend); for (let i = 0; i < 3; i++) { now.p[i] = from.p[i] + (s.p[i] - from.p[i]) * e; now.l[i] = from.l[i] + (s.l[i] - from.l[i]) * e; } now.fov = from.fov + (s.fov - from.fov) * e; } else { now.p = [...s.p]; now.l = [...s.l]; now.fov = s.fov; } put(now);
};
const dirOf = (c) => c.getWorldDirection(c.position.clone()).toArray();
function film(fn) { const c = G.camera; if (G.view !== viewer) { G.view = viewer; from.p = c.position.toArray(); const d = dirOf(c); from.l = from.p.map((v, i) => v + d[i] * 5); from.fov = c.fov; C.blend = 1; } C.shot = fn; C.shotT = 0; }
// Over skulderen på den som lytter, mot den som snakker. Samme side av aksen hele samtalen.
function over(who, other) {
  const d = Math.max(0.6, dist(who, other)), fx = (who.x - other.x) / d, fz = (who.z - other.z) / d, k = (who === G.player ? 1 : -1) * C.axis, X = (b, a) => [other.x - fx * b - fz * a * k, other.z - fz * b + fx * a * k]; let b = 0.95, a = 0.62; const [x, z] = X(b, a); if (blocked(x, z, 1.4)) { b = 0.3; a = 0.75; }
  return (t) => { const [u, w] = X(b - Math.min(t, 6) * 0.025, a), y = Math.max(who.y, other.y); return { p: [u, y + 1.66, w], l: [who.x + fz * 0.13 * k, who.y + 1.27, who.z - fx * 0.13 * k], fov: 44 }; };
}
const pan = (r, y, v, up = 1.2, fov = 46) => { const o = G.player, u = C.spot, mx = (o.x + u.x) / 2, mz = (o.z + u.z) / 2, c = G.camera.position, w = Math.atan2(u.x - o.x, u.z - o.z), ok = (a) => !blocked(mx + Math.sin(a) * r, mz + Math.cos(a) * r, o.y + 1.3) && !blocked(mx + Math.sin(a) * r * 0.6, mz + Math.cos(a) * r * 0.6, o.y + 1.3); let [a0, b0] = [w + 1.45, w - 1.6].sort((a, b) => Math.cos(b - Math.atan2(c.x - mx, c.z - mz)) - Math.cos(a - Math.atan2(c.x - mx, c.z - mz))); if (!ok(a0) && ok(b0)) a0 = b0; const p = pal(); return (t) => { const x = (o.x + p.x) / 2, z = (o.z + p.z) / 2, a = a0 + t * v; return { p: [x + Math.sin(a) * r, o.y + y, z + Math.cos(a) * r], l: [x, o.y + up, z], fov }; }; };

// ---------- Samtaler ----------
const hush = () => { C.voice?.stop(); C.voice = null; }, short = (name) => name[0].toLowerCase(), utter = (p, text) => { hush(); C.voice = speak(short(p.name), text); if (C.voice) p.talk = G.t + C.voice.dur; };
const lines = (T) => [...T.t, ...T.a.flatMap((a) => a[1])].map((t) => [short(t), t.slice(3)]);
const who = (t) => (t[0] === 'L' ? 'Lydia' : 'Jonas'), of = (n) => G.duo.find((p) => p.name === n);
function* say(name, text) {
  const p = of(name), q = G.duo.find((r) => r !== p); G.talking = C.talk = true; C.line = text; dialog(name, text, true); let t = 0, blip = 0, gap = 0; if (C.held && !C.film) film(over(p, q)); const quiet = /^…/.test(text) && text.length < 4; hush(); const V = quiet ? null : (C.voice = speak(short(name), text)); yield;
  while (!(t > 0.35 && (tap('next') || (V && !V.failed ? (V.ended || t > V.dur + 3) && (gap += G.dt) > 0.45 : G.car && t > 1.5 + text.length * 0.055)))) { t += G.dt; blip -= G.dt; if (!quiet && (!V || V.failed) && blip < 0 && t < text.length * 0.03) { sfx('talk'); blip = 0.09; } if (!quiet && (V && !V.failed ? !V.ended : t < text.length * 0.05) && !p.pose && !p.grip) p.talk = G.t + 0.1; if (q.actT <= 0 && Math.random() < G.dt * 0.25 && !q.pose && !q.grip) { q.act = 'nod'; q.actT = 1.1; } yield; }
}
function* ask(list) { // svarene er knapper. Replikken fra makkeren blir stående.
  let a = null; if (C.held) film(over(pal(), G.player)); dialog(pal().name, C.line, false); document.body.classList.add('svar'); yield; while (!a) { choose(list.map((q) => ({ label: q[0], fn: () => { a = q; } })), '', true); yield; } document.body.classList.remove('svar'); return a;
}
// Stiller makkeren foran spilleren i passe avstand, der det er plass.
function face(d, h) {
  const o = G.player, p = pal(), a0 = Math.atan2(p.x - o.x, p.z - o.z); let a = a0; for (const k of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.6, 3.4]) { a = a0 + k; if (okAt(o.x + Math.sin(a) * d, o.z + Math.cos(a) * d, o)) break; }
  C.me = { x: o.x, z: o.z, h: a }; C.spot = { x: o.x + Math.sin(a) * d, z: o.z + Math.cos(a) * d, h: a + Math.PI }; C.axis = Math.random() < 0.5 ? 1 : -1; const e = Math.cos(G.cam.yaw - a - 1.2) > Math.cos(G.cam.yaw - a + 1.2) ? -1 : 1; C.axis = e; if (h) p.close = o.close = true;
}
function* talk(T) {
  if (C.held) { face(1.25); yield* arrive(); G.player.gaze = pal(); pal().gaze = G.player; }
  for (const t of T.t) yield* say(who(t), t.slice(3)); const a = yield* ask(T.a); for (const t of a[1]) yield* say(who(t), t.slice(3));
  G.save.talks[T.id] = 1; C.lastTalk = T.id; C.talkT = 120; if (a[2]) warm(a[2]); writeSave();
}
const upcoming = () => { const c = ctx(); if (!C.next || G.save.talks[C.next.id] || !fits(C.next, c)) C.next = findTalk(c, G.save.talks); return C.next; };
function chat() { const T = upcoming(); C.next = null; if (T) begin(talk(T)); else { const l = SMALL[voice()][stage()].filter((t) => t !== C.small); C.small = pick(l); bubble(pal(), C.small); utter(pal(), C.small); pal().gaze = G.player; C.gazeT = 3; C.menu = null; C.faced = true; } }

// ---------- Små ting man gjør sammen ----------
const notes = (p, n = 1) => { for (let i = 0; i < n; i++) puff(p.x, p.y + 1.7, p.z, { color: pick([0xffe08a, 0xff9ad5, 0x9fe8ff]), vy: 1.1, spread: 1, life: 1.3, size: 0.13, size1: 0.03, glow: 1.6 }); };
const mid = (y, o = G.player, p = pal()) => ({ x: (o.x + p.x) / 2, y: (o.y + p.y) / 2 + y, z: (o.z + p.z) / 2 });
function* fem() {
  face(0.92); film(pan(2.5, 1.5, 0.12, 1.35)); C.film = 1; yield* arrive(); const o = G.player, p = pal(), up = (q, k, y, f) => ({ s: -1, x: q.x - Math.cos(q.h) * 0.24 + Math.sin(q.h) * f, y: q.y + y, z: q.z + Math.sin(q.h) * 0.24 + Math.cos(q.h) * f, k });
  yield* pause(0.4, (t, k) => { o.grip = [up(o, k, 1.72, 0.02)]; p.grip = [up(p, k, 1.72, 0.02)]; }); const a = [o.grip[0], p.grip[0]].map((g) => ({ ...g })), m = mid(1.62); yield* pause(0.14, (t, k) => [o, p].forEach((q, i) => { const g = a[i]; q.grip = [{ s: -1, x: g.x + (m.x - g.x) * k, y: g.y + (m.y - g.y) * k, z: g.z + (m.z - g.z) * k, k: 1 }]; }));
  sfx('klapp'); for (let i = 0; i < 14; i++) puff(m.x, m.y, m.z, { color: 0xffe08a, spread: 5, vy: 1, life: 0.4, size: 0.1, glow: 2 }); yield* pause(0.35); yield* pause(0.35, (t, k) => [o, p].forEach((q) => { q.grip[0].k = 1 - k; })); warm(1, 'fem');
}
function* klem() {
  face(0.33, true); { const a = C.me.h, e = 0.17; C.spot.x += Math.cos(a) * e; C.spot.z -= Math.sin(a) * e; } film(pan(2.3, 1.55, 0.16, 1.25, 42)); C.film = 1; yield* arrive(); const o = G.player, p = pal(), arms = (q, r, k) => { const f = { x: Math.sin(q.h), z: Math.cos(q.h) }, low = q.name === 'Jonas'; q.grip = [-1, 1].map((s) => { const y = low ? 1.12 + (s > 0 ? 0.1 : 0) : 1.36 + (s > 0 ? 0.05 : 0); return { s, x: r.x + f.x * 0.15 + Math.cos(q.h) * s * 0.11, y: q.y + y, z: r.z + f.z * 0.15 - Math.sin(q.h) * s * 0.11, k }; }); };
  const side = (q, r, e) => ({ x: r.x + Math.cos(q.h) * e, z: r.z - Math.sin(q.h) * e }); sfx('hjerte'); yield* pause(2.7, (t) => { const k = smooth(Math.min(t / 0.5, (2.7 - t) / 0.45)); arms(o, p, k); arms(p, o, k); o.gaze = p.gaze = null; if (Math.random() < G.dt * 3) puff(o.x, o.y + 1.9, o.z, { color: 0xff8ac0, vy: 0.6, spread: 0.6, life: 1.4, size: 0.1, glow: 1.4 }); }); warm(2, 'klem');
}
export const duetRadius = () => (stage() >= 4 ? 34 : 22);
function* sang() {
  const o = G.player, p = pal(), car = G.car, church = G.inside?.music === 'kirke', id = ['saints', 'grace', 'saints', 'glade'][station()] || (church ? 'grace' : G.weather === 'snow' ? 'glade' : pick(['grace', 'saints'])); C.songT = 45; G.duet = true;
  if (!car) { face(1.15); const a = C.me.h; C.me.h = a - 0.75; C.spot.h = a + Math.PI + 0.75; film(pan(3.6, 1.7, 0.1, 1.15)); C.film = 1; yield* arrive(2); } const s = duet(id, church);
  yield* pause(s, () => { for (const q of [o, p]) { if (!car) { q.act = 'sing'; q.actT = 0.2; } if (Math.random() < G.dt * 4) notes(q); } }); G.duet = false; o.shout = p.shout = 0.9; sfx('hallelujah'); C.film = 0;
  const f = G.focus, r = duetRadius() * (car ? 0.7 : 1); let n = 0; for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283, v = r * 0.95; puff(f.x, f.y + 1.4, f.z, { color: pick([0xffe08a, 0xff9ad5, 0x9fe8ff]), vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rand(0, 1.5), spread: 0.6, life: 0.95, size: 0.36, size1: 0.06, glow: 1.8 }); }
  for (const q of [...G.people]) if (q.kind !== 'duo' && !q.car && !q.hidden && dist(q, f) < r && bless(q)) n++; popup(n ? `DUETT! ${n} velsignet` : 'DUETT!', '#ffd166'); if (n > 2) addPoints(n * 5, true); warm(1, 'sang'); if (!car) yield* pause(0.8);
}
// ---------- Øyeblikk ----------
const atMoment = (c = ctx()) => MOMENTS.find((m) => !c.inside && dist(G.player, m) < m.r && Math.abs(G.player.y - groundH(m.x, m.z)) < 1.6 && c.bond >= m.min && (c.m !== 5 || m.id === 'bedehus') && (!m.when || m.when(c)));
function* moment(m) {
  const J = of('Jonas'), L = of('Lydia'); C.film = 1; document.body.classList.add('film'); const spot = (p) => (p === J ? { ...m.J } : { ...m.L }); C.me = spot(G.player); C.spot = spot(pal()); if (m.dance) J.close = L.close = true; film((t) => shotAt(m.shots[0], t)); yield* arrive(4); let i = 0, grip = 0; const c0 = { x: m.x, z: m.z };
  const hold2 = m.hands !== undefined && stage() >= 3; let t0 = 0; const each = () => {
    m.draw?.(J, L); grip = damp(grip, 1, 3, G.dt); t0 += G.dt;
    if (m.dance) { const a = t0 * 0.42, sw = Math.sin(t0 * 2.4) * 0.035, d = 0.25; for (const [q, e, s] of [[J, 1, C.me], [L, -1, C.spot]]) { const w = q === G.player ? C.me : C.spot; w.at = true; w.x = c0.x - Math.sin(a) * d * e + Math.cos(a) * sw; w.z = c0.z - Math.cos(a) * d * e - Math.sin(a) * sw; w.h = a + (e < 0 ? Math.PI : 0); } const f = { x: Math.sin(J.h), z: Math.cos(J.h) }, r = { x: Math.cos(J.h), z: -Math.sin(J.h) }, h = { x: c0.x + r.x * 0.5, y: J.y + 1.27 + sw, z: c0.z + r.z * 0.5 };
      J.grip = [{ s: 1, ...h, k: grip }, { s: -1, x: L.x + f.x * 0.13 - r.x * 0.1, y: J.y + 1.08, z: L.z + f.z * 0.13 - r.z * 0.1, k: grip }]; L.grip = [{ s: -1, ...h, k: grip }, { s: 1, x: J.x - r.x * 0.2 - f.x * 0.02, y: J.y + 1.42, z: J.z - r.z * 0.2 - f.z * 0.02, k: grip }]; J.gaze = L; L.gaze = J; if (Math.random() < G.dt * 6) puff(c0.x + rand(-3, 3), J.y + rand(0.4, 3), c0.z + rand(-3, 3), { color: 0xffe08a, vy: 0.25, spread: 0.3, life: 2.4, size: 0.07, glow: 2 }); }
    else if (hold2) clasp(J, L, grip, m.J.pose ? 0.62 : 0.86);
  };
  C.each = each; if (m.dance) { G.duet = true; duet(m.music); }
  for (const [k, name, text] of m.lines(G.save.mission)) { if (k !== i || !i) { const s = m.shots[k]; i = k; if (C.shotKey !== s) { C.shotKey = s; const a0 = s.orbit && C.shotT; film((t) => shotAt(s, s.orbit ? t + (a0 || 0) : t)); } } if (!m.dance) { const p = of(name), q = p === J ? L : J; p.gaze = k === 0 ? null : q; q.gaze = k === 0 ? null : p; } yield* say(name, text); }
  if (C.talk) { dialog(); G.talking = C.talk = false; } film((t) => shotAt(m.shots[0], 6 + t)); J.gaze = L.gaze = null; yield* pause(1.8); if (!G.save.moments[m.id]) { G.save.moments[m.id] = 1; warm(3); writeSave(); }
}
// To hender som faktisk møtes. Punktet ligger midt mellom dem i hoftehøyde.
function clasp(a, b, k, y = 0.86) { const m = mid(y, a, b), e = (a.x - b.x) * Math.cos(b.h) - (a.z - b.z) * Math.sin(b.h) > 0 ? 1 : -1, sw = Math.sin(a.phase) * 0.05 * Math.min(1, hyp(a.vx, a.vz)); m.x += Math.sin(a.h) * sw; m.z += Math.cos(a.h) * sw; const A = (b.x - a.x) * Math.cos(a.h) - (b.z - a.z) * Math.sin(a.h) > 0 ? 1 : -1; a.grip = [{ s: A, ...m, k }]; b.grip = [{ s: e, ...m, k }]; }

// ---------- Makkeren kjører ----------
function drive(p) { const c = G.car; if (!c) return; if (c.driver !== 'player') return; C.auto = { car: c, A: chauffeur(c, p, stage() > 2), name: p.name, t: 0 }; C.sub = null; C.menu = null; remark('takk', true); toast(`${pal().name} kjører`, `Til ${p.name}. Ta rattet når du vil.`, 3500); }
function stopDrive(why) { const a = C.auto; if (!a) return; C.auto = null; release(a.car); C.faced = true; C.stand = 0; if (why) remark(why, true); }
function updateDrive(dt) {
  const a = C.auto; if (!a) return; a.t += dt; if (G.car !== a.car || a.car.auto === null || G.over || foreign() || !idle() || G.sin >= 1 || a.car.hp <= 0) { stopDrive(G.car === a.car && G.sin >= 1 ? 'overta' : null); return; }
  if (I.gas || I.brake || Math.abs(I.x) > 0.35 || I.hand) { stopDrive('overta'); return; } if (tap('swap')) { stopDrive(); return; }
  if (a.A.done) { const stop = a.A.stop; stopDrive('framme'); if (!stop) { popup(`Framme: ${a.name}`, '#9dffb0'); warm(1, 'tur'); } return; } if (a.t > 12) remark('tur');
}
const goals = () => { const t = G.target || G.markers.find((m) => m.name), L = DRIVES(), q = G.save.pin; return [...(q && dist(q, G.focus) > 40 ? [{ id: 'merke', name: q.name || 'merket på kartet', x: q.x, z: q.z }] : []), ...(t && dist(t, G.focus) > 60 ? [{ id: 'mål', name: 'neste oppdrag', x: t.x, z: t.z }] : []), ...L]; };

// ---------- Knappene ----------
function options() {
  const p = pal(), s = stage(), far = dist(p, G.player), out = [];
  if (G.car) {
    if (C.sub === 'kjør') { const L = goals(), n = Math.ceil(L.length / 3), k = C.pageN % n; return [...L.slice(k * 3, k * 3 + 3).map((g) => ({ label: g.name[0].toUpperCase() + g.name.slice(1), fn: () => drive(g) })), ...(n > 1 ? [{ label: 'Andre steder', fn: () => { C.pageN++; C.menu.t = 0; } }] : [])]; }
    if (C.auto) return [{ label: 'Snakk', fn: chat }, { label: 'Ta over rattet', fn: () => stopDrive('overta') }, { label: 'Stopp her', fn: () => { C.auto.A.stop = true; C.menu = null; } }, ...song()];
    return [{ label: 'Snakk', fn: chat }, ...(G.car.hp > 0 && G.sin < 1 ? [{ label: 'Du kan kjøre', fn: () => { C.sub = 'kjør'; C.pageN = 0; C.menu.t = 0; } }] : []), ...song()];
  }
  const wait = C.wait ? { label: 'Bli med', fn: () => { C.wait = null; C.rest = null; C.menu = null; remark('bli', true); } } : { label: 'Vent her', fn: () => { rest(p); C.wait = { x: p.x, z: p.z }; C.hands = false; C.menu = null; remark('vent', true); } }; if (far > 3.2) return [{ label: 'Snakk', fn: chat }, wait];
  const m = atMoment(); if (m) out.push({ label: m.ask, fn: () => begin(moment(m)) }); out.push({ label: 'Snakk', fn: chat }); const glad = ctx().recent('seier', 25), quarrel = G.save.mission === 5, L = [];
  if (s >= 3 && !quarrel) L.push({ label: C.hands ? 'Slipp hånda' : 'Hold hånda', fn: () => { C.hands = !C.hands; C.menu = null; C.wait = null; if (C.hands) { warm(2, 'hånd'); remark('hånd', true); } } }); const five = { label: 'High five', fn: () => begin(fem()) }, hug = { label: 'Klem', fn: () => begin(klem()) };
  if (s >= 1 && !quarrel && (glad || s < 2)) L.push(five); if (s >= 2 && !quarrel) L.push(hug); if (s >= 1) L.push(...song()); if (s === 2 && !glad) L.push(five); return [...out, ...L.slice(0, 3 - out.length), wait];
}
const song = () => [{ label: 'Syng sammen', sub: C.songT > 0 ? `om ${Math.ceil(C.songT / 5) * 5} s` : '', off: C.songT > 0, fn: () => begin(sang(), { still: true }) }];
function open(why) { const T = upcoming(); warmUp([...(T ? lines(T) : SMALL[voice()][stage()].map((t) => [short(pal().name), t])), ...(atMoment()?.lines(G.save.mission).map((l) => [short(l[1]), l[2]]) || [])]); C.menu = { t: 0, why, x: G.focus.x, z: G.focus.z }; C.sub = null; C.moveT = 0; }
// Et kort trykk på makkeren (eller bilen) på skjermen. Lytteren ligger på vinduet, for styrespaken bruker samme flate.
let press = null, hit = null;
const at = (p, y) => { const v = G.camera.position.clone().set(p.x, p.y + y, p.z).project(G.camera); return v.z < 1 ? [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight] : null; };
function near(dt) { // om det er naturlig å vise knapper nå
  const o = G.player, p = pal(), car = G.car, V = car ? Math.abs(car.f || 0) : hyp(o.vx, o.vz), d = dist(o, p); C.stand = V < (car ? 0.7 : 0.25) ? C.stand + dt : 0; if (V > (car ? 4 : 1.2)) { C.faced = false; }
  if (C.inCar !== car) { C.inCar = car; C.faced = false; C.stand = 0; C.menu = null; }
  if (car && p.car !== car) return; if (!car && (o.state === 'fall' || o.state === 'up' || p.state === 'fall' || p.car)) { C.menu = null; return; } const taken = hasPrompt(); if (taken) { C.menu = null; hit = null; }
  if (hit) { const q = car ? at(car, 0.8) : at(p, 1), w = Math.max(46, innerHeight * 0.09); if (q && hyp(q[0] - hit[0], (q[1] - hit[1]) * 0.55) < w * (car ? 1.7 : 1) && d < 6) { C.menu ? (C.menu = null) : open('tap'); } hit = null; }
  if (taken) return; const reachable = car || d < 4.6; if (tap('use') && reachable) { C.menu ? (C.menu = null) : open('key'); }
  const f = G.focus, busy = !car && doors.some((q) => dist(q, f) < 3.6) && !G.inside || SIDE.some((q) => dist(q, f) < q.r + 2 && (!q.når || q.når())) || G.markers.some((q) => dist(q, f) < (q.r || 2) + 2.5);
  if (!C.menu && !C.faced && !busy) { if (car) { if (C.stand > 1.6 && !C.auto) { open('stopp'); C.faced = true; } } else { const a = Math.atan2(p.x - o.x, p.z - o.z) - o.h; if (C.stand > 0.5 && d < 2.6 && Math.cos(a) > 0.74 && Math.abs(p.y - o.y) < 1) { open('møte'); C.faced = true; } } }
  // Stedene der det er fint å stoppe
  const m = !car && d < 7 ? atMoment() : null; if (m !== C.moment) { C.moment = m; C.momentT = 0; } if (m && !G.save.moments[m.id] && !C.menu && C.momentT < 9 && C.wait === null) { if (V < 2) C.momentT += dt; choose([{ label: m.ask, sub: `med ${p.name}`, fn: () => begin(moment(m)) }]); return; }
  const M = C.menu; if (!M) return; M.t += dt; C.moveT = V > (car ? 99 : 1) ? (C.moveT || 0) + dt : 0; if (M.t > (M.why === 'stopp' ? 6 : 8) || C.moveT > 0.35 || !reachable || (car && M.why === 'stopp' && !C.sub && V > 3)) { C.menu = null; return; } choose(options(), C.sub === 'kjør' ? 'Hvor skal vi?' : p.name);
}

// ---------- Kommentarer ----------
function remark(key, now) { const R = REMARKS[key]; if (!R) return false; const m = G.save.mission; if (R.m && (m < R.m[0] || m > R.m[1])) return false; if (!now && (C.quiet > 0 || C.cd[key] > G.t || G.talking || G.prat || C.run || (!idle() && !R.work))) return false; if (dist(pal(), G.player) > 26 && !pal().car) return false; const L = R[voice()]; let t = pick(L); if (L.length > 1) while (t === C.said) t = pick(L); C.said = t; C.cd[key] = G.t + R.cd; C.quiet = idle() ? 11 : 24; bubble(pal(), t); if (!G.voice && !G.talking && !G.cut) utter(pal(), t); C.lastRemark = key; return true; }
const mark = (e) => { C.log[e] = G.t; };
function watch(dt) {
  const w = C.was, s = G.save, c = G.car, o = G.player, p = pal(); C.quiet -= dt; const big = $('big').className; if (G.over) { w.over = /dopt/.test(big) ? 'dåp' : /busted/.test(big) ? 'skriftemål' : 'kaffe'; } else if (w.over) { C.quiet = 0; C.pend = [w.over, 1.4]; w.over = null; }
  const fish = Object.values(s.side.fish).reduce((a, f) => a + f.n, 0), race = JSON.stringify(s.side.race), n = Math.floor(G.sin), nBook = s.books.length;
  if (w.init) {
    if (c && c === w.car && c.driver === 'player') { if (w.hp - c.hp > 5) { mark('krasj'); if (!C.auto) remark('krasj'); } if (Math.abs(c.f) > 34 && !C.auto) { if ((w.fastT = (w.fastT || 0) + dt) > 1.2) remark('fort'); } else w.fastT = 0; if (w.air > 0.9 && c.air === 0) { mark('seier'); remark('hopp'); } if (G.radio !== w.radio && G.radio >= 0) C.pend = [`radio${G.radio}`, 2.6]; else if (G.radio >= 0 && Math.random() < dt / 70) remark(`radio${G.radio}`); }
    if (s.blessed - w.blessed > 0) { w.many = G.t - (w.blT || -9) < 7 ? (w.many || 0) + s.blessed - w.blessed : s.blessed - w.blessed; w.blT = G.t; if (w.many > 4) { mark('seier'); remark('mange'); } else if (Math.random() < 0.4) remark('velsign'); } if (s.waffles < w.waffles && G.weapon === 1 && Math.random() < 0.3) remark('vaffel');
    if (fish > w.fish) { mark('fisk'); C.fishy = true; } if (race !== w.race) C.race = true; if (C.race && idle() && G.mode === 'play') { C.race = false; mark('seier'); C.quiet = 0; C.pend = [/"place":1/.test(race) ? 'løpgull' : 'løp', 0.6]; for (const q of G.duo) if (!q.car) q.dance = 2.2; } if (C.fishy && idle() && G.mode === 'play') { C.fishy = false; C.pend = ['fisk', 0.8]; } if (nBook > w.books) { mark('bok'); remark('bok'); }
    if (n > w.sin && n > 0) { mark('synd'); remark('synd'); } if (n === 0 && w.sin > 0 && !G.over) C.pend = ['fri', 1]; if (G.inside?.id !== w.room && G.inside) { const r = G.inside.id; C.pend = [r === 'church' ? 'kirke' : r === 'stavkirke' ? r : ['bonnpris', 'remi', 'nadesen', 'kana', 'gas'].includes(r) ? 'butikk' : '', 1.6]; } if (s.mission > w.mission) { mark('seier'); C.wait = null; if (s.mission === 5) C.hands = false; }
    if (o.state === 'fall' && w.state !== 'fall') { mark('fall'); remark('fall'); } if (C.still > 28 && Math.random() < dt / 6) remark('sove'); if (o.y < -0.75 && !G.inside && !c) remark('vann'); if (G.night > 0.7 && w.night <= 0.7) remark('natt'); if (!G.inside && dist(G.focus, PLACES.mammon) < 40) remark(s.mission < 5 ? 'tårnet' : 'tårnet2');
  }
  Object.assign(w, { init: 1, car: c, hp: c?.hp, air: c?.air || 0, radio: G.radio, blessed: s.blessed, waffles: s.waffles, fish, race, sin: n, room: G.inside?.id, state: o.state, night: G.night, books: nBook, mission: s.mission });
  if (C.pend && G.mode === 'play' && !G.over && (C.pend[1] -= dt) <= 0) { const k = C.pend[0]; C.pend = null; remark(k); } if (o.state === 'fall' && p.state !== 'fall') p.gaze = o;
}

// ---------- Hjelp fra makkeren ----------
function helpOut(dt) {
  const s = stage(), o = G.player, p = pal(), on = G.mode === 'play' && !G.over && !G.talking && !foreign(); if (!on) return; C.warnT -= dt; C.blessT -= dt; C.helpT -= dt; const d = dist(p, o), f = G.focus;
  if (s >= 1 && G.sin >= 1 && C.warnT < 0) { let v = null; for (const q of G.cars) if (q.driver === 'verge' && dist(q, f) < 60) v = q; for (const q of G.people) if (q.kind === 'verge' && !q.blessed && dist(q, f) < 26) v = q; if (v && Math.cos(Math.atan2(v.x - f.x, v.z - f.z) - G.cam.yaw) < 0.3) { C.warnT = 14; C.quiet = 0; remark('bak'); } }
  if (s >= 2 && o.state === 'fall' && d < 14 && o.grounded && o.timer > 0.35 && !G.car) { if (d < 1.9) { o.timer = 0.2; if (C.helpT < 0) { C.helpT = 20; G.hp = Math.min(100, G.hp + 15); popup(`${p.name} hjelper deg opp`, '#9dffb0'); } } }
  if (s >= 2 && G.hp < 32 && d < 5 && C.helpT < 0 && o.state !== 'fall') { C.helpT = 90; G.hp = Math.min(100, G.hp + 30); sfx('coin'); popup('+30 helse', '#9dffb0'); remark('vaffelhjelp', true); }
  if (!idle() || G.inside || p.car || C.run) return;
  if (s >= 2 && C.blessT < 0) { const q = G.people.find((r) => r.kind === 'ped' && !r.blessed && !priest(r) && r.state !== 'fall' && dist(r, p) < 5.5); if (q) { C.blessT = s >= 4 ? 14 : 26; p.h = Math.atan2(q.x - p.x, q.z - p.z); p.shout = 0.7; sfx('hallelujah', p, 0.6); for (let i = 0; i < 14; i++) puff(p.x, p.y + 1.6, p.z, { color: pick([0xffe08a, 0xff9ad5]), vx: Math.sin(p.h) * 8, vz: Math.cos(p.h) * 8, spread: 2, life: 0.6, size: 0.24, size1: 0.05, glow: 1.6 }); bless(q); C.was.blessed = G.save.blessed; remark('jeg'); } }
  if (s >= 3 && (G.save.gifts || 0) < 5) { C.bookT += dt; if (C.bookT > 420 && d < 3 && !C.wait) { const L = books.map((b, i) => i).filter((i) => !G.save.books.includes(i)); if (L.length) { C.bookT = 0; const i = L.sort((a, b) => dist(books[a], f) - dist(books[b], f))[0]; G.save.gifts = (G.save.gifts || 0) + 1; G.save.books.push(i); G.save.kr += 250; addPoints(20, true); sfx('coin'); remark('fant', true); toast(`Gullsalmebok ${G.save.books.length}/${books.length}`, `${p.name} fant den til deg`); C.was.books = G.save.books.length; writeSave(); } } }
}

// ---------- Kroppen: gange, venting og blikk ----------
const okAt = (x, z, o = G.player) => { for (const [a, b] of [[0, 0], [0.34, 0], [-0.34, 0], [0, 0.34], [0, -0.34]]) if (blocked(x + a, z + b, o.y + 0.3)) return false; const g = groundH(x, z); return g > -0.7 && Math.abs(g - o.y) < 1.4; };
const sees = (a, b, y) => { const l = dist(a, b), n = Math.ceil(l / 0.45), ux = ((b.z - a.z) / (l || 1)) * 0.3, uz = (-(b.x - a.x) / (l || 1)) * 0.3; for (let i = 1; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n; if (blocked(x + ux, z + uz, y) || blocked(x - ux, z - uz, y) || groundH(x, z) < -0.8) return false; } return true; };
function warp(p) { // henter igjen spilleren når veien er stengt eller for lang
  const o = G.player; let s = null; for (let i = C.crumbs.length - 1; i >= 0; i--) { const q = C.crumbs[i]; if (dist(q, o) > 2.4 && okAt(q.x, q.z)) { s = q; break; } } if (!s || dist(s, o) > 14) { for (const a of [Math.PI, 2.4, -2.4, 1.57, -1.57, 0]) { const x = o.x + Math.sin(G.cam.yaw + a) * 1.8, z = o.z + Math.cos(G.cam.yaw + a) * 1.8; if (okAt(x, z)) { s = { x, z }; break; } } } s ||= { x: o.x, z: o.z };
  C.warps = (C.warps || 0) + 1; Object.assign(p, { x: s.x, z: s.z, y: Math.max(groundH(s.x, s.z), o.y - 1), vx: 0, vz: 0, vy: 0, pose: null, state: 'idle', tilt: 0 }); C.stuck = 0; C.rest = null; C.goal = null; C.slotted = false; if (C.far) { C.far = false; remark('kommer'); }
}
function findRest(p) { // en benk, et sete, en vegg eller en bil å lene seg på
  const from = { x: p.x, z: p.z }, y = p.y + 0.3, taken = (s) => G.people.some((q) => q !== p && !q.car && dist(q, s) < 0.55); let b = null, bd = 6.5; const L = G.inside ? rooms[G.inside.id].seats : props.filter((q) => q.name === 'bench' && !q.down && Math.abs(q.x - p.x) < 8 && Math.abs(q.z - p.z) < 8).flatMap((q) => [-0.48, 0.48].map((e) => ({ x: q.x + e, z: q.z + 0.03, h: q.home.r || 0, bench: 1, y: 0.05 })));
  for (const s of L) { const d = dist(s, p); if (d < bd && !taken(s) && (s.bench ? sees(from, { x: s.x, z: s.z + 0.7 }, y) : d < 4)) { bd = d; b = { ...s, pose: 'sit' }; } } if (b) return b; if (doors.some((d) => dist(d, p) < 4) && !G.inside) return null;
  for (const c of G.cars) { if (c.driver || hyp(c.vx, c.vz) > 0.2 || dist(c, p) > 5) continue; const s = Math.sin(c.h), k = Math.cos(c.h), e = Math.sign((p.x - c.x) * k - (p.z - c.z) * s) || 1, w = c.T.W / 2 + 0.36, q = { x: c.x + k * e * w - s * 0.5, z: c.z - s * e * w - k * 0.5, h: Math.atan2(k * e, -s * e), pose: 'lean' }; if (okAt(q.x, q.z, p) && !taken(q) && sees(from, q, y)) return q; }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, s = Math.sin(a), k = Math.cos(a); for (let r = 0.5; r < 3.4; r += 0.1) if (blocked(p.x + s * r, p.z + k * r, p.y + 1.2)) { const wide = blocked(p.x + s * (r + 0.1) + k * 0.4, p.z + k * (r + 0.1) - s * 0.4, p.y + 1.2) && blocked(p.x + s * (r + 0.1) - k * 0.4, p.z + k * (r + 0.1) + s * 0.4, p.y + 1.2); if (wide && i % 3 === 0) { const q = { x: p.x + s * (r - 0.4), z: p.z + k * (r - 0.4), h: a + Math.PI, pose: 'lean' }; if (!doors.some((d) => dist(d, q) < 2.6) && !(G.inside && dist(q, rooms[G.inside.id].door) < 3)) return q; } break; } } return null;
}
function gazeAt(p, dt, m) { // ser på spilleren, og innimellom på noe som skjer
  C.gazeT -= dt; if (C.gazeT > 0) return; C.gazeT = rand(2, 4.5); const L = []; for (const q of G.people) if (q.kind !== 'duo' && !q.car && !q.hidden && dist(q, p) < 11) L.push(q); for (const q of G.cars) if (q.driver && q.driver !== 'player' && dist(q, p) < 22) L.push(q); p.gaze = Math.random() < (stage() > 2 ? 0.6 : stage() ? 0.45 : 0.25) && m < 8 ? G.player : L.length && Math.random() < 0.75 ? pick(L) : null;
}
function idleActs(p, dt) { // småting når de står stille
  if ((C.actT -= dt) > 0 || p.dance > 0) return; C.actT = rand(7, 13); const s = stage(), cold = G.weather === 'snow' && !G.inside, tune = station() >= 0 || G.inside?.id === 'kapernaum'; if (tune && s > 0 && Math.random() < 0.6) { p.dance = 3.2; return; } const a = cold && Math.random() < 0.6 ? 'cold' : s === 0 ? pick(['fold', 'look', 'phone']) : pick(['look', 'laugh', 'look', cold ? 'cold' : 'wave', 'fold']); p.act = a; p.actT = a === 'cold' ? 3.2 : a === 'wave' ? 1.6 : rand(2.4, 4.5);
}
const rest = (p, on) => { if (!on && C.rest) { C.rest = null; if (p.pose === 'sit') { p.pose = null; p.y = groundH(p.x, p.z); } p.actT = 0; C.restT = 0; } };
export function step(p, dt) {
  const o = G.player, V = hyp(o.vx, o.vz);
  if (C.held && C.spot) { toward(p, C.spot, dt); return; } if (C.held || (C.run && !p.car)) { p.vx = p.vz = 0; moveBody(p, dt); return; }
  if (foreign() && !G.car) { if (p.goal) { const d = dist(p, p.goal), v = d < (p.goalR || 0.4) ? 0 : p.goalSpeed || 2.4; p.vx = v ? ((p.goal.x - p.x) / d) * v : 0; p.vz = v ? ((p.goal.z - p.z) / d) * v : 0; if (v) p.h = dampAngle(p.h, Math.atan2(p.vx, p.vz), 9, dt); } else p.vx = p.vz = 0; if (p.pose !== 'sit') moveBody(p, dt); return; }
  const m = dist(p, o), car = G.car; // spor etter spilleren, så makkeren finner samme vei
  if (C.last && dist(C.last, o) > 7) { C.crumbs.length = 0; C.dir = o.h; } C.last = { x: o.x, z: o.z }; const lc = C.crumbs.at(-1); if (!lc || dist(lc, o) > 0.8) { C.crumbs.push({ x: o.x, z: o.z }); if (C.crumbs.length > 90) C.crumbs.shift(); }
  if (C.wait) { if (m > 75 || !idle() || G.over) { C.wait = null; C.far = m > 40; rest(p); } else { if (!C.rest && (C.restT = (C.restT || 0) + dt) > 1.2) { C.restT = -6; C.rest = findRest(p); if (C.rest && dist(C.rest, C.wait) > 5) C.rest = null; } settle(p, dt, m); return; } }
  if (car) { if (m > 40 || (m < 3.4 && Math.abs(car.f || 0) < 3 && m > 0)) { rest(p); p.car = car; p.pose = 'sit'; p.grip = null; return; } } else if (m > 40 || Math.abs(p.x - o.x) > 300) { warp(p); return; } if (p.y < WATER - 0.6) { if (o.y > -0.6 || m > 9) { warp(p); return; } }
  if (V > 0.4 || car) C.still = 0; else C.still += dt; if (V > 0.6) C.dir = dampAngle(C.dir, Math.atan2(o.vx, o.vz), 7, dt);
  const s = stage(), F = C.hands ? o.h : C.dir, sx = Math.cos(F), sz = -Math.sin(F), fx = Math.sin(F), fz = Math.cos(F), slot = (lat, back) => ({ x: o.x + sx * lat - fx * back, z: o.z + sz * lat - fz * back });
  if (C.rest && (V > 0.9 || dist(C.rest, o) > 8 || m > 7 || car || !idle())) rest(p);
  if (C.rest) { settle(p, dt, m); return; } if (C.still > 10 && idle() && !C.hands && !C.menu && m < 5 && s > 0 && (C.restT = (C.restT || 0) + dt) > 0.5) { C.restT = -9; C.rest = findRest(p); if (C.rest && (dist(C.rest, o) > 5 || dist(C.rest, o) < 0.7)) C.rest = null; }
  // Hvilken side: den makkeren allerede er på, så lenge det er plass der
  const now = (p.x - o.x) * sx + (p.z - o.z) * sz; if (Math.abs(now) > 0.45 && !C.hands) C.side = Math.sign(now); const run = V > 6.4, lat = C.hands ? 0.74 : run ? 1.15 : [1.05, 1.05, 1.02, 0.92, 0.9][s], back = C.hands ? 0.02 : run ? 0.9 : [2, 1.25, 0.4, 0.08, 0][s]; let g = null; C.slotT = (C.slotT || 0) - dt;
  if (V > 0.4 || C.hands || car) {
    g = car ? { x: car.x, z: car.z } : slot(C.side * lat, back); if (!car && !okAt(g.x, g.z)) { const q = slot(-C.side * lat, back); if (C.slotT < 0 && okAt(q.x, q.z)) { C.side *= -1; C.slotT = 1.5; g = q; } else { g = slot(0, 1.4); if (!okAt(g.x, g.z)) g = C.crumbs.length > 2 ? C.crumbs[C.crumbs.length - 3] : { x: o.x, z: o.z }; } } C.goal = null;
  } else if (m > 2.7 || m < 0.62 || (C.goal && !C.goal.at)) { // finn et sted å stå, litt foran og ved siden av
    if (!C.goal || dist(C.goal, o) > 2.8) { const h = o.h, a = Math.cos(h), b = -Math.sin(h), c = Math.sin(h), d = Math.cos(h), at = (l, f) => ({ x: o.x + a * l + c * f, z: o.z + b * l + d * f }), door = doors.some((q) => dist(q, o) < 2.4) || (G.inside && dist(o, rooms[G.inside.id].door) < 3); const L = (s && !door ? [[1.05, 0.7], [-1.05, 0.7]] : [[1.2, -0.8], [-1.2, -0.8]]).concat([[1.25, 0], [-1.25, 0], [0.8, -1.2], [-0.8, -1.2], [0, -1.5]]).map(([l, f]) => at(l * C.side, f)); C.goal = L.find((q) => okAt(q.x, q.z) && !G.people.some((r) => r !== p && !r.car && dist(r, q) < 0.5) && sees(o, q, o.y + 0.3)) || { x: p.x, z: p.z }; C.goal.at = false; } g = C.goal;
  }
  let vx = 0, vz = 0; if (g) {
    const dg = dist(p, g); C.los -= dt; if (C.los < 0) { C.los = 0.12; C.clear = dg < 0.8 || sees(p, g, p.y + 0.3); C.via = null; if (!C.clear) for (let i = C.crumbs.length - 1; i >= 0; i--) if (dist(C.crumbs[i], p) < 26 && sees(p, C.crumbs[i], p.y + 0.3)) { C.via = C.crumbs[i]; break; } }
    const t = C.via && dist(C.via, p) > 0.5 ? C.via : g, dx = t.x - p.x, dz = t.z - p.z, d = hyp(dx, dz), top = m > 9 ? 11 : m > 4 ? 9.4 : 8.8; if (t === g) { const k = C.hands ? 9 : 3.4, w = car ? 0 : V > 0.4 ? 0.95 : 0; vx = o.vx * w + dx * k; vz = o.vz * w + dz * k; if (V <= 0.4 && !car) { const l = hyp(vx, vz), M = m > 5 ? 5 : 2.2; if (l > M) { vx *= M / l; vz *= M / l; } } } else { vx = (dx / d) * Math.min(top, d * 5); vz = (dz / d) * Math.min(top, d * 5); }
    const l = hyp(vx, vz); if (l > top) { vx *= top / l; vz *= top / l; } if (C.goal && g === C.goal && dg < 0.22) { C.goal.at = true; vx = vz = 0; }
    if (C.dodge > 0) { C.dodge -= dt; const a = Math.atan2(vx, vz) + C.dodgeS * 1.25, v = Math.max(3, hyp(vx, vz)); vx = Math.sin(a) * v; vz = Math.cos(a) * v; }
  }
  // Ikke gå utfor brygga eller ut i fjorden
  const nx = p.x + vx * 0.12, nz = p.z + vz * 0.12; if (p.y > -0.7 && groundH(nx, nz) < Math.min(-0.72, p.y - 0.9)) vx = vz = 0;
  p.vx = damp(p.vx, vx, C.hands ? 26 : 10, dt); p.vz = damp(p.vz, vz, C.hands ? 26 : 10, dt); const v = hyp(p.vx, p.vz), x0 = p.x, z0 = p.z; if (v > 0.7 && !C.hands) p.h = dampAngle(p.h, V > 0.8 && m < 2.2 ? Math.atan2(p.vx + o.vx, p.vz + o.vz) : Math.atan2(p.vx, p.vz), 9, dt); else if (C.hands && m < 1.4) p.h = dampAngle(p.h, o.h, 9, dt); else if (m < 7 && C.still < 14 && v < 0.4) { const a = Math.atan2(o.x - p.x, o.z - p.z); if (Math.abs(Math.sin((p.h - a) / 2)) > (s ? 0.3 : 0.5)) p.h = dampAngle(p.h, a, 4, dt); }
  moveBody(p, dt); if (C.hands && V > 0.3) p.phase = o.phase; if (hyp(vx, vz) > 1.2 && hyp(p.x - x0, p.z - z0) < hyp(vx, vz) * dt * 0.3) { C.stuck += dt; if (C.stuck > 0.4 && C.dodge <= 0) { C.dodge = 0.55; C.dodgeS = Math.random() < 0.5 ? 1 : -1; } } else C.stuck = Math.max(0, C.stuck - dt * 0.4); if (C.stuck > 2.2 && m > 3.4) warp(p);
  if (o.vy > 5 && p.grounded && s >= 2 && m < 4 && V > 2) { p.vy = 7; p.grounded = false; } // hopper med
  gazeAt(p, dt, m); if (v < 0.3 && C.still > 4 && !C.hands) idleActs(p, dt);
}
function settle(p, dt, m) { // sitter, lener seg eller bare står og venter
  const r = C.rest; if (r) { const d = dist(p, r); if (!r.at && d > 0.1) { const v = Math.min(2, d * 4 + 0.3); p.vx = ((r.x - p.x) / d) * v; p.vz = ((r.z - p.z) / d) * v; p.h = dampAngle(p.h, d < 0.4 ? r.h : Math.atan2(p.vx, p.vz), 9, dt); if (r.pose === 'sit' && d < 0.9) { p.x += p.vx * dt; p.z += p.vz * dt; p.phase += v * dt * 5; } else moveBody(p, dt); r.t = (r.t || 0) + dt; if (r.t > 6) { rest(p); C.restT = -15; } return; } r.at = true; p.vx = p.vz = 0; p.h = dampAngle(p.h, r.h, 8, dt); if (r.pose === 'sit') { p.pose = 'sit'; p.x = damp(p.x, r.x, 10, dt); p.z = damp(p.z, r.z, 10, dt); p.y = groundH(p.x, p.z) + (r.y || 0); p.grounded = true; if ((C.actT -= dt) < 0) { C.actT = rand(6, 12); if (G.weather === 'snow' && !G.inside) { p.act = 'cold'; p.actT = 3; } } } else { p.act = 'lean'; p.actT = 0.3; } gazeAt(p, dt, m); return; }
  p.vx = damp(p.vx, 0, 10, dt); p.vz = damp(p.vz, 0, 10, dt); moveBody(p, dt); gazeAt(p, dt, m); idleActs(p, dt);
}
function handsOn(dt) { // hånd i hånd. Hendene slipper når noen løper, og finner hverandre igjen etterpå.
  const o = G.player, p = pal(); if (C.hands && (G.car || stage() < 3 || !idle() || G.over)) C.hands = false; const d = dist(o, p), on = C.hands && !C.run && !p.car && d < 1.12 && d > 0.4 && !I.run && o.state !== 'fall' && p.state !== 'fall' && o.grounded && Math.abs(o.y - p.y) < 0.5 && !(o.aim > 0) && !(o.shout > 0); C.grip = damp(C.grip, on ? 1 : 0, on ? 6 : 14, dt); G.stroll = C.hands && !I.run; if (C.run) return; if (C.grip > 0.02) { clasp(o, p, C.grip); if (on && C.still > 1) o.gaze = p; else o.gaze = null; } else if (o.grip || p.grip) o.grip = p.grip = o.gaze = null;
}

// ---------- Oppstart og hvert bilde ----------
export function initCompanion() {
  G.partnerStep = step; initMoments();
  addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; press = e.touches.length === 1 && t.target?.id === 'game' ? { x: t.clientX, y: t.clientY, t: performance.now() } : null; }, { passive: true });
  addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (press && performance.now() - press.t < 280 && hyp(t.clientX - press.x, t.clientY - press.y) < 14) hit = [press.x, press.y]; press = null; }, { passive: true });
}
export function updateCompanion(dt) { // kalles sist, så andre knapper går foran (hasPrompt)
  const p = pal(), o = G.player; if (!p) return; if (C.who !== G.active) { C.who = G.active; if (C.run) finish(); G.duo.forEach((q) => { q.gaze = q.grip = null; q.actT = 0; if (!q.car) { if (q.pose === 'sit') q.y = groundH(q.x, q.z); q.pose = null; } }); C.rest = C.wait = C.menu = C.goal = null; C.hands = false; C.was = {}; }
  if (G.car) C.still = 0; C.songT -= dt; C.talkT -= dt; watch(dt); helpOut(dt); updateDrive(dt);
  if (C.run) {
    const lost = G.over || G.mode !== 'play' || !idle() || foreign() || (C.held && G.hold !== hold) || (C.talk && !G.talking) || C.cancel || o.state === 'fall' || (!C.held && !G.car); if (lost) { const c = C.cancel; finish(); if (c) popup('Vi tar det siden', '#cdbfe0'); } else { C.each?.(); try { if (C.run.next().done) finish(); } catch (e) { finish(); throw e; } }
  } else if (G.view === viewer && foreign()) G.view = null;
  if (free()) { near(dt); if (C.talkT < 0 && !C.menu && !hasPrompt() && C.still > 5 && C.still < 20 && !p.car && dist(p, o) < 4 && stage() > 0) { const T = findTalk(ctx(), G.save.talks); C.talkT = 150; if (T) { remark('du', true); open('møte'); } } } else { C.menu = null; C.stand = 0; hit = null; }
  if (C.shotKey?.star === undefined) heaven(0); handsOn(dt); const e = $('bond'); C.showT -= dt; const on = C.showT > 0 && !document.body.classList.contains('film'); e.classList.toggle('on', on); if (on && e.dataset.b !== String(G.save.bond)) { e.dataset.b = G.save.bond; e.firstChild.textContent = hearts(); e.lastChild.textContent = `${p.name}: ${STAGES[stageOf(G.save.bond)]}`; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
}
