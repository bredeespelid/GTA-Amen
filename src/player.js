import { stat } from './stats.js';
import * as THREE from 'three';
import { honk } from './garage.js';
import { G, clamp, wrap, damp, dampAngle, dist, rand, pick, hellig } from './util.js';
import { I, tap } from './input.js';
import { groundH, collide, blocked, WATER, PLACES, ISLE } from './world.js';
import { moveBody, bless, knock, makePerson, setSin, LOOKS, line, drawBall, drawBox, adopt, addPoints } from './people.js';
import { lysKule, lysTreff } from './hellig.js';
import { flames, nearestCar, splash } from './cars.js';
import { puff } from './gfx.js';
import { popup, bubble, toast, big, bigOff, prompt, WEAPONS } from './hud.js';
import { sfx, setStation, STATIONS, station } from './audio.js';

export const shots = [];
export function initPlayer() {
  for (const [k, n] of [['jonas', 'Jonas'], ['lydia', 'Lydia']]) { const p = makePerson('duo', PLACES.home.x + (k === 'lydia' ? 1.5 : 0), PLACES.home.z, LOOKS[k]); p.name = n; p.state = p.base = 'idle'; p.h = Math.PI; G.duo.push(p); }
  Object.assign(G, { hp: 100, weapon: 0, water100: 100, cool: 0, safe: 0, over: null, radio: 0, evading: false });
}

// ---------- Hendelser ----------
G.hurt = (n) => { if (G.safe > 0 || G.over || n <= 0) return; if (G.kind) n *= 0.4; n /= 1 + stat('mot') * 0.06; const arm = Math.min(G.save.armor || 0, n); if (arm) { G.save.armor -= arm; n -= arm; if (G.save.armor <= 0) popup('Rustningen er brukt opp', '#9ad8ff'); } G.hp -= n; G.hurtT = 6; G.cam.shake = Math.max(G.cam.shake, 0.3); document.body.classList.add('hurt'); setTimeout(() => document.body.classList.remove('hurt'), 180); if (G.hp <= 0) { G.hp = 0; const work = G.mission >= 0 && G.mission !== null; over(G.kind ? 'TID FOR KIRKEKAFFE' : 'HVIL I FRED', G.kind ? 'Du trenger en vaffel og en stol' : 'en liten stund, bare', 'rest', () => { respawn(PLACES.church); if (work) return; G.save.kr = Math.max(0, G.save.kr - 50); popup(G.kind ? '−50 kr til kaffekassa' : '−50 kr til blomster', '#ff9f9f'); }); } };
export function over(title, sub, cls, fn) { if (G.over) return; G.over = { t: 0, fn }; big(title, sub, cls); sfx(cls === 'dopt' ? 'amen' : 'fail'); G.onOver?.(cls); }
function respawn(p) { leaveCar(true); G.leaveRoom?.(true); const a = G.player; a.x = p.x; a.z = p.z; a.y = groundH(p.x, p.z); a.vx = a.vy = a.vz = 0; a.state = 'idle'; a.tilt = 0; a.h = Math.PI; G.hp = 100; G.sin = 0; G.safe = 3; G.caught = 0; const b = G.duo[1 - G.active]; b.x = a.x + 1.4; b.z = a.z; b.y = a.y; b.state = 'idle'; b.tilt = 0; G.warm = 1.5; }
G.baptize = () => {
  if (G.over) return; const f = G.focus, had = G.sin >= 1; splash(f.x, f.z);
  over('DØPT!', had ? 'Alle synder er vasket bort' : 'Full neddykking. Gratulerer.', 'dopt', () => { let x, z; if (f.z < -300) { x = 0; z = f.z < -430 ? -446 : -330; } else { const d = Math.max(Math.abs(f.x), Math.abs(f.z)); x = clamp((f.x / d) * 297, -297, 297); z = clamp((f.z / d) * 297, -290, 297); if (z > 285 && Math.abs(x + 144) < 14) z = 296; } if (blocked(x, z)) x += 4; respawn({ x, z }); popup(had ? 'Syndsnivå: 0' : 'Litt våt i håret', '#8fe3ff'); });
};
G.throwBook = (p) => { if (G.kind || G.inside) return; const f = G.focus, d = dist(p, f); const m = () => rand(-0.9, 0.9); shoot('book', p.x, p.y + 1.6, p.z, f.x + (f.vx || 0) * d / 32 + m(), f.y + 1.1, f.z + (f.vz || 0) * d / 32 + m(), 15, p); sfx('throw', p); };
G.landed = (c) => { const s = c.air; if (s < 0.8) return; const n = Math.round(s * 20); addPoints(n, true); toast('HIMMELFERD!', `${s.toFixed(1).replace('.', ',')} sekunder nærmere Gud. +${n} nåde`, 3000); sfx('coin'); };

// ---------- Bil ----------
export function enterCar(c) {
  const p = G.player; if (c.driver === 'npc') { const s = Math.sin(c.h), k = Math.cos(c.h), q = makePerson('ped', c.x + k * (c.T.W / 2 + 0.7), c.z - s * (c.T.W / 2 + 0.7)); adopt(q); q.scared = 3; bubble(q, G.kind ? pick(['Klart du kan låne den!', 'Bare kos deg, jeg trenger å gå litt.', 'Husk å fylle bensin!']) : pick(['Ta den, bror! Jeg har kollektivkort.', 'Du skal ikke begjære din nestes Volvo!', 'Jeg tilgir deg. Forsikringen gjør det ikke.', 'Var det DET han mente med å gi alt?'])); if (!G.kind) setSin(G.sin + 0.35, 'Du skal ikke stjele'); } else if (c.driver === 'verge' && !G.kind) setSin(Math.max(2, G.sin + 0.5), 'Tjenestebil på avveie');
  c.driver = 'player'; c.ai = null; c.left = undefined; G.ride = c; p.car = c; p.pose = 'sit'; p.vx = p.vz = 0; const b = G.duo[1 - G.active]; if (dist(b, p) < 30 && b.state !== 'fall') { b.car = c; b.dance = 0; } sfx('door'); G.cam.idle = 2; setStation(G.radio); if (G.radio >= 0) toast(STATIONS[G.radio].name, STATIONS[G.radio].sub, 2600); G.onEnter?.(c);
}
export function leaveCar(force) {
  const c = G.car, p = G.player; if (!c) return; const s = Math.sin(c.h), k = Math.cos(c.h); c.auto = c.route = null; c.driver = null; c.nitro = false; c.left = 60; c.thr = c.brk = 0; c.hand = true;
  const put = (q, sides) => { q.car = null; q.pose = null; for (const e of [...sides, 0]) { q.x = c.x + (e ? k * e * (c.T.W / 2 + 0.6) : -s * (c.T.L / 2 + 0.7)); q.z = c.z - (e ? s * e * (c.T.W / 2 + 0.6) : k * (c.T.L / 2 + 0.7)); if (!blocked(q.x, q.z)) break; } q.y = Math.max(groundH(q.x, q.z), c.y); q.vx = c.vx * 0.4; q.vz = c.vz * 0.4; q.vy = 0; q.h = c.h; };
  put(p, [1, -1]); const b = G.duo[1 - G.active]; if (b.car === c) put(b, [-1, 1]); sfx('door'); setStation(G.ears ?? -1);
  if (!force && Math.abs(c.f) > 11) { p.state = 'fall'; p.timer = 1.1; p.vx = c.vx * 0.7; p.vz = c.vz * 0.7; p.vy = 2; G.hurt(Math.abs(c.f)); }
}

// ---------- Nådegaver ----------
function shoot(type, x, y, z, tx, ty, tz, sp, from) { const dx = tx - x, dy = ty - y, dz = tz - z, d = Math.hypot(dx, dy, dz) || 1, t = d / sp, g = type === 'boom' ? 0 : 9; shots.push({ type, x, y, z, vx: (dx / d) * sp, vy: (dy / d) * sp + (g * t) / 2, vz: (dz / d) * sp, g, life: 3, from, r: 0 }); }
function aim(max) { // mykt sikte: nærmeste mål i kameraretningen
  const p = G.player, y = G.cam.yaw, fx = Math.sin(y), fz = Math.cos(y); let b = null, bw = 1e9;
  const see = (o, h, k) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d < 1 || d > max) return; const a = Math.abs(wrap(Math.atan2(dx, dz) - y)); if (a > 0.32 + 0.9 / d) return; const w = d * (1 + a * 5) * k; if (w < bw) { bw = w; b = { x: o.x + (o.vx || 0) * d / 32, y: o.y + h, z: o.z + (o.vz || 0) * d / 32 }; } };
  for (const q of G.people) if (q.kind !== 'duo' && !q.car && !q.hidden && q.state !== 'fall') see(q, 1.1, q.want ? 0.4 : q.kind === 'verge' ? 0.6 : q.blessed ? 3 : 1);
  for (const c of G.cars) if (c.driver === 'mammon' || c.driver === 'verge') see(c, 0.8, 0.7);
  return b || { x: p.x + fx * max, y: p.y + 1.3 - Math.sin(G.cam.pitch - 0.1) * max, z: p.z + fz * max };
}
function hallelujah(x, z, h, inCar) {
  if (!(inCar && honk(G.car))) sfx('hallelujah'); G.cool = 1.15; let n = 0; const y = groundH(x, z);
  for (let i = 0; i < 46; i++) { const a = h + rand(-0.75, 0.75), s = rand(7, 15); puff(x, y + 1.6, z, { color: pick([0xffe08a, 0xff9ad5, 0xffffff]), vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: rand(-0.5, 2), spread: 1, life: 0.75, size: 0.32, size1: 0.05, glow: 1.7 }); }
  for (const q of G.people) { if (q.kind === 'duo' || q.car || q.hidden) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < (inCar ? 9 : 12) * (G.save.church.kor ? 1.4 : 1) * (1 + stat('kjærlighet') * 0.06) && (d < 2.5 || Math.abs(wrap(Math.atan2(q.x - x, q.z - z) - h)) < (inCar ? 3.2 : 0.95)) && bless(q)) n++; }
  if (!inCar) for (const c of G.cars) if (c.hp < 100 && Math.hypot(c.x - x, c.z - z) < 7 && c.driver !== 'mammon') { c.hp = 100; c.told = false; popup('Bilen er helbredet!', '#9dffb0'); for (let i = 0; i < 20; i++) puff(c.x, c.y + 1, c.z, { color: 0x9dffb0, vy: 3, spread: 4, life: 1, size: 0.2, glow: 1.5 }); }
  return n;
}
function explode(x, y, z) {
  const K = G.kind; if (K) sfx('hallelujah', { x, z }); else { sfx('boom', { x, z }); G.cam.shake = 1; } G.flash = { x, z, t: 1.6 };
  for (let i = 0; i < 130; i++) { const a = rand(0, 6.28), s = rand(4, 19); puff(x, y + 0.6, z, { color: pick(K ? [0xff5db1, 0xffc04d, 0x4fd8c4, 0xa98bff, 0x7cf57c] : [0xffe08a, 0xffffff, 0xffb347, 0xff9ad5]), vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rand(1, 15), g: 7, spread: 1, life: 1.5, size: K ? 0.28 : 0.55, size1: K ? 0.2 : 0.05, glow: K ? 1 : 2 }); }
  for (const c of G.cars) { const d = Math.hypot(c.x - x, c.z - z); if (d < 13 && K) G.onHitCar?.(c, 45); else if (d < 13 && c.driver !== 'player') { const f = (1 - d / 15) / Math.sqrt(c.T.mass); c.vy = 11 * f; c.y += 0.5; c.grounded = false; c.vx += ((c.x - x) / (d || 1)) * 11 * f; c.vz += ((c.z - z) / (d || 1)) * 11 * f; c.yaw += rand(-3, 3); G.onHitCar?.(c, 45); } }
  for (const q of [...G.people]) { const d = Math.hypot(q.x - x, q.z - z); if (d < 14 && q.kind !== 'duo' && !q.car && !q.hidden) { bless(q); if (K) continue; q.vy = 7 * (1 - d / 16); q.y += 0.3; q.grounded = false; } }
}
function fire(dt) {
  const p = G.player, w = G.weapon, s = G.save; G.cool -= dt; G.spraying = false; if (w !== 2 || !I.fire) G.water100 = Math.min(100, G.water100 + dt * 14); if (!I.fire && !tap('fire')) return; if (p.state === 'fall') return;
  const turn = () => { p.h = dampAngle(p.h, G.cam.yaw, 30, dt); p.aim = 0.35; p.aimPitch = clamp(G.cam.pitch - 0.1, -0.5, 0.5); };
  if (w === 0) { if (G.cool > 0) return; p.h = G.cam.yaw; p.shout = 0.7; hallelujah(p.x, p.z, p.h); return; }
  const hx = p.x + Math.sin(G.cam.yaw) * 0.6 - Math.cos(G.cam.yaw) * 0.25, hz = p.z + Math.cos(G.cam.yaw) * 0.6 + Math.sin(G.cam.yaw) * 0.25, hy = p.y + 1.4;
  if (w === 1) { turn(); if (G.cool > 0) return; if (s.waffles < 1) { if (tap('fire')) popup('Tom for vafler! Fyll på hos Amen-Nation på bedehuset.', '#ff9f9f'); return; } if (Math.random() >= stat('gave') * 0.07) s.waffles--; G.cool = 0.24; const t = aim(38); shoot('waffle', hx, hy, hz, t.x, t.y, t.z, 34, p); sfx('throw'); }
  if (w === 2) { turn(); p.aimBoth = true; if (G.water100 <= 1) return; G.water100 -= dt * (s.tank ? 12 : 24); G.spraying = true; const y = G.cam.yaw, sp = 17, vy = 3 - Math.sin(G.cam.pitch - 0.1) * 12; for (let i = 0; i < 5; i++) puff(hx, hy, hz, { color: 0xcdefff, vx: Math.sin(y) * sp, vz: Math.cos(y) * sp, vy, g: 13, spread: 2, life: 0.75, size: 0.14, size1: 0.36, alpha: 0.75 });
    const hitCone = (o) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); return d < 13 && Math.abs(wrap(Math.atan2(dx, dz) - y)) < 0.16 + 0.5 / Math.max(d, 1); };
    for (const q of G.people) if (q.kind !== 'duo' && !q.car && !q.hidden && hitCone(q)) { q.wet = (q.wet || 0) + dt; if (q.dance <= 0) { q.vx += Math.sin(y) * 30 * dt; q.vz += Math.cos(y) * 30 * dt; } if (q.wet > 0.45) { q.wet = 0; bless(q); } } for (const c of G.cars) if (c.driver !== 'player' && hitCone(c)) { c.vx += Math.sin(y) * 7 * dt; c.vz += Math.cos(y) * 7 * dt; G.onHitCar?.(c, 14 * dt); } } else p.aimBoth = false;
  if (w === 3) { turn(); if (G.cool > 0 || !tap('fire')) return; if (s.booms < 1 && !hellig()) { popup('Tom for amen! Fyll på hos Amen-Nation på bedehuset.', '#ff9f9f'); return; } if (!hellig()) s.booms--; G.cool = 1; const t = aim(60); shoot('boom', hx, hy, hz, t.x, t.y - 0.4, t.z, 30, p); sfx('throw'); G.cam.shake = 0.3; }
}
export function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.life -= dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.r += dt * 14; let done = s.life <= 0 || s.y < groundH(s.x, s.z) || blocked(s.x, s.z, s.y);
    if (s.type === 'boom') if (hellig()) lysKule(s, dt); else for (let k = 0; k < 2; k++) puff(s.x, s.y, s.z, { color: 0xffd98a, spread: 1.2, life: 0.6, size: 0.4, size1: 0.05, glow: 2 });
    if (!done && s.type === 'book') { const f = G.focus, r = G.car ? 1.5 : 0.7; if (Math.hypot(s.x - f.x, s.z - f.z) < r && Math.abs(s.y - f.y - 1) < 1.2) { done = true; sfx('bonk'); if (G.car) G.car.hp -= 4; else G.hurt(8); if (Math.random() < 0.4) popup('Truffet av Norsk Salmebok!', '#ff9f9f'); } } else if (!done) {
      for (const q of G.people) if (q.kind !== 'duo' && !q.car && !q.hidden && q.state !== 'fall' && Math.hypot(s.x - q.x, s.z - q.z) < 0.85 && s.y > q.y - 0.2 && s.y < q.y + 2.1) { done = true; if (s.type === 'waffle') { sfx('splat', q); q.vx += s.vx * 0.05; bless(q); G.onWaffle?.(q); } break; }
      if (!done) for (const c of G.cars) if (c.driver !== 'player' && Math.hypot(s.x - c.x, s.z - c.z) < 1.8 && s.y < c.y + c.T.H + 0.3) { done = true; if (s.type === 'waffle') { sfx('splat', c); G.onHitCar?.(c, 6); } break; }
    }
    if (done) { if (s.type === 'boom') (hellig() ? lysTreff : explode)(s.x, Math.max(s.y, groundH(s.x, s.z)), s.z); else for (let k = 0; k < 7; k++) puff(s.x, s.y, s.z, { color: s.type === 'waffle' ? 0xe0a548 : 0x7a2a2a, spread: 4, vy: 2, g: 9, life: 0.5, size: 0.12 }); shots.splice(i, 1); continue; }
  }
}
export function drawShots() {
  for (const s of shots) { if (s.type === 'waffle') for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + s.r * 0.4; drawBall(s.x + Math.cos(a) * 0.11, s.y, s.z + Math.sin(a) * 0.11, 0.21, 0.06, 0.21, 0xe0a548); } else if (s.type === 'book') drawBox(s.x, s.y, s.z, 0.24, 0.08, 0.32, 0x7a1f2a, s.r, s.r * 0.6); else if (!hellig()) { drawBall(s.x, s.y, s.z, 0.4, 0.4, 0.4, 0xffe08a); } }
  const p = G.player; if (!p.car && p.aim > 0 && G.weapon === 2) { const s = Math.sin(p.h), c = Math.cos(p.h); drawBox(p.x - c * 0.22 + s * 0.75, p.y + 1.38, p.z + s * 0.22 + c * 0.75, 0.13, 0.13, 0.75, 0x2fa6d8, 0, p.h); drawBall(p.x - c * 0.22 + s * 0.6, p.y + 1.55, p.z + s * 0.22 + c * 0.6, 0.24, 0.26, 0.24, 0xbdeaff); }
  if (!p.car && G.weapon === 3 && !hellig() && p.state !== 'fall') { const s = Math.sin(p.h), c = Math.cos(p.h); drawBox(p.x - c * 0.3 + s * 0.15, p.y + 1.58, p.z + s * 0.3 + c * 0.15, 0.2, 0.2, 1.25, 0xe8c34a, 0, p.h); drawBox(p.x - c * 0.3 + s * 0.8, p.y + 1.58, p.z + s * 0.3 + c * 0.8, 0.3, 0.3, 0.12, 0xffffff, 0, p.h); }
}

// Tanken varer i vel tre sekunder og fylles av seg selv, raskere når du drifter eller flyr.
function nitro(c, dt) {
  const was = c.nitro; G.nitro ??= 1; c.nitro = !!I.nitro && !c.auto && !I.brake && c.hp > 0 && G.nitro > (was ? 0 : 0.12);
  if (!c.nitro) { G.nitro = Math.min(1, G.nitro + dt * (c.skid > 0 || !c.grounded ? 0.3 : 0.085)); return; }
  G.nitro = Math.max(0, G.nitro - dt / (c.tank || 3.4)); flames(c, dt); G.cam.shake = Math.max(G.cam.shake, 0.2); if (!was) { sfx('nitro', c); if (!G.save.seen.nitro) { G.save.seen.nitro = 1; toast('Pinsenitro!', 'Ild fra oven. Drift og hopp fyller tanken fortere.'); } }
}

// ---------- Oppdatering ----------
export function updatePlayer(dt) {
  const p = G.player, cam = G.cam; G.safe -= dt; if (G.hurtT > 0) G.hurtT -= dt; else if (G.hp < 60) G.hp = Math.min(60, G.hp + dt * 4);
  if (G.over) { const o = G.over; o.t += dt; if (o.t > 1.15) { G.over = null; bigOff(); o.fn(); } return; }
  for (let i = 0; i < 4; i++) if (tap('w' + i)) G.weapon = i; if (tap('wnext')) G.weapon = (G.weapon + 1) % 4; if (tap('wprev')) G.weapon = (G.weapon + 3) % 4;
  if (tap('swap') && !G.inside?.story && !G.alene && !G.bareJonas) { const b = G.duo[1 - G.active]; if (b.car === p.car && b.state !== 'fall' && p.state !== 'fall') { G.active = 1 - G.active; const n = G.player; if (n.car) { n.pose = 'sit'; } n.state = 'idle'; toast(n.name, n.name === 'Jonas' ? 'Lovsangsleder med førerkort klasse B' : 'Dirigent, dåpsansvarlig, best bak rattet', 2200); sfx('ui'); } }
  const c = G.car;
  if (c) {
    if (tap('enter')) { if (c.auto && Math.abs(c.f) > 3) c.route.stop = true; else leaveCar(); return; } if (tap('radio')) { G.radio = G.radio + 1 >= STATIONS.length ? -1 : G.radio + 1; setStation(G.radio); toast(G.radio < 0 ? 'Radio av' : STATIONS[G.radio].name, G.radio < 0 ? 'Stille bønn' : STATIONS[G.radio].sub, 2200); }
    nitro(c, dt); c.thr = I.gas; c.brk = I.brake; c.hand = I.hand; c.str = clamp(I.x, -1, 1); p.x = c.x; p.y = c.y; p.z = c.z; p.h = c.h; const b = G.duo[1 - G.active]; if (b.car === c) { b.x = c.x; b.y = c.y; b.z = c.z; }
    G.cool -= dt; if ((tap('horn') || tap('fire') || tap('click') && !G.touch) && G.cool <= 0) hallelujah(c.x, c.z, c.h, true);
  } else {
    if (tap('radio')) { G.ears = (G.ears ?? -1) + 1 >= STATIONS.length ? -1 : (G.ears ?? -1) + 1; setStation(G.ears); toast(G.ears < 0 ? 'Byens egen musikk' : STATIONS[G.ears].name, G.ears < 0 ? 'Ørepluggene er ute' : 'I øreproppene', 2200); }
    const near = nearestCar(p, 3.2); G.nearCar = near;
    if (tap('enter') && near && p.state !== 'fall' && near.driver !== 'mammon' && !near.locked) { enterCar(near); return; }
    if (p.state === 'fall') { p.tilt = damp(p.tilt, 1, 9, dt); if (p.grounded) { p.vx *= 0.93; p.vz *= 0.93; p.timer -= dt; } if (p.timer <= 0) p.state = 'up'; } else if (p.state === 'up') { p.tilt = damp(p.tilt, 0, 7, dt); p.vx = p.vz = 0; if (p.tilt < 0.05) { p.tilt = 0; p.state = 'idle'; G.safe = Math.max(G.safe, 1); } } else {
      const m = Math.min(1, Math.hypot(I.x, I.y)), wet = p.y < -0.7, sp = m * (I.run ? 8.4 * (1 + stat('ut') * 0.02) : G.stroll ? 2.5 : 5) * (wet ? 0.5 : 1); if (m > 0.1) { const a = cam.yaw + Math.atan2(-I.x, I.y); p.vx = damp(p.vx, Math.sin(a) * sp, 11, dt); p.vz = damp(p.vz, Math.cos(a) * sp, 11, dt); if (p.aim <= 0) p.h = dampAngle(p.h, a, 12, dt); p.dance = 0; } else { p.vx = damp(p.vx, 0, 13, dt); p.vz = damp(p.vz, 0, 13, dt); }
      if (tap('jump') && p.grounded) { p.vy = 7.4; p.grounded = false; sfx('jump'); } fire(dt);
    }
    moveBody(p, dt); if (p.y < WATER - 1.0) G.baptize();
  }
  // Synd: forsvinner når ingen ser deg.
  if (G.sin > 0) { let seen = false; for (const q of G.cars) if (q.driver === 'verge' && dist(q, G.focus) < 48) seen = true; for (const q of G.people) if (q.kind === 'verge' && !q.blessed && dist(q, G.focus) < 26) seen = true; G.evading = !seen; G.sinTimer = seen ? 0 : G.sinTimer + dt * (1 + stat('tilgi') * 0.12); if (G.sin < 1) G.sin = Math.max(0, G.sin - dt * 0.03); else if (G.sinTimer > 9) { G.sinTimer = 4; G.sin = Math.max(0, Math.floor(G.sin) - 1); if (G.sin < 1) { popup('Synderen er tilgitt', '#9dffb0'); } } }
  let grab = false; if (G.sin >= 1 && (!c || Math.abs(c.f) < 2.5)) for (const q of G.people) if (q.kind === 'verge' && q.dance <= 0 && !q.blessed && q.state !== 'fall' && dist(q, G.focus) < (c ? 2.9 : 1.7)) grab = true; G.caught = clamp(G.caught + (grab ? dt : -dt * 2), 0, 2); document.body.style.setProperty('--grab', clamp(G.caught / 1.4, 0, 1)); if (G.caught > 1.4 && G.safe <= 0) { G.caught = 0; const work = G.mission >= 0 && G.mission !== null, f = work ? 0 : Math.round(G.save.kr * 0.1); over(G.kind ? 'INVITERT PÅ KIRKEKAFFE' : 'TATT TIL SKRIFTEMÅL', work ? 'Du får prøve igjen' : `Kollekt: ${f} kr`, 'busted', () => { G.save.kr -= f; respawn(PLACES.confess); }); }
}

const look = new THREE.Vector3(), pos = new THREE.Vector3(), tgt = new THREE.Vector3(); let fov = 62, sY = 0;
export function updateCamera(dt) {
  const cam = G.cam, c = G.car, p = G.focus, s = G.settings.sens * 0.0024; if (I.dx || I.dy) { cam.yaw -= I.dx * s; cam.pitch = clamp(cam.pitch + I.dy * s, -0.45, 1.15); cam.idle = 0; } else cam.idle += dt;
  if (c && cam.idle > (c.auto ? 3.5 : 0.9) && Math.hypot(c.vx, c.vz) > 2.5) { const v = c.f < -1 ? c.h : Math.atan2(c.vx, c.vz) * 1; cam.yaw = dampAngle(cam.yaw, c.h + wrap(v - c.h) * 0.45, 3.4, dt); cam.pitch = damp(cam.pitch, 0.16 + (c.T.H - 1.4) * 0.11, 2, dt); }
  // Til fots: kameraet svinger rolig etter dit man går, når man ikke styrer det selv. Rett mot kameraet snur det ikke.
  const fart = c ? 0 : Math.hypot(p.vx || 0, p.vz || 0), m = !c && p.aim <= 0 && fart > 1 && p.grounded !== false ? clamp((cam.idle - (G.touch ? 0.35 : 0.8)) / 0.6, 0, 1) : 0; cam.folg = damp(cam.folg || 0, m, 5, dt);
  if (!c && cam.folg > 0.01 && fart > 0.5) { const av = wrap(Math.atan2(p.vx, p.vz) - cam.yaw), v = Math.sin(av) * (Math.abs(av) > 2.2 ? clamp((2.9 - Math.abs(av)) / 0.7, 0, 1) : 1); cam.yaw += v * cam.folg * (0.55 + Math.min(fart, 8.4) * 0.07) * dt; cam.pitch = damp(cam.pitch, 0.17, 1.1 * cam.folg, dt); }
  const sp = c ? Math.abs(c.f || 0) : 0, want = c ? c.T.L * 1.15 + 2 + sp * 0.035 : p.aim > 0 ? 3.5 : 4.9; cam.dist = damp(cam.dist, want, 6, dt); const cp = Math.cos(cam.pitch), fx = Math.sin(cam.yaw) * cp, fz = Math.cos(cam.yaw) * cp, fy = -Math.sin(cam.pitch);
  sY = Math.abs(p.y - sY) > 6 ? p.y : damp(sY, p.y, 14, dt); const side = c ? 0 : p.aim > 0 ? 0.6 : 0.32; tgt.set(p.x - Math.cos(cam.yaw) * side, sY + (c ? c.T.H * 1.25 + 0.15 : 1.62), p.z + Math.sin(cam.yaw) * side);
  let d = cam.dist; for (let i = 1; i <= 14; i++) { const k = (i / 14) * cam.dist, x = tgt.x - fx * k, z = tgt.z - fz * k, y = tgt.y - fy * k; if (blocked(x, z, y) || blocked(x + 0.25, z, y) || blocked(x, z + 0.25, y) || (G.inside && y > G.inside.H - 0.2) || y < groundH(x, z) + 0.25) { d = Math.max(0.6, k - 0.45); break; } }
  cam.real = d < (cam.real ?? d) ? d : damp(cam.real ?? d, d, 5, dt); d = cam.real; pos.set(tgt.x - fx * d, Math.max(tgt.y - fy * d, groundH(tgt.x - fx * d, tgt.z - fz * d) + 0.3), tgt.z - fz * d);
  cam.shake = Math.max(0, cam.shake - dt * 1.6); const q = cam.shake * cam.shake * 0.35; pos.x += rand(-q, q); pos.y += rand(-q, q); pos.z += rand(-q, q); G.camera.position.copy(pos); look.set(tgt.x + fx * 10, tgt.y + fy * 10, tgt.z + fz * 10); G.camera.lookAt(look);
  fov = damp(fov, 62 + clamp(sp - 12, 0, 40) * 0.42 + (c?.nitro ? 13 : 0), 4, dt); if (Math.abs(G.camera.fov - fov) > 0.05) { G.camera.fov = fov; G.camera.updateProjectionMatrix(); }
}
