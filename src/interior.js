import * as THREE from 'three';
import { G, dist, pick } from './util.js';
import { Geo, Batch, canvasTex } from './gfx.js';
import { PLACES, doors, groundH, blocked, INSIDE_X } from './world.js';
import { makePerson, removePerson } from './people.js';
import { bubble, prompt, choose, toast } from './hud.js';
import { sfx } from './audio.js';
import { I, tap } from './input.js';
import { ting3d, initKit, buildRoom, daylight } from './roomkit.js';
import { ROOMS, HOMES, here, fade } from './rooms.js';
import './shops.js';
import './ark.js';
import './library.js';
import './hjem.js';
import { dress } from './wardrobe.js';

// Rommene ligger langt øst for byen og vises bare når noen er inne i dem. Innredningen står i rooms.js.
// Et rom møbleres først når noen går inn (eller spør etter points), så oppstarten blir rask på mobil.
// Flere dører kan dele samme rom. G.inside husker hvor man skal ut igjen.
export const rooms = {}; let lamp, dots, greet = 0;
const key = (t) => (G.touch ? `«Bruk»: ${t}` : `[E] ${t}`);

class Room {
  constructor(id, S, i) { Object.assign(this, { id, W: S.W, D: S.D, H: S.H, music: S.music, x: INSIDE_X + 100 + i * 90, z: 0, pointList: [], seatList: [], built: false }); this.door = { x: this.x, z: S.D / 2 - 0.7 }; this.start = S.D / 2 - (S.start || 3.6); }
  furnish() { if (!this.built) { this.built = true; this.grp = buildRoom(this, ROOMS[this.id]); this.grp.visible = false; } return this; }
  get points() { return this.furnish().pointList; }
  get seats() { return this.furnish().seatList; }
}

export function initInterior() {
  lamp = new THREE.PointLight(0xffe2b8, 0, 70, 1.1); G.scene.add(lamp); here.lamp = lamp; initKit(lamp);
  const soft = canvasTex(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 2, 16, 16, 16); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  dots = new Batch(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0.55 }), 80, false);
  Object.entries(ROOMS).forEach(([id, S], i) => (rooms[id] = new Room(id, S, i)));
  // Hvert trehus får sin egen type, alltid den samme, og aldri lik den ved siden av
  doors.filter((d) => d.id === 'stue').forEach((d, i) => { const t = HOMES[(i * 5 + Math.floor(i / 6)) % 6], v = Math.floor(i / 6), N = ROOMS[t].name; Object.assign(d, { id: t, variant: v, name: N[v % N.length] }); });
  // Dører på utsiden
  const d = (k, x, z, id, name) => doors.push({ key: k, x, z, id, name });
  d('church', -36, -15, 'church', 'Allmennkirken'); d('stave', 0, -493.6, 'stavkirke', 'Stavkirken'); d('bedehus', -180, -171.2, 'bedehus', 'Bedehuset Ebeneser'); d('home', -114, 60, 'home', 'Kollektivet'); d('alder', 252, 108.7, 'lounge', 'Metusalem omsorgssenter'); d('mammon', 36, 53.2, 'mammon', 'Mammon Tower');
  for (const [k, x, z] of [['bonnpris', -180, 105.6], ['remi', 108, 105.6], ['nadesen', 108, -110.4], ['kana', -108, -110.4], ['klaer', -180, -38.4], ['bil', -180, 33.6], ['bibliotek', -108, -30.6], ['gas', 180, -42.6]]) d(k, x, z, k, PLACES[k].name); d('ark', PLACES.ark.x, 369.6, 'ark', 'Arken'); doors.at(-1).back = true; [['paradis', 'Paradis Hotell'], ['jordan', 'Jordan Spa'], ['kapernaum', 'Club Kapernaum'], ['manna', 'Motell Manna']].forEach(([id, n], i) => d('hotel' + i, 36 + i * 72, 268.8, id, n));
  const ut = ting3d((_, k) => { for (const [x, z] of [[-114, 58.62], [36, 51.95], [252, 107.06], ...[0, 1, 2, 3].map((i) => [36 + i * 72, 267.4]), [180, -43.86], [-180, 104.2], [108, 104.2], [108, -111.8], [-108, -111.8], [-180, -39.8], [-180, 32.2]]) { const o = k.at(x, z), y = 0.15, D0 = 0x3a2a4a; o.m('lakk'); for (const s of [-1, 1]) o.box(s * 0.85, y, 0.02, 0.2, 2.5, 0.16, 0xf2ece0); o.box(0, y + 2.4, 0.02, 1.9, 0.2, 0.18, 0xf2ece0).box(0, y + 2.6, 0.03, 2.04, 0.06, 0.24, 0xf2ece0).m('stein').box(0, y - 0.02, 0.1, 1.7, 0.06, 0.34, 0xa8a49c).m('lakk').box(0, y, 0.02, 1.5, 2.4, 0.08, k.mix(D0, 0, 0.5)); for (const s of [-1, 1]) { o.m('tre').box(s * 0.372, y + 0.03, 0.07, 0.735, 2.35, 0.05, D0); k.luke(o, s * 0.372, y + 0.2, 0.1, 0.5, 0.75, D0, 'tre'); o.glow(s * 0.372, y + 1.15, 0.098, 0.46, 1.0, 0.012, 0x6e4a26, { r: 0 }).m('lakk'); for (const t of [-1, 1]) o.box(s * 0.372 + t * 0.25, y + 1.1, 0.105, 0.04, 1.1, 0.03, k.mix(D0, 0xffffff, 0.12)).box(s * 0.372, t < 0 ? y + 1.1 : y + 2.16, 0.105, 0.54, 0.04, 0.03, k.mix(D0, 0xffffff, 0.12)); o.box(s * 0.372, y + 1.64, 0.105, 0.48, 0.025, 0.02, k.mix(D0, 0xffffff, 0.12)).m('gull').ror([[s * 0.07, y + 0.95, 0.1], [s * 0.07, y + 0.95, 0.16], [s * 0.07, y + 1.3, 0.16], [s * 0.07, y + 1.3, 0.1]], 0.014, 0xd8b45a, 7); } o.m('gull').box(0, 2.88, 0.1, 1.9, 0.05, 0.12, 0xb8923a).glow(0, 2.845, 0.1, 1.84, 0.04, 0.08, 0xffc04d, { bottom: true }); } }); G.scene.add(ut); dress();
}
const place = (x, z, h) => { for (const [i, p] of [G.player, G.duo[1 - G.active]].entries()) { Object.assign(p, { x: x + i * 0.9, z, vx: 0, vz: 0, vy: 0, h, tilt: 0, state: 'idle', grounded: true }); p.y = groundH(p.x, p.z); } G.cam.yaw = h; G.cam.pitch = 0.12; };
export function enterRoom(d) {
  if (G.inside) leaveRoom(true); const r = rooms[d.id].furnish(), S = ROOMS[d.id];
  G.inside = { id: r.id, x: r.x, z: 0, W: r.W, D: r.D, H: r.H, music: r.music, name: d.name, key: d.key, variant: d.variant || 0, out: { x: d.x, z: d.z, h: 0, back: d.back } };
  r.show(); place(r.x, r.start, Math.PI); fade(); sfx('door'); lamp.position.set(r.x, r.H * 0.62, 0); lamp.color.set(S.tint || 0xffe8c8); here.base = lamp.intensity = S.light; toast(d.name, d.id === 'church' && G.sin >= 1 ? 'Kirkeasyl! Her får ingen tatt deg.' : '', 2200);
  S.people?.((x, z, look, o = {}) => { const p = makePerson('flock', r.x + x, z, look); Object.assign(p, { state: 'idle', base: 'idle', y: 0, fixed: true, h: 0 }, o); p.home = { x: p.x, z: p.z }; here.folk.push(p); return p; }, r); greet = 0.9;
}
export function leaveRoom(silent) {
  const i = G.inside; if (!i) return; rooms[i.id].hide(); ROOMS[i.id].leave?.(); here.folk.forEach(removePerson); here.folk = []; lamp.intensity = 0; G.inside = null; G.warm = 1.5; if (silent) return;
  place(i.out.x, i.out.z, i.out.back ? Math.PI : 0); if (blocked(G.duo[1 - G.active].x, G.duo[1 - G.active].z)) G.duo[1 - G.active].x -= 1.8; fade(); sfx('door');
}
G.leaveRoom = leaveRoom; G.enterRoom = (k) => enterRoom(doors.find((d) => d.key === k));
const M = new THREE.Matrix4(), W = new THREE.Color(0xffffff);
function live(r, dt) { // det som rører seg i rommet
  const S = ROOMS[r.id]; daylight(); S.frame?.(r, dt); if (greet > 0 && (greet -= dt) <= 0 && S.greet && here.folk[0]) bubble(here.folk[0], pick(S.greet));
  for (const q of here.folk) { q.x = q.home.x; q.z = q.home.z; } for (const q of [...G.duo, ...here.folk]) if (!(q.hidden && q.kind === 'duo')) dots.add(M.makeTranslation(q.x, 0.045, q.z), W);
}
// Går spilleren inn mot døra? dir er retningen gjennom døra langs z.
const pushing = (p, dir) => Math.hypot(I.x, I.y) > 0.3 && Math.cos(p.h) * dir > 0.6 && p.grounded;
export function updateInterior(dt) {
  const p = G.player; if (G.inside) live(rooms[G.inside.id], dt); dots.flush();
  if (G.talking || G.over || G.mode !== 'play') return;
  if (G.inside) {
    const r = rooms[G.inside.id];
    if (Math.abs(p.x - r.door.x) < 1 && p.z > r.D / 2 - 0.9 && pushing(p, 1)) { leaveRoom(); return; }
    let o = null, m = 1e9; for (const q of r.points) { if (q.av?.()) continue; const e = dist(p, q); if (e < q.r && e < m) { m = e; o = q; } } // nærmeste ting vinner
    if (o) { const t = typeof o.label === 'function' ? o.label() : o.label; if (o.menu) choose(o.fn(), t); else { prompt(key(t)); if (tap('use')) o.fn(); } return; }
    if (dist(p, r.door) < 1.5) { prompt(key('Gå ut')); if (tap('use')) leaveRoom(); } return;
  }
  if (G.car || p.state === 'fall') return; for (const d of doors) {
    const dx = Math.abs(d.x - p.x), dir = d.back ? 1 : -1, a = (p.z - d.z) * dir; if (dx > 1.7 || a < -1.7 || a > 2.8) continue; // a: hvor langt inn mot veggen
    if (d.egen && !G.save.hus) { prompt(key('Flytt inn på Fredheim')); if (tap('use')) G.flyttInn(); return; }
    prompt(key(`Gå inn: ${d.name}`)); if (tap('use') || (dx < 1.4 && a > 0 && pushing(p, dir) && blocked(p.x, p.z + dir * 0.6))) enterRoom(d); return;
  }
}
