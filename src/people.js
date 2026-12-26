import { G, TAU, clamp, wrap, damp, dampAngle, pick, rand, dist } from './util.js';
import { puff } from './gfx.js';
import { drawPerson, drawBall, drawBox, stride } from './figure.js';
import { groundH, collide, blockPos, WATER, blocked } from './world.js';
import { sfx } from './audio.js';
import { popup, bubble } from './hud.js';

export { drawBall, drawBox };
const SKIN = [0xe3ab82, 0xd99e72, 0xeabb96, 0xc98d62, 0x8a5a3c, 0x5c3a28, 0xdba57c];
const HAIR = [0xe8cf8a, 0x3a2618, 0x7a4a26, 0x1c1614, 0xb8622e, 0x9a9a9a, 0xe9e4da];
export const LOOKS = {
  jonas: { hode: 'jonas', skin: 0xe3ab82, hair: 0xb8803a, beard: 0xa87434, shirt: 0x1f3557, band: 0xf2f2f2, band2: 0xd0303c, pants: 0x3a4150, shoes: 0x7a4a26, iris: 0x3a6a8a, wide: 1.04 },
  lydia: { hode: 'lydia', skin: 0xc98d62, hair: 0x2a1a14, long: true, her: true, iris: 0x4a2a16, shirt: 0xd8336f, band: 0xffd166, pants: 0x2b2d42, shoes: 0xf2f2f2, size: 0.96, wide: 0.92 },
  bodil: { hode: 'bodil', name: 'Biskop Bodil', skin: 0xeabb96, hair: 0xe9e4da, hs: 'bob', glasses: true, shirt: 0x7a2a8c, robe: true, stole: 0xffd23f, mitra: 0xf6f1e4, pants: 0x222222, iris: 0x4a7a9a },
  verge: { hode: 'verge', skin: 0xe3ab82, hair: 0x3a2618, shirt: 0xf2efe6, jacket: 0x17171c, suit: true, collar: 0xffffff, pants: 0x17171c, hat: 0x111114, shades: true, wide: 1.08 },
  mammon: { hode: 'mammon', name: 'Magnus Mammon', skin: 0xd99e72, hair: 0x1c1614, shirt: 0xffffff, jacket: 0xd4a017, tie: 0x8a1f2a, pants: 0xb88a12, shades: true, size: 1.06, wide: 1.2 },
  kor: { skin: 0xdba57c, hair: 0x3a2618, shirt: 0x2f5fb8, robe: true, stole: 0xffffff, pants: 0x222222 },
};
const chance = (n) => Math.random() < n;
export function randomLook() {
  const cold = G.weather === 'snow', her = chance(0.5), l = { her, skin: pick(SKIN), hair: pick(HAIR), iris: pick([0x3a6a8a, 0x4a7a4a, 0x3a2416, 0x2a1a12]), size: rand(0.9, 1.07), wide: pick([0.88, 0.94, 1, 1, 1.06, 1.16, 1.28]), shoes: pick([0x2a2622, 0x7a4a26, 0xf2f2f2, 0xc0392b, 0x2d6a8f]) };
  l.hs = her ? pick(['long', 'long', 'bun', 'bob', 'pony', 'braids', 'curly']) : pick(['short', 'short', 'short', 'curly', 'bald', 'pony']); if (!her && chance(0.35)) l.beard = l.hair; if (chance(0.2)) l.glasses = true;
  const r = Math.random();
  if (r < 0.06) return { ...l, shirt: 0x15151a, pants: 0x15151a, robe: true, ruff: true, shoes: 0x15151a }; // prest med pipekrage
  if (r < 0.14 && her) { const c = pick([0x1d2f5a, 0x7a1f2a, 0x1f4a35, 0x17171c]); return { ...l, hs: pick(['braids', 'bun', 'long']), shirt: c, vest: true, sleeve: 0xffffff, skirt: c, long2: true, apron: chance(0.6) ? 0xf2efe6 : undefined, band: pick([0xc0392b, 0xffd166]), silver: true, pants: c, tights: 0xf2efe6, shoes: 0x15151a }; } // bunad
  if (r < 0.14) return { ...l, shirt: 0xf6f1e4, vest: true, jacket: pick([0x7a1f2a, 0x1d2f5a, 0x1f4a35]), sleeve: 0xffffff, silver: true, pants: 0x17171c, shoes: 0x15151a };
  Object.assign(l, { shirt: pick([0xc0392b, 0x2d6a8f, 0x4f7f4a, 0xe0a83a, 0x7a5a9a, 0xe8e2d6, 0x30343c, 0xe07a9a, 0x2fa39a, 0xf2f2f2]), pants: pick([0x2b2d42, 0x3f4a5c, 0x6a5a48, 0x1e1e22, 0x8a8478, 0x4a6a8a]) });
  if (chance(cold ? 0.8 : 0.35)) l.jacket = pick([0x2d3a55, 0x6a4a30, 0x4f5a3a, 0x8a2f35, 0x3a3a40, 0xd8a02a, 0x2f7a7a]); else if (chance(0.4)) { l.band = pick([0xffffff, 0xffd166, 0x222222]); if (chance(0.5)) l.band2 = pick([0xc0392b, 0x1f3557]); }
  if (her && chance(0.4)) { l.skirt = pick([0x2b2d42, 0xc0392b, 0x7a5a9a, 0xe0a83a, 0x3f6a5a]); l.long2 = chance(0.3); l.tights = cold || chance(0.6) ? pick([0x1e1e22, 0x3a2a4a]) : l.skin; }
  if (chance(cold ? 0.65 : 0.12)) { l.lue = pick([0xc0392b, 0x1f3557, 0x2f6e4a, 0xe0a83a]); } if (chance(cold ? 0.5 : 0.08)) l.scarf = pick([0xc0392b, 0xe0a83a, 0x2fa39a]); if (cold && chance(0.6)) l.gloves = pick([0x1e1e22, 0xc0392b]);
  if (chance(0.15)) l.bag = pick([0x4f7f4a, 0xc4652f, 0x2d3a55]); if (!cold && l.jacket === undefined && chance(0.4)) l.sleeve = l.skin; return l;
}

export function makePerson(kind, x, z, look = randomLook()) {
  const p = { kind, x, z, y: groundH(x, z), h: rand(0, TAU), vx: 0, vz: 0, vy: 0, look, state: 'walk', phase: rand(0, 6), seed: rand(0, 99), tilt: 0, grounded: true, timer: 0, dance: 0, aim: 0, shout: 0, blessed: false, car: null, say: 0 };
  G.people.push(p); return p;
}
export const removePerson = (p) => { p.gone = true; const i = G.people.indexOf(p); if (i >= 0) G.people.splice(i, 1); };

const LINES = {
  bless: ['Halleluja!', 'Amen, bror!', 'Amen, søster!', 'Jeg føler meg som ny!', 'Æ e frelst!', 'Nå ble jeg varm i hjertet.', 'Takk, det trengte jeg!', 'Eg vart heilt sett ut!', 'Kan jeg bli med på smågruppe?', 'Jeg melder meg på kirkekaffe!'],
  prest: ['Takk, men jeg er velsignet fra før.', 'Allerede velsignet! Men gjerne en vaffel.', 'Fred være med deg også.', 'Du velsigner presten? Modig.', 'Dobbelt velsignet blir bare skryt.'],
  hit: ['Au! Jeg tilgir deg.', 'Jeg vender det andre kinnet til …', 'Det er 30-sone, synder!', 'Jeg ber for deg. Og forsikringen din.', 'Oi! Var det et tegn?', 'Dette tar vi opp på årsmøtet!', 'Herre min hatt!'],
  bump: ['Unnskyld!', 'Oi, sorry!', 'Fred være med deg.', 'Gå i fred … litt lenger unna.', 'Hei hei!'],
  chat: ['Er det fritt parkeringssøndag?', 'Har du smakt svelene?', 'Mammon skal rive kirka, sier de …', 'Fint vær. Takk og pris.', 'Jeg har kollektivkort til himmelen.', 'Har du hørt orgelet i dag?', 'Køen til Arken er helt syk.'],
  verge: ['Stopp i presteskapets navn!', 'Har du betalt kollekt?!', 'Skriftemål, NÅ!', 'Dette går i menighetsbladet!', 'Vi har pratet med moren din!', 'Stans! Menighetsrådet!'],
};
export const line = (k) => pick(LINES[k]);

// Hvor hardt vergene jager, etter syndsnivå 0–5. feet: hvor mange som løper samtidig, run: fart (dere løper 8,4),
// cars: biler, drive: bilfart, book: sekunder mellom hver salmebok, delt på alle sammen. Under nivå 3 kastes det ingenting.
export const CHASE = { feet: [0, 1, 2, 3, 4, 5], run: [0, 4.6, 5, 5.4, 5.7, 6], cars: [0, 1, 1, 2, 2, 3], drive: [0, 24, 26, 28, 30, 33], book: [0, 0, 0, 3.4, 2.8, 2.2] };
export const heat = () => Math.floor(G.sin), chasers = () => G.people.filter((p) => p.kind === 'verge' && !p.blessed).length;
export function setSin(n, why) {
  const old = Math.floor(G.sin); G.sin = clamp(n, 0, 5);
  if (Math.floor(G.sin) > old) { G.sinTimer = 0; sfx('sin'); if (why) popup(why, '#ff6b6b'); }
}
export const priest = (p) => !!(p.look.ruff || p.look.mitra);
export function bless(p, by = true) {
  if (p.state === 'fall' || p.car) return false;
  if (priest(p)) { // de er velsignet fra før, og gir heller litt tilbake
    if ((p.backT || 0) > G.t) return false; p.backT = G.t + 20; p.vx = p.vz = 0; p.h = Math.atan2(G.focus.x - p.x, G.focus.z - p.z); bubble(p, line('prest')); const o = G.player;
    if (by && G.hp < 100) { G.hp = Math.min(100, G.hp + 15); for (let i = 0; i < 8; i++) puff(o.x, o.y + 1.2, o.z, { color: 0x9dffb0, vy: 2, spread: 2, life: 0.9, size: 0.16, size1: 0.02, glow: 1.6 }); popup('Presten velsignet deg', '#9dffb0'); } return false;
  }
  const first = !p.blessed; p.dance = p.kind === 'verge' ? 11 : 5; p.vx = p.vz = 0;
  for (let i = 0; i < 10; i++) puff(p.x, p.y + 1.2, p.z, { color: pick([0xffe08a, 0xffffff, 0xffa8d8]), vy: 2, spread: 3, life: 0.9, size: 0.2, size1: 0.02, glow: 1.6 });
  if (!first && p.kind !== 'verge') return false;
  if (p.kind === 'verge' && p.stun > 0) return false;
  p.blessed = true; p.stun = 11; bubble(p, line('bless'));
  if (by) { G.save.blessed++; const n = p.kind === 'verge' ? 25 : 10; addPoints(n); G.combo = G.t - (G.comboT || -9) < 4 ? (G.combo || 1) + 1 : 1; G.comboT = G.t; if (G.combo > 1 && G.combo % 5 === 0) { popup(`${G.combo}× VEKKELSE! +${G.combo * 5}`, '#ffd166'); addPoints(G.combo * 5, true); } if (G.onBless) G.onBless(p); }
  return true;
}
export function addPoints(n, quiet) { G.save.points += n; if (!quiet) popup(`+${n} nåde`, '#ffe08a'); }
export function knock(p, vx, vy, vz, byPlayer) {
  if (p.kind === 'duo' && p !== G.player) return;
  if (p.state === 'fall') return;
  p.state = 'fall'; p.timer = 1.6; p.vx = vx; p.vz = vz; p.vy = vy; p.grounded = false; p.dance = 0; sfx('bonk', p); if (p !== G.player) bubble(p, line('hit'));
  if (byPlayer) setSin(G.sin + (p.kind === 'verge' ? 0.8 : 0.45), 'SYND! Du skal ikke meie ned din neste');
}

// Bevegelse som er felles for alle til fots.
export function moveBody(p, dt, r = 0.32) {
  p.x += p.vx * dt; p.z += p.vz * dt; const c = collide(p, r, p.y);
  for (const o of G.cars) { // biler er harde
    if (Math.abs(o.x - p.x) > 4 || Math.abs(o.z - p.z) > 4 || p.y > o.y + 1.3) continue;
    const s = Math.sin(o.h), k = Math.cos(o.h), dx = p.x - o.x, dz = p.z - o.z, f = dx * s + dz * k, l = dx * k - dz * s, hx = o.T.W / 2 + r, hz = o.T.L / 2 + r;
    if (Math.abs(f) < hz && Math.abs(l) < hx) {
      const sp = Math.hypot(o.vx, o.vz), rel = o.vx * dx + o.vz * dz;
      if (G.kind && sp > 3 && rel > 0 && p.state !== 'fall') { // alle rekker å hoppe unna
        const e = Math.sign(l || 1), m = hx - Math.abs(l) + 0.35; p.x += k * e * m; p.z -= s * e * m; if (p.grounded) { p.vy = 5; p.grounded = false; } if (p !== G.player && !(p.hopT > G.t)) { p.hopT = G.t + 4; bubble(p, pick(['Hopp!', 'Oi! Fin bil!', 'Etter deg!', 'God tur!'])); } continue;
      }
      if (sp > 4 && rel > 0 && p.state !== 'fall') { const pl = o.driver === 'player'; if (!(p === G.player && G.safe > 0)) { knock(p, o.vx * 0.9, 3 + sp * 0.16, o.vz * 0.9, pl); if (p === G.player) G.hurt(sp * 1.6); } continue; }
      if (hx - Math.abs(l) < hz - Math.abs(f)) { const m = (hx - Math.abs(l)) * Math.sign(l || 1); p.x += k * m; p.z -= s * m; } else { const m = (hz - Math.abs(f)) * Math.sign(f || 1); p.x += s * m; p.z += k * m; }
    }
  }
  const g = groundH(p.x, p.z); p.vy -= 20 * dt; p.y += p.vy * dt;
  if (p.y <= g + (p.grounded ? 0.3 : 0)) { if (p.vy < -13 && p === G.player) G.hurt((-p.vy - 13) * 4); p.y = g; p.vy = 0; p.grounded = true; } else p.grounded = false;
  { const v = Math.hypot(p.vx, p.vz); p.phase += (v * dt * Math.PI) / stride(v); p.still = v < 0.3 ? (p.still || 0) + dt : 0; } return c;
}

const corner = (p) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][p.ci]; return { x: blockPos(p.bi) + s[0] * p.off, z: blockPos(p.bj) + s[1] * p.off }; };
function nextCorner(p) {
  const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][p.ci];
  if (Math.random() < 0.3) { // krysser veien til nabokvartalet
    if (Math.random() < 0.5) { const n = p.bi + s[0]; if (n >= 0 && n < 8) { p.bi = n; p.ci = [1, 0, 3, 2][p.ci]; return; } } else { const n = p.bj + s[1]; if (n >= 0 && n < 8) { p.bj = n; p.ci = [3, 2, 1, 0][p.ci]; return; } }
  }
  p.ci = (p.ci + p.dir + 4) % 4;
}
function spawnPed() {
  const f = G.focus;
  for (let t = 0; t < 12; t++) {
    const bi = clamp(Math.floor(f.x / 72 + 4 + rand(-1.7, 1.7)), 0, 7), bj = clamp(Math.floor(f.z / 72 + 4 + rand(-1.7, 1.7)), 0, 7), ci = Math.floor(rand(0, 4)), off = rand(25.4, 27.2), dir = Math.random() < 0.5 ? 1 : -1;
    const q = { bi, bj, ci, off }, b = corner(q); q.ci = (ci - dir + 4) % 4; const a = corner(q), k = Math.random(), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, d = Math.hypot(x - f.x, z - f.z);
    const c = G.camera, ahead = (x - c.position.x) * Math.sin(G.cam.yaw) + (z - c.position.z) * Math.cos(G.cam.yaw) > 0;
    if (d < (G.warm ? 12 : ahead ? 55 : 18) || d > 105 || blocked(x, z)) continue;
    Object.assign(makePerson('ped', x, z), { bi, bj, ci, off, dir, pace: rand(1.1, 1.7) }); return;
  }
}

export function updatePeople(dt) {
  G.bookT = Math.max(0, (G.bookT || 0) - dt); const f = G.focus, want = G.settings.quality === 'low' ? 14 : G.touch ? 20 : 34;
  let peds = 0; for (const p of G.people) if (p.kind === 'ped' && !(G.onBless && (p.blessed || priest(p)))) peds++; // skal man velsigne mange, kommer det nye for dem som er velsignet
  if (!G.inside && peds < want && Math.abs(f.x) < 340 && Math.abs(f.z) < 340) spawnPed();
  for (let i = G.people.length - 1; i >= 0; i--) {
    const p = G.people[i]; p.aim -= dt; p.shout -= dt; p.stun = (p.stun || 0) - dt; p.actT = (p.actT || 0) - dt; if (p.dance > 0) p.dance -= dt;
    if (p === G.player || p.car || p.fixed || (G.inside && p.kind !== 'duo')) continue;
    const d = dist(p, f);
    if ((p.kind === 'ped' || p.kind === 'verge') && d > 125) { G.people.splice(i, 1); continue; }
    if (p.state === 'fall') { p.tilt = damp(p.tilt, 1, 9, dt); if (p.grounded) { p.vx *= 0.92; p.vz *= 0.92; p.timer -= dt; } moveBody(p, dt); if (p.timer <= 0) { p.state = 'up'; } continue; }
    if (p.state === 'up') { p.tilt = damp(p.tilt, 0, 6, dt); p.vx = p.vz = 0; if (p.tilt < 0.04) { p.tilt = 0; p.state = p.base || 'walk'; if (p.kind === 'ped') p.scared = 4; } continue; }
    if (p.dance > 0) { p.vx = p.vz = 0; moveBody(p, dt); if (Math.random() < dt * 5) puff(p.x, p.y + 2, p.z, { color: pick([0xffe08a, 0xffa8d8]), vy: 1.4, spread: 1, life: 0.8, size: 0.14 }); continue; }
    let tx = null, tz, sp = 0;
    if (p.kind === 'ped') {
      const c = corner(p); tx = c.x; tz = c.z; sp = p.pace; if (Math.hypot(tx - p.x, tz - p.z) < 1.2) nextCorner(p);
      // Små pauser: telefonen ringer, noe er morsomt, eller de vinker til deg.
      if (p.actT <= 0 && !(p.scared > 0) && Math.random() < dt * 0.05) { p.act = d < 9 ? 'wave' : pick(['phone', 'phone', 'laugh', 'look']); p.actT = p.act === 'phone' ? rand(6, 12) : rand(2, 4); p.stand = p.act !== 'phone' || Math.random() < 0.5; }
      if (p.actT > 0) { if (p.scared > 0) p.actT = 0; else if (p.stand) { sp = 0; p.face = p.act === 'wave'; } }
      if (p.scared > 0) { p.scared -= dt; sp = 4; }
      const cr = G.car; if (cr && d < 12 && Math.hypot(cr.vx, cr.vz) > 9) { const s = Math.sin(cr.h), k = Math.cos(cr.h), dx = p.x - cr.x, dz = p.z - cr.z, fw = dx * s + dz * k, l = dx * k - dz * s; if (fw > 0 && Math.abs(l) < 2.6) { const g = Math.sign(l || 1); tx = p.x + k * g * 5; tz = p.z - s * g * 5; sp = 4.6; } }
      p.say -= dt; if (d < 4 && p.say <= 0 && Math.random() < dt * 0.25) { bubble(p, line('chat')); p.say = 20; }
      if (p.stuck > 1.6) { p.dir *= -1; nextCorner(p); p.stuck = 0; }
    } else if (p.kind === 'verge') {
      tx = f.x; tz = f.z; sp = CHASE.run[heat()]; p.say -= dt; if (d < 16 && p.say <= 0) { bubble(p, line('verge')); p.say = rand(4, 9); }
      if (G.sin < 1 || p.blessed) { p.kind = 'ped'; adopt(p); continue; }
      // De er ikke i form: etter en spurt må de stoppe og puste, og da kommer dere unna.
      p.wind ??= rand(6, 10); if ((p.wind -= dt) < 0) { if (p.wind < -2.4) p.wind = rand(6, 10); else { sp = 0; if (!p.puffed) { p.puffed = true; bubble(p, pick(['Puh … vent litt …', 'Hold … i hjørnesteinen …', 'Jeg er … organist, egentlig …'])); } } } else p.puffed = false;
      // Bare én kaster om gangen. Han stopper og tar sikte først, så det går an å hoppe unna.
      if (p.cast > 0) { sp = 0; p.aim = 0.3; if ((p.cast -= dt) <= 0) G.throwBook(p); } else if (heat() >= 3 && !G.bookT && sp && d < 18 && d > 6) { G.bookT = CHASE.book[heat()]; p.cast = 0.7; }
      if (d < 1.4) sp = 0;
    } else if (p.kind === 'duo') { // makkeren følger etter. companion.js bestemmer hvordan
      if (G.partnerStep) { G.partnerStep(p, dt); continue; }
      const o = G.player, m = dist(p, o); if (m > 40 && G.car) { p.car = G.car; p.pose = 'sit'; continue; } if (m > 40) { p.x = o.x - Math.sin(o.h) * 2; p.z = o.z - Math.cos(o.h) * 2; p.y = groundH(p.x, p.z); }
      if (m > 2.6) { tx = o.x; tz = o.z; sp = m > 6 ? 8 : m > 3.6 ? 5 : 2; }
    } else if (p.goal) { tx = p.goal.x; tz = p.goal.z; sp = p.goalSpeed || 3; if (Math.hypot(tx - p.x, tz - p.z) < (p.goalR || 1.2)) sp = 0; }
    let vx = 0, vz = 0;
    if (tx !== null && sp > 0) { const a = Math.atan2(tx - p.x, tz - p.z) + (p.dodge > 0 ? p.side * 1.2 : 0); vx = Math.sin(a) * sp; vz = Math.cos(a) * sp; p.h = dampAngle(p.h, a, 9, dt); } else if (p.face) p.h = dampAngle(p.h, Math.atan2(f.x - p.x, f.z - p.z), 5, dt);
    p.vx = damp(p.vx, vx, 10, dt); p.vz = damp(p.vz, vz, 10, dt); const ox = p.x, oz = p.z; moveBody(p, dt); p.dodge = (p.dodge || 0) - dt;
    if (sp > 0 && Math.hypot(p.x - ox, p.z - oz) < sp * dt * 0.3) { p.stuck = (p.stuck || 0) + dt; if (p.stuck > 0.35 && p.dodge <= 0) { p.dodge = 0.7; p.side = Math.random() < 0.5 ? 1 : -1; } } else p.stuck = Math.max(0, (p.stuck || 0) - dt);
    if (p.y < WATER - 1.3) { if (p.kind === 'ped' || p.kind === 'verge') G.people.splice(i, 1); }
  }
  // Folk skubber hverandre forsiktig unna.
  const P = G.people; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (a.car || b.car || a.close || b.close) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001 && Math.abs(a.y - b.y) < 1) { const m = (0.6 - d) / 2 / d; if (a !== G.player) { a.x -= dx * m; a.z -= dz * m; } if (b !== G.player) { b.x += dx * m; b.z += dz * m; } } }
}
export function adopt(p) { p.bi = clamp(Math.floor(p.x / 72 + 4), 0, 7); p.bj = clamp(Math.floor(p.z / 72 + 4), 0, 7); p.ci = Math.floor(rand(0, 4)); p.off = 26; p.dir = 1; p.pace = 1.4; p.base = 'walk'; }

export function renderPeople() {
  const c = G.camera.position, far = G.settings.quality === 'low' ? 80 : 135;
  for (const p of G.people) { if (p.hidden) continue; if (p.car) { if (!p.car.T.open) continue; } const d = Math.hypot(p.x - c.x, p.y + 1 - c.y, p.z - c.z); if (d < far) drawPerson(p, d); }
}
