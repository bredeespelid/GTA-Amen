// Vaffelrush på Torget: legg riktig pålegg på vaffelen før kunden går lei.
import * as THREE from 'three';
import { G, clamp, lerp, pick, rand, dist, writeSave } from './util.js';
import { signTex, puff } from './gfx.js';
import { ting3d } from './roomkit.js';
import { addBoxCollider, groundH } from './world.js';
import { makePerson, removePerson, randomLook, LOOKS, addPoints } from './people.js';
import { bubble, big, toast } from './hud.js';
import { sfx } from './audio.js';
import { $, addSpot, board, nok, offer, runSide, seat } from './side.js';

const X = -18, Z = 37, SHIFT = 90, MAXLOST = 3;
export const TOPPINGS = [['Syltetøy', 'syltetøy'], ['Brunost', 'brunost'], ['Rømme', 'rømme'], ['Smør', 'smør'], ['Sukker', 'sukker']];
const SLOT = [0, 1, 2, 3, 4].map((i) => ({ x: X - 1.75 - i * 1.5, z: Z + 0.2 - i * 0.75 }));
export const waffle = { get state() { return S; }, toggle, serve, spot: null };
let S = null;

// ---------- Bestillinger ----------
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} og ${a.at(-1)}`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const ALL = [0, 1, 2, 3, 4];
function order(t) { // t: hvor langt ut i vakten, 0 til 1
  const last = S.last, r = Math.random();
  if (t > 0.3 && r < 0.27) {
    const no = pick(ALL), kinds = [{ want: ALL, text: 'Alt du har! Det er jo jul.' }, { want: [], text: 'Helt naken vaffel, takk. Jeg er purist.' }, { want: ALL.filter((k) => k !== no), text: `Alt, unntatt ${TOPPINGS[no][1]}.` }];
    if (last) kinds.push({ same: true, want: [], text: 'Det samme som forrige kunde!' }, { same: true, want: [], text: 'Jeg tar det hun foran meg tok.' });
    return { ...pick(kinds), riddle: true };
  }
  const n = clamp(1 + Math.floor(Math.random() * (1.4 + t * 2.4)), 1, 4), want = ALL.slice().sort(() => Math.random() - 0.5).slice(0, n).sort(), names = list(want.map((k) => TOPPINGS[k][1]));
  return { want, text: pick([`${cap(names)}, takk!`, `En med ${names}.`, `${cap(names)}. Vær så snill.`]) };
}
const HAPPY = ['Himmelsk!', 'Nydelig, takk!', 'Amen til den vaffelen!', 'Sprø i kantene! Halleluja!', 'Denne deler jeg ikke med noen.', 'Bedre enn på dugnaden!'], WRONG = ['Det var ikke det jeg ba om …', 'Interessant tolkning.', 'Nesten! Prøv igjen, vennen.'], GONE = ['Jeg går til pølsebua.', 'Bussen min går nå.', 'Jeg kommer igjen til påske.'];

// ---------- Tegning av vafler ----------
function topping(g, k, x, y, r) {
  g.save(); g.translate(x, y); const s = r / 20; g.scale(s, s); g.lineWidth = 2; g.lineJoin = 'round';
  if (k === 0) { g.fillStyle = '#c4122f'; g.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * 6.283, q = 17 + Math.sin(a * 4) * 2.6; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.fillStyle = '#ff7f90'; g.beginPath(); g.ellipse(-6, -7, 5, 3, -0.6, 0, 7); g.fill(); g.fillStyle = '#7a0a1c'; for (const [a, b] of [[4, 5], [8, -4], [-3, 8]]) { g.beginPath(); g.arc(a, b, 1.7, 0, 7); g.fill(); } }
  if (k === 1) { for (const [a, b, q] of [[-3, -5, -0.25], [3, 6, 0.2]]) { g.save(); g.translate(a, b); g.rotate(q); g.fillStyle = '#7d4218'; g.strokeStyle = '#4c260b'; g.beginPath(); g.roundRect(-16, -7, 32, 14, 3); g.fill(); g.stroke(); g.fillStyle = '#a8642c'; g.fillRect(-12, -4, 20, 3); g.restore(); } }
  if (k === 2) { g.fillStyle = '#fff'; g.strokeStyle = '#b9c0cf'; for (const [a, b, q] of [[0, 6, 14], [-2, -2, 10], [1, -9, 5.5]]) { g.beginPath(); g.arc(a, b, q, 0, 7); g.fill(); g.stroke(); } }
  if (k === 3) { g.fillStyle = '#ffd93b'; g.strokeStyle = '#c99700'; g.beginPath(); g.moveTo(-14, -5); g.lineTo(2, -12); g.lineTo(15, -4); g.lineTo(15, 6); g.lineTo(-1, 13); g.lineTo(-14, 5); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-14, -5); g.lineTo(-1, 3); g.lineTo(15, -4); g.moveTo(-1, 3); g.lineTo(-1, 13); g.stroke(); }
  if (k === 4) { g.fillStyle = '#fff'; g.strokeStyle = '#7f8db0'; g.lineWidth = 1.6; for (const [a, b] of [[-11, -8], [0, -13], [11, -7], [-6, 1], [7, 2], [-12, 10], [1, 11], [13, 11]]) { g.beginPath(); g.rect(a - 3.2, b - 3.2, 6.4, 6.4); g.fill(); g.stroke(); } }
  g.restore();
}
export function drawWaffle(cv, tops, mystery) {
  const g = cv.getContext('2d'), W = cv.width, c = W / 2, R = W * 0.47; g.clearRect(0, 0, W, W); g.fillStyle = '#efe9f7'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill(); g.strokeStyle = '#b9a9d4'; g.lineWidth = W * 0.02; g.stroke(); if (!tops) return;
  for (let k = 0; k < 5; k++) { g.save(); g.translate(c, c); g.rotate((k / 5) * 6.283); g.fillStyle = '#dc9d42'; g.strokeStyle = '#94591b'; g.lineWidth = W * 0.015; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-R * 0.72, -R * 0.42, -R * 0.42, -R * 1.02, 0, -R * 0.7); g.bezierCurveTo(R * 0.42, -R * 1.02, R * 0.72, -R * 0.42, 0, 0); g.fill(); g.stroke(); g.clip(); g.strokeStyle = 'rgba(125,70,20,.55)'; g.beginPath(); for (let i = -3; i < 4; i++) { g.moveTo(i * R * 0.17, 0); g.lineTo(i * R * 0.17, -R); g.moveTo(-R, i * R * 0.17 - R * 0.45); g.lineTo(R, i * R * 0.17 - R * 0.45); } g.stroke(); g.restore(); }
  if (mystery) { g.fillStyle = '#241637'; g.beginPath(); g.arc(c, c, R * 0.42, 0, 7); g.fill(); g.fillStyle = '#ffe08a'; g.font = `${W * 0.32}px Anton`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', c, c + W * 0.02); return; }
  for (const k of tops) { const a = (k / 5) * 6.283; topping(g, k, c + Math.sin(a) * R * 0.53, c - Math.cos(a) * R * 0.53, R * 0.3); }
}

// ---------- Boden ----------
export function initStall() {
  const y = 0.15, bod = ting3d((o, k) => { // o: a langs disken mot −z, b ut mot kundene er −x
    o = k.at(0, 0, 3); const { mix } = k, tre = 0x8a5a36;
    o.m('gtre').box(0, 0, 0, 4.6, 0.08, 0.86, mix(tre, 0, 0.45)).box(0, 0.08, 0, 4.56, 0.97, 0.82, tre); for (let i = 0; i < 12; i++) o.m('gtre').box((i - 5.5) * 0.375, 0.12, 0.42, 0.355, 0.88, 0.035, i % 2 ? 0xffc04d : 0xd8336f); o.box(0, 0.1, 0.44, 4.62, 0.09, 0.05, 0xfff2d8).box(0, 0.94, 0.44, 4.62, 0.1, 0.05, 0xfff2d8).m('tre').box(0, 1.05, 0, 4.8, 0.07, 1.1, 0xf0dcb4);
    for (const a of [-2.3, 2.3]) { for (const b of [0.45, -2.3]) o.m('gtre').box(a, 0, b, 0.1, 2.75, 0.1, 0xfff6e8).box(a, 0, b, 0.15, 0.12, 0.15, 0xd8336f); o.box(a, 2.68, -0.92, 0.09, 0.1, 2.9, 0xfff6e8); } for (const b of [0.45, -2.3]) o.box(0, 2.68, b, 4.7, 0.1, 0.09, 0xfff6e8);
    // Stripete duk på taket, med bølgekant
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a0 = -2.62 + i * 0.524, c = i % 2 ? 0xfff2e4 : 0xd8336f, R0 = (a, v) => [a, 3.65 - v * 0.9 - Math.sin(v * Math.PI) * 0.05, -0.92 + s * v * 1.75]; o.m('stoff').nett((u, v) => R0(a0 + u * 0.524, v), 2, 5, c, { snu: s > 0 }).nett((u, v) => { const q = R0(a0 + u * 0.524, v); q[1] -= 0.012; return q; }, 2, 5, mix(c, 0, 0.25), { snu: s < 0 }); for (const e of [0, 1]) o.nett((u, v) => { const q = R0(a0 + u * 0.524, 1); return [q[0], q[1] - v * (0.12 + 0.13 * Math.sin(u * Math.PI)), q[2] + s * e * 0.006]; }, 6, 1, e ? c : mix(c, 0, 0.25), { snu: (s > 0) === (e > 0) }); }
    for (const a of [-2.6, 2.6]) for (const e of [-1, 1]) o.nett((u, v) => [a + e * 0.004, 2.75 + (0.9 - Math.abs(u - 0.5) * 1.8) * v, -0.92 + (u - 0.5) * 3.5], 8, 1, 0xd8336f, { snu: e * 1 > 0 }); o.m('gtre').box(0, 3.62, -0.92, 5.3, 0.06, 0.08, 0xfff6e8);
    k.lenke(o, 23, (i) => [-2.3 + i * 0.21, 2.62 - Math.abs(Math.sin((i / 22) * Math.PI * 3)) * 0.16, 0.53], [0xffd166, 0xff7ab0, 0x7cd8ff, 0x9df58a]);
    for (const q of [-1.2, 1.2]) o.m('jern').ror([[q, 3.5, -0.92], [q, 2.72, -0.7]], 0.01, 0x222222, 4).drei(q, 2.5, -0.7, [[0.17, 0], [0.13, 0.12], [0.04, 0.2], [0, 0.22]], 0xd8336f, 14).lysdrei(q, 2.44, -0.7, [[0.001, 0], [0.06, 0.03], [0.07, 0.08], [0.03, 0.14]], 0xffe2a8, 10);
    // Disken: to jern, vafler på fat, og pålegget
    const t = 1.12; k.vaffeljern(o, 1.85, t, 0.0); k.vaffeljern(o, 1.38, t, -0.05); o.m('porselen').drei(0.95, t, 0.1, [[0.1, 0], [0.17, 0.02], [0.175, 0.026], [0, 0.018]], 0xf6f4ee, 22, { lett: 1 }); for (let i = 0; i < 5; i++) o.skra(0.95, 0.1, i * 0.7, (q) => { for (let h = 0; h < 5; h++) { const v = h * 1.2566; q.m('kake').pute(Math.sin(v) * 0.075, t + 0.02 + i * 0.018, Math.cos(v) * 0.075, 0.1, 0.02, 0.1, i % 2 ? 0xdc9d42 : 0xcf8e36, { m: 3, n: 3 }); } });
    const glass = (a, c, r = 0.075) => o.m('glass').drei(a, t, 0.05, [[r * 0.9, 0], [r, 0.02], [r, 0.15], [r * 0.85, 0.18], [r * 0.86, 0.2]], c, 18).m('stoff').drei(a, t + 0.195, 0.05, [[r * 1.15, -0.02], [r * 0.95, 0.012], [0, 0.02]], 0xf6f0e0, 18, { lett: 1 }).m('papir').box(a, t + 0.05, 0.05 + r, 0.08, 0.06, 0.004, 0xfff6e0);
    glass(0.62, 0xb01028); glass(0.44, 0xb01028); o.m('tre').box(0.12, t, 0.02, 0.36, 0.02, 0.24, 0xc49a64).m('kake').box(0.08, t + 0.02, 0.02, 0.2, 0.12, 0.13, 0x8a4c1e).m('metall').skra(0.25, 0.06, 0.4, (q) => q.box(0, t + 0.022, 0, 0.04, 0.008, 0.16, 0xc8ccd0)).m('tre').drei(0.27, t + 0.02, 0.13, [[0.012, 0], [0.012, 0.09]], 0x4a2f1c, 8);
    o.m('porselen').drei(-1.35, t, 0.04, [[0.09, 0], [0.13, 0.05], [0.155, 0.13], [0.16, 0.15], [0.148, 0.15], [0.135, 0.11]], 0xdfe8f4, 22).m('malt').drei(-1.35, t + 0.105, 0.04, [[0.138, 0], [0.09, 0.03], [0.05, 0.05], [0.012, 0.085], [0, 0.09]], 0xffffff, 18, { lett: 1 }).m('krom').ror([[-1.29, t + 0.12, 0.06], [-1.2, t + 0.24, 0.1]], 0.007, 0xd0d4d8, 6); o.m('porselen').box(-1.75, t, 0.04, 0.3, 0.018, 0.18, 0xf6f4ee).m('plast').box(-1.75, t + 0.018, 0.04, 0.22, 0.07, 0.11, 0xffd94a, { r: 0.012 }); o.m('porselen').drei(-2.05, t, 0.04, [[0.07, 0], [0.085, 0.05], [0.08, 0.12], [0.06, 0.15]], 0xf6f4ee, 16).m('krom').drei(-2.05, t + 0.15, 0.04, [[0.062, 0], [0.05, 0.03], [0, 0.04]], 0xc8ccd0, 14, { lett: 1 });
    for (let i = 0; i < 6; i++) o.m('papir').drei(-0.45, t + i * 0.012, 0.05, [[0.09, 0], [0.12, 0.012]], i % 2 ? 0xffffff : 0xf0e8d8, 18, { lett: 1 }); for (let i = 0; i < 5; i++) o.m('papir').drei(-0.82, t + i * 0.03, 0.05, [[0.032, 0], [0.043, 0.09]], 0xd8336f, 14);
    o.m('lakk').box(1.6, 0, -1.95, 0.9, 1.7, 0.6, 0xf0f0ec).m('krom').box(1.24, 0.9, -1.64, 0.03, 0.5, 0.03, 0xc8ccd0); for (let i = 0; i < 3; i++) o.m('gtre').box(-1.5, i * 0.3, -1.9, 0.7, 0.28, 0.5, [0xb08450, 0x9a7040, 0xc49a64][i]);
  }); bod.position.set(X, y, Z); G.scene.add(bod);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.8), new THREE.MeshBasicMaterial({ map: signTex('VAFFELRUSH', '', '#241637', '#ffe08a', 1024, 178) })); sign.rotation.y = -Math.PI / 2; sign.position.set(X - 0.62, y + 3.02, Z); G.scene.add(sign);
  addBoxCollider(X, Z, 1, 4.7, 1.25);
  waffle.spot = addSpot({ x: X - 2.4, z: Z, r: 2.2, up: 4.6, icon: '🧇', color: '#d98a1f', name: 'Vaffelrush', ask: 'Ta en vakt i vaffelboden', open });
  TOPPINGS.forEach(([n], k) => { const b = document.createElement('button'), c = document.createElement('canvas'), i = document.createElement('i'), s = document.createElement('span'); c.width = c.height = 72; topping(c.getContext('2d'), k, 36, 36, 32); i.textContent = k + 1; s.textContent = n; b.append(c, s, i); b.onpointerdown = (e) => { e.preventDefault(); toggle(k); }; $('stops').append(b); });
  $('sserve').onpointerdown = (e) => { e.preventDefault(); serve(); };
  addEventListener('keydown', (e) => { if (!S || S.over || G.mode !== 'play' || e.repeat) return; const k = /^(Digit|Numpad)([1-5])$/.exec(e.code); if (k) toggle(k[2] - 1); else if (['Space', 'KeyE', 'Enter'].includes(e.code)) { e.preventDefault(); serve(); } });
}
function open() {
  const b = G.save.side.waffle; offer({ name: 'Vaffelrush', sub: 'Køen er lang, og alle er sultne', desc: `Halvannet minutt bak disken på Torget. Legg på det kunden vil ha, og server før tålmodigheten tar slutt. ${G.touch ? 'Trykk på pålegget, så «Server».' : 'Tastene 1–5 for pålegg, mellomrom for å servere.'} Går ${MAXLOST} kunder, stenger boden.`, reward: `8–25 kr per vaffel, mer for flere riktige på rad${b.best ? `. Rekord: ${nok(b.best)}` : ''}`, yes: start });
}
function start() {
  S = { t: 0, kr: 0, n: 0, lost: 0, combo: 0, best: 0, queue: [], gone: [], tops: new Set(), next: 0, over: false, last: null }; const me = S;
  runSide('Vaffelrush', play(), {
    stop() { for (const p of [...me.queue, ...me.gone]) removePerson(p); S = null; const p = G.player; if (!G.over && !G.inside && Math.hypot(p.x - X, p.z - Z) < 4) { p.x = X - 2.2; p.z = Z; G.cam.yaw = p.h = Math.PI / 2; const q = G.duo[1 - G.active]; q.x = p.x; q.z = Z + 1.4; } },
    done() { result(me); }, fail(why) { const kr = pay(me); toast('Vaffelrush avsluttet', `${why === 'Avbrutt' ? 'Du hengte fra deg forkleet' : why}. ${kr ? `+${nok(kr)}` : ''}`, 3000); },
  });
}
const pay = (s) => { const kr = Math.min(1000, Math.round(s.kr)), w = G.save.side.waffle; G.save.kr += kr; w.served += s.n; const rec = kr > w.best; if (rec) w.best = kr; if (s.n) addPoints(Math.min(40, s.n), true); writeSave(); s.rec = rec; return kr; };
function result(s) {
  const old = G.save.side.waffle.best, kr = pay(s); sfx(s.n > 9 ? 'win' : 'coin');
  board({ title: s.lost >= MAXLOST ? 'Køen gikk til pølsebua' : s.n > 27 ? 'Vaffelapostel!' : s.n > 17 ? 'Mett menighet!' : s.n > 9 ? 'Godt stekt!' : 'Litt svidd, men med kjærlighet', sub: s.rec && old ? 'Ny rekord på Torget!' : 'Forkleet er brettet, jernet er varmt', rows: [['Vafler servert', `Til sammen ${G.save.side.waffle.served} gjennom tidene`, String(s.n)], ['Lengste rekke', 'Riktige på rad', String(s.best)], ['Gikk sultne hjem', 'De er tilgitt. Du også.', String(s.lost)], ['Lønn', `Rekord: ${nok(G.save.side.waffle.best)}`, `+${nok(kr)}`]], again: start });
}

// ---------- Selve vakten ----------
const patience = () => lerp(14, 7, clamp(S.t / SHIFT, 0, 1)) * (G.kind ? 1.4 : 1);
function arrive() {
  const i = S.queue.length, p = makePerson('mission', X - 5 + rand(-1, 1), Z + (Math.random() < 0.5 ? -9 : 9), Math.random() < 0.05 ? { ...LOOKS.verge } : randomLook()); p.state = p.base = 'idle'; p.face = true; p.goalSpeed = 4.2; p.goalR = 0.35; p.goal = SLOT[i]; p.o = order(S.t / SHIFT); S.queue.push(p);
}
function advance() { S.queue.forEach((p, i) => (p.goal = SLOT[i])); const p = S.queue[0]; if (!p) return; p.max = p.left = patience(); if (p.o.same) p.o.want = S.last || []; }
function leave(p, happy) { S.queue.splice(S.queue.indexOf(p), 1); p.face = false; p.goal = { x: X - 6, z: Z + (Math.random() < 0.5 ? -12 : 12) }; p.goalR = 0.8; p.goalSpeed = happy ? 2.6 : 3.6; p.ttl = 6; S.gone.push(p); advance(); }
const feed = (t, c) => { const e = $('sfeed'); e.textContent = t; e.style.color = c; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; };
export function toggle(k) { if (!S || S.over) return; S.tops.has(k) ? S.tops.delete(k) : S.tops.add(k); sfx('ui'); drawMine(); }
export function serve() {
  const p = S?.queue[0]; if (!p || S.over || S.t <= 0) return; const got = [...S.tops].sort(), ok = got.join() === p.o.want.join(); G.player.aim = 0.35;
  if (ok) {
    S.combo++; S.best = Math.max(S.best, S.combo); S.n++; const fast = p.left / p.max > 0.6, kr = (1.6 + got.length * 0.55 + (p.o.riddle ? 1 : 0) + (fast ? 1 : 0)) * (1 + Math.min(S.combo, 10) * 0.05) * 4; S.kr += kr; S.last = got; p.dance = 1; bubble(p, pick(HAPPY)); sfx('coin'); feed(`${fast ? 'Kjapt! ' : ''}+${Math.round(kr)} kr${S.combo > 2 ? `  ${S.combo} på rad!` : ''}`, '#a9f0b0'); if (S.combo % 10 === 0) sfx('hallelujah', null, 0.5);
    for (let i = 0; i < 8; i++) puff(X - 1, 1.6, Z + 0.2, { color: pick([0xffe08a, 0xffa8d8]), vy: 2, spread: 2, life: 0.6, size: 0.12, glow: 1.6 }); leave(p, true);
  } else { S.combo = 0; p.left -= p.max * 0.22; bubble(p, pick(WRONG)); sfx('bonk'); feed('Feil pålegg!', '#ffb0a8'); }
  S.tops.clear(); drawMine();
}
function drawMine() { drawWaffle($('smine'), [...S.tops]); [...$('stops').children].forEach((b, k) => b.classList.toggle('sel', S.tops.has(k))); }
function view() { const c = G.camera, tall = innerHeight > innerWidth; c.position.set(X + (tall ? 3.4 : 2.9), 2.55, Z - 0.9); c.lookAt(X - 4, 0.95, Z - (tall ? 0.9 : 0.6)); if (c.fov !== 58) { c.fov = 58; c.updateProjectionMatrix(); } G.cam.yaw = -Math.PI / 2; }
let shown = null;
function hud() {
  const p = S.queue[0], left = Math.max(0, SHIFT - S.t); $('stime').textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; $('skr').textContent = nok(Math.round(S.kr)); $('slost').textContent = '♥'.repeat(MAXLOST - S.lost) + '♡'.repeat(S.lost);
  if (p !== shown) { shown = p; $('swish').classList.toggle('wait', !p); if (p) { $('swho').textContent = S.queue.length > 1 ? `${S.queue.length - 1} til i køen` : 'Køen er kort'; $('stext').textContent = p.o.text; drawWaffle($('swant'), p.o.want, p.o.riddle); } else { $('swho').textContent = ''; $('stext').textContent = 'Neste, vær så god!'; drawWaffle($('swant'), null); } }
  if (p) $('swho').textContent = S.queue.length > 1 ? `${S.queue.length - 1} til i køen` : 'Køen er kort'; const f = p ? clamp(p.left / p.max, 0, 1) : 0; $('spat').style.width = f * 100 + '%'; $('spat').classList.toggle('low', f < 0.35);
}
function* play() {
  shown = null; seat({ x: X + 1.25, z: Z + 0.75, y: groundH(X + 1.25, Z), h: -Math.PI / 2, pal: { x: X + 1.3, z: Z + 2 } }, view, true); $('stall').hidden = false; $('sserve').textContent = G.touch ? 'Server' : 'Server [mellomrom]'; drawMine(); drawWaffle($('swant'), null); $('stext').textContent = 'Gjør deg klar. Her kommer de!'; $('swho').textContent = ''; $('sfeed').textContent = '';
  for (let i = 0; i < 3; i++) arrive(); let w = 2.2; while ((w -= G.dt) > 0) { hudIdle(); yield; } advance(); sfx('bell');
  while (S.t < SHIFT && S.lost < MAXLOST) {
    S.t += G.dt; S.next -= G.dt; if (S.queue.length < 5 && (S.next <= 0 || S.queue.length < 2)) { S.next = lerp(4.5, 2.4, S.t / SHIFT); arrive(); if (S.queue.length === 1) advance(); }
    const p = S.queue[0]; if (p && dist(p, SLOT[0]) < 3) p.left -= G.dt; if (p && p.left <= 0) { S.lost++; S.combo = 0; bubble(p, pick(GONE)); sfx('fail'); feed('En kunde ga opp', '#ffb0a8'); leave(p, false); S.tops.clear(); drawMine(); }
    sweep(); hud(); yield;
  }
  S.over = true; hud(); $('stall').hidden = true; big(S.lost >= MAXLOST ? 'STENGT' : 'VAKTA ER OVER', S.lost >= MAXLOST ? 'Køen har gått videre' : 'Bra jobba!', 'pass'); sfx('bell'); for (const p of [...S.queue]) leave(p, true); w = 1.8; while ((w -= G.dt) > 0) { sweep(); yield; }
}
const hudIdle = () => { $('stime').textContent = '1:30'; $('skr').textContent = nok(0); $('slost').textContent = '♥'.repeat(MAXLOST); };
function sweep() { for (const p of [...S.gone]) if ((p.ttl -= G.dt) < 0 || (p.goal && dist(p, p.goal) < 1)) { removePerson(p); S.gone.splice(S.gone.indexOf(p), 1); } }
