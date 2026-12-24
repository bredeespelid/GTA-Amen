import * as THREE from 'three';
import { G, dist, pick, rand, writeSave } from './util.js';
import { Geo, puff } from './gfx.js';
import { PLACES, addBoxCollider, doors, groundH, blocked, INSIDE_X } from './world.js';
import { makePerson, removePerson, randomLook, LOOKS } from './people.js';
import { bubble, popup, prompt, choose, toast } from './hud.js';
import { sfx } from './audio.js';
import { I, tap } from './input.js';
import { members, organMenu, boxMenu, boxTitle } from './church.js';

// Rommene ligger langt øst for byen og vises bare når noen er inne i dem.
// Flere dører kan dele samme rom. G.inside husker hvor man skal ut igjen.
export const rooms = {}; let lamp, folk = []; const gifts = new Set();
const key = (t) => (G.touch ? `«Bruk»: ${t}` : `[E] ${t}`);
const OUTFITS = [[0x1f3557, 0xd8336f], [0x8a1f2a, 0x2f6e4a], [0xf2efe6, 0x4a3a7a], [0x2f6e4a, 0xffc04d], [0x222228, 0xf2efe6]];
const dress = () => G.duo.forEach((p, i) => (p.look.shirt = OUTFITS[G.save.outfit || 0][i]));

function room(id, W, D, H, wall, floor, light, build) {
  const x = INSIDE_X + 100 + Object.keys(rooms).length * 90, z = 0, g = new Geo(), n = new Geo(), grp = new THREE.Group(), r = { id, x, z, W, D, H, light, grp, points: [], seats: [], door: { x, z: D / 2 - 0.7 } };
  g.box(x, -0.3, z, W, 0.3, D, floor); g.box(x, H, z, W, 0.3, D, 0xe9e2d4, { bottom: true });
  for (const [a, b, w, d] of [[0, -D / 2 - 0.2, W + 0.8, 0.4], [0, D / 2 + 0.2, W + 0.8, 0.4], [-W / 2 - 0.2, 0, 0.4, D], [W / 2 + 0.2, 0, 0.4, D]]) { g.box(x + a, 0, z + b, w, H, d, wall); g.box(x + a * 0.995, 0, z + b * 0.995, w, 0.18, d, 0xf2ece0); addBoxCollider(x + a, z + b, w, d); }
  g.box(x, 0, D / 2 - 0.04, 1.7, 2.5, 0.12, 0xf2ece0); g.box(x, 0, D / 2 - 0.1, 1.35, 2.3, 0.1, 0x5b3a22); n.box(x, 2.62, D / 2 - 0.08, 0.7, 0.24, 0.08, 0x5dff9a);
  const solid = (dx, dz, w, d, h, col, y = 0) => { g.box(x + dx, y, z + dz, w, h, d, col); if (y < 1) addBoxCollider(x + dx, z + dz, w, d, y + h); };
  const point = (dx, dz, label, fn, rad = 1.9) => r.points.push({ x: x + dx, z: z + dz, r: rad, label, fn, menu: label !== undefined && (typeof label === 'function' || fn === organMenu) }), windows = (col, zs, h = 1.5, y = 1.3) => { for (const s of [-1, 1]) for (const q of zs) { g.box(x + s * (W / 2 - 0.04), y - 0.12, z + q, 0.1, h + 0.24, 1.64, 0xffffff); n.box(x + s * (W / 2 - 0.08), y, z + q, 0.1, h, 1.4, Array.isArray(col) ? col[(Math.abs(q * 3) | 0) % col.length] : col); } };
  build({ g, n, x, z, W, D, H, solid, point, windows, r });
  const m = g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false); m.receiveShadow = false; grp.add(m, n.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); grp.visible = false; G.scene.add(grp); rooms[id] = r;
}
const cross = (g, x, y, z, s, c) => { g.box(x, y, z, s * 0.14, s, 0.12, c); g.box(x, y + s * 0.6, z, s * 0.62, s * 0.14, 0.12, c); };
const pray = () => { G.hp = 100; if (G.sin > 0) G.sin = 0; sfx('amen'); popup('Fred være med deg', '#ffe08a'); for (let i = 0; i < 24; i++) puff(G.player.x, 1.5, G.player.z, { color: 0xffe08a, vy: 2, spread: 3, life: 1, size: 0.2, glow: 1.6 }); };
const nap = (h) => { G.hour = h; G.hp = 100; writeSave(); fade(); toast('God morgen, Nådevik', 'Full helse. Spillet er lagret.'); };

export function initInterior() {
  lamp = new THREE.PointLight(0xffe2b8, 0, 70, 1.1); G.scene.add(lamp);
  const altar = ({ g, n, x, D, solid, point }, w, y) => { g.box(x, 0, -D / 2 + 2, w, 0.16, 4, 0x8a2436); solid(0, -D / 2 + 1.6, 2.6, 1, 1, 0xf2ece0); g.box(x, 0.98, -D / 2 + 1.6, 2.8, 0.08, 1.2, 0xffffff); for (const s of [-1, 1]) { g.cyl(x + s, 1.06, -D / 2 + 1.6, 0.06, 0.06, 0.5, 8, 0xfff8e0); n.cyl(x + s, 1.56, -D / 2 + 1.6, 0.05, 0, 0.16, 6, 0xffb340); } cross(n, x, y, -D / 2 + 0.12, 2.6, 0xffe08a); point(0, -D / 2 + 3, 'Be en stille bønn', pray); };
  const pews = ({ r, solid, x }, rows, z0, off, w) => { for (let i = 0; i < rows; i++) for (const s of [-1, 1]) { const z = z0 + i * 1.9; solid(s * off, z, w, 0.5, 0.45, 0x8a5a36); solid(s * off, z + 0.3, w, 0.1, 1, 0x7a4c2c); for (let k = 0; k < Math.floor(w / 1.1); k++) r.seats.push({ x: x + s * off + (k - (Math.floor(w / 1.1) - 1) / 2) * 1.1, z: z + 0.02 }); } };
  room('church', 18, 32, 11, 0xf0e9da, 0xa89880, 260, (o) => {
    const { g, n, x, solid, point, windows } = o; altar(o, 12, 4.4); pews(o, 8, -6.5, 4.4, 5.6); windows([0xff7aa8, 0x6fd0f0, 0xffc860, 0x90e0a0], [-9, -4, 1, 6, 11], 5, 2.6); g.box(x, 0, 2, 2, 0.02, 26, 0x9c2c40); g.box(x, 0.0, -11, 2, 0.02, 3, 0x9c2c40);
    for (const s of [-1, 1]) for (const z of [-7, 0, 7]) { g.cyl(x + s * 7.9, 0, z + 1, 0.35, 0.3, 11, 10, 0xe2d8c4); addBoxCollider(x + s * 7.9, z + 1, 0.6, 0.6); }
    solid(6.2, -12, 2.6, 1.1, 1.3, 0x6b4428); g.box(x + 6.2, 0.95, -11.3, 2, 0.1, 0.5, 0xffffff); solid(6.2, -10.4, 1.4, 0.5, 0.5, 0x6b4428); for (let k = 0; k < 13; k++) { const h = 3 + Math.abs(k - 6) * 0.42; g.cyl(x + 4 + k * 0.36, 1.3, -14.6, 0.15, 0.15, h, 8, 0xdcae55); } solid(6.2, -14.6, 5, 0.8, 1.3, 0x5b3a22);
    point(6.2, -9.4, 'Spill orgel', organMenu, 2.1); solid(4, 12.4, 0.7, 0.5, 1.05, 0x8a5a36); g.box(x + 4, 1.05, 12.4, 0.8, 0.12, 0.6, 0xd9ab55); cross(n, x + 4, 0.35, 12.68, 0.5, 0xffe08a); point(4, 11.6, boxTitle, boxMenu, 1.7); for (const z of [-5, 3, 10]) for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; n.box(x + Math.cos(a) * 1.1, 6.4, z + Math.sin(a) * 1.1, 0.12, 0.26, 0.12, 0xffe2a0); }
  });
  room('chapel', 10, 18, 6, 0x9a6a3c, 0x6f4a2a, 90, (o) => { altar(o, 7, 2.4); pews(o, 4, -3.4, 2.7, 3.4); o.windows(0xffe6b0, [-4, 0, 4]); });
  room('shop', 20, 16, 4.4, 0xeef0ee, 0xd8dcdc, 130, ({ g, n, x, solid, point }) => {
    const c = [0xd84a4a, 0xffc04d, 0x3f7d58, 0x4a7ac0, 0xe88ab0, 0xf2ece0]; for (const dx of [-6.4, -2.6, 1.2]) { solid(dx, -1.6, 1, 8, 1.9, 0xb8bcc0); for (let y = 0; y < 3; y++) for (let k = 0; k < 13; k++) for (const s of [-1, 1]) g.box(x + dx + s * 0.42, 0.3 + y * 0.55, -5.3 + k * 0.6, 0.3, 0.34, 0.42, c[(k * 5 + y * 2 + s + 9) % 6]); }
    solid(6.6, 2.4, 1.2, 4.4, 1, 0xc4161c); g.box(x + 6.6, 1, 2.4, 1.4, 0.06, 4.6, 0x2f3338); g.box(x + 6.6, 1.06, 1.4, 0.5, 0.4, 0.5, 0x2f3338); solid(0, -7.4, 16, 0.9, 2.3, 0xe4eaee); n.box(x, 0.4, -6.92, 15.4, 1.6, 0.04, 0xbfe8ff); for (const a of [-5, 0, 5]) n.box(x + a, 4.3, 0, 0.3, 0.06, 13, 0xffffff); point(5, 2.4, () => G.inside.name, () => G.goods(), 2);
  });
  const sofa = ({ solid }, dx, dz, c) => { solid(dx, dz, 2.6, 1, 0.5, c); solid(dx, dz + 0.45, 2.6, 0.25, 1.05, c); };
  room('home', 14, 11, 3.6, 0xd9c7ae, 0x9a7048, 70, (o) => {
    const { g, n, x, solid, point, windows } = o; windows(0xbfe0ff, [-3, 1]); g.box(x, 0, 0.4, 5, 0.03, 3.4, 0xb8405a); sofa(o, 0, 2, 0x3f5f7d); solid(0, 0.3, 1.5, 0.8, 0.45, 0x7a4c2c); solid(0, -5.1, 3, 0.5, 0.6, 0x5b3a22); g.box(x, 0.7, -5.2, 2.2, 1.25, 0.1, 0x111111); n.box(x, 0.78, -5.13, 2.05, 1.08, 0.02, 0x7a6aff); for (const s of [-1, 1]) { solid(s * 5.6, -4, 2, 2.4, 0.5, 0xf2ece0); g.box(x + s * 5.6, 0.5, -3.6, 2, 0.12, 1.6, s > 0 ? 0xd8336f : 0x1f3557); g.box(x + s * 5.6, 0.5, -4.9, 1.2, 0.18, 0.5, 0xffffff); }
    solid(-6.3, 2.6, 1.1, 2.6, 2.3, 0x8a5a36); solid(6.3, 2.8, 1, 3.6, 1, 0xe8e4da); g.box(x + 6.3, 1, 2.8, 1.1, 0.08, 3.7, 0x4a5058); g.cyl(x + 6.3, 1.08, 2, 0.28, 0.28, 0.1, 12, 0x222222);
    point(5, -2.2, 'Sov til i morgen', () => nap(8)); point(-5, 2.6, 'Bytt klær', () => { G.save.outfit = ((G.save.outfit || 0) + 1) % OUTFITS.length; dress(); sfx('door'); popup('Kirkefint!', '#ffe08a'); writeSave(); }); point(5, 2.8, 'Stek vafler', () => { if (G.save.waffles >= 15) { popup('Kjøleskapet sier stopp ved 15', '#ffc04d'); return; } G.save.waffles = 15; sfx('coin'); popup('Nystekte vafler: 15', '#ffc04d'); });
  });
  room('stue', 11, 10, 3.2, 0xcfdccf, 0xa87c50, 60, (o) => {
    const { g, n, x, solid, point, windows } = o; windows(0xd4e8ff, [-2, 2]); g.box(x, 0, 0, 4.4, 0.03, 3, 0x7a5a9a); sofa(o, -2.6, 1.6, 0x8a6a4a); solid(-2.6, 0, 1.4, 0.8, 0.45, 0x7a4c2c); solid(3.6, -4.2, 1.6, 1.2, 2.4, 0x55504c); n.box(x + 3.6, 0.35, -3.58, 0.9, 0.7, 0.04, 0xff8a30); solid(-3.8, -4.5, 2.8, 0.6, 2, 0x8a5a36); for (let k = 0; k < 9; k++) g.box(x - 5 + k * 0.29, 1.2, -4.18, 0.2, 0.5, 0.1, [0x8a1f2a, 0x1f3557, 0x2f6e4a][k % 3]); g.box(x, 1.3, -4.93, 1.3, 1, 0.08, 0xd9ab55); g.box(x, 1.38, -4.88, 1.14, 0.84, 0.06, 0x6fa8c8);
    solid(3.2, 1.4, 1.5, 1.5, 0.75, 0x9a7048); point(0, -2.4, 'Hils på', () => { const h = folk[0]; if (!h) return; const k = G.inside.key; if (gifts.has(k)) { bubble(h, pick(['Kom gjerne igjen!', 'Hils biskopen!', 'Lukk døra, det trekker.'])); return; } gifts.add(k); G.save.waffles += 3; sfx('coin'); bubble(h, pick(['Så koselig! Ta med noen vafler.', 'Nei, er det dere! Kaffe?', 'Endelig noen som ikke selger strøm.', 'Jeg har ventet besøk siden 1998.'])); popup('+3 vafler', '#ffc04d'); }, 2.6);
  });
  room('lounge', 18, 13, 3.8, 0xe8d6b4, 0x8a9a7a, 110, (o) => { const { r, x, solid, point, windows, n } = o; windows(0xffecc0, [-4, 0, 4]); for (const [a, b] of [[-5, -3], [0, -3], [5, -3], [-5, 2], [5, 2]]) { solid(a, b, 1.5, 1.5, 0.75, 0x9a7048); for (const s of [-1, 1]) { solid(a + s * 1.4, b, 0.6, 0.6, 0.45, 0xa8404f); r.seats.push({ x: x + a + s * 1.4, z: b, h: -s * Math.PI / 2 }); } } n.box(x, 2, -6.4, 3, 0.9, 0.06, 0x8c4bff); point(0, -4.8, 'Ta en kopp kirkekaffe', () => { G.hp = 100; sfx('coin'); popup('Svart som synden. Full helse.', '#9dffb0'); }); });
  room('lobby', 18, 14, 5, 0x2b2440, 0xd8d2c8, 120, (o) => { const { g, n, x, solid, point } = o; solid(0, -4.4, 6, 1.1, 1.1, 0xd4a017); g.box(x, 1.1, -4.4, 6.3, 0.08, 1.3, 0x17151c); for (const s of [-1, 1]) { sofa(o, s * 5.6, 2.4, 0xd8336f); solid(s * 8, -5.8, 0.9, 0.9, 0.7, 0xf2ece0); g.cyl(x + s * 8, 0.7, -5.8, 0.7, 0, 1.9, 7, 0x3f9a55); n.box(x + s * 8.94, 1, 0, 0.06, 0.12, 11, 0xff5db1); n.box(x + s * 8.94, 3.6, 0, 0.06, 0.12, 11, 0x4fd8c4); } n.box(x, 2.6, -6.94, 6, 0.14, 0.06, 0xffc04d); n.box(x, 3.9, -6.94, 6, 0.14, 0.06, 0xffc04d); g.box(x, 0, 1, 3, 0.03, 9, 0x8a2436); point(0, -2.9, 'Snakk i resepsjonen', () => { const h = folk[0]; if (G.inside.name === 'Mammon Tower') bubble(h, pick(['Herr Mammon tar kun imot avtaler. Og gull.', 'Utsikten koster 400 kroner. Å gå koster 200.', 'Heisen har betalingsmur.'])); else if (G.save.kr < 100) bubble(h, 'Rom koster 100 kroner. Krybba er gratis.'); else { G.save.kr -= 100; nap(9); } }, 2.2); });
  // Dører på utsiden
  const d = (k, x, z, id, name) => doors.push({ key: k, x, z, id, name });
  d('church', -36, -15, 'church', 'Allmennkirken'); d('stave', 0, -493.6, 'chapel', 'Stavkirken'); d('bedehus', -180, -171.2, 'chapel', 'Bedehuset Ebeneser'); d('home', -114, 60, 'home', 'Kollektivet'); d('alder', 252, 108.7, 'lounge', 'Metusalem omsorgssenter'); d('mammon', 36, 53.2, 'lobby', 'Mammon Tower');
  for (const [k, x, z] of [['bonnpris', -180, 105.6], ['remi', 108, 105.6], ['nadesen', 108, -110.4], ['kana', -108, -110.4], ['gas', 180, -42.6]]) d(k, x, z, 'shop', PLACES[k].name); ['Paradis Hotell', 'Jordan Spa', 'Club Kapernaum', 'Motell Manna'].forEach((n, i) => d('hotel' + i, 36 + i * 72, 268.8, 'lobby', n));
  const g = new Geo(), n = new Geo(); for (const [x, z] of [[-114, 58.62], [36, 51.95], [252, 107.06], ...[0, 1, 2, 3].map((i) => [36 + i * 72, 267.4]), [180, -43.86], [-180, 104.2], [108, 104.2], [108, -111.8], [-108, -111.8]]) { g.box(x, 0.15, z, 1.9, 2.6, 0.12, 0xf2ece0); g.box(x, 0.15, z + 0.06, 1.5, 2.35, 0.1, 0x3a2a4a); n.box(x, 2.82, z + 0.08, 1.9, 0.1, 0.1, 0xffc04d); } G.scene.add(g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })), n.mesh(G.neonMat, false)); dress();
}
function fade() { const e = document.getElementById('fade'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
const place = (x, z, h) => { for (const [i, p] of [G.player, G.duo[1 - G.active]].entries()) { Object.assign(p, { x: x + i * 0.9, z, vx: 0, vz: 0, vy: 0, h, tilt: 0, state: 'idle', grounded: true }); p.y = groundH(p.x, p.z); } G.cam.yaw = h; G.cam.pitch = 0.12; };
export function enterRoom(d) {
  const r = rooms[d.id]; G.inside = { ...r, name: d.name, key: d.key, out: { x: d.x, z: d.z, h: 0, back: d.back } }; r.grp.visible = true; place(r.x, r.D / 2 - (d.id === 'home' ? 1.8 : 3.6), Math.PI); fade(); sfx('door'); lamp.position.set(r.x, r.H * 0.8, 0); lamp.intensity = r.light * 0.5; toast(d.name, d.id === 'church' && G.sin >= 1 ? 'Kirkeasyl! Her får ingen tatt deg.' : '', 2200);
  const put = (x, z, look, o = {}) => { const p = makePerson('flock', x, z, look); Object.assign(p, { state: 'idle', base: 'idle', y: 0, fixed: true, h: 0 }, o); folk.push(p); return p; };
  if (d.id === 'church') { const n = Math.min(r.seats.length, 3 + Math.floor(members() / 3)); [...r.seats].sort(() => Math.random() - 0.5).slice(0, n).forEach((s) => put(s.x, s.z, randomLook(), { pose: 'sit', h: Math.PI, blessed: true })); put(r.x - 3.6, -13, LOOKS.bodil); if (G.save.church.kor) for (let i = 0; i < 4; i++) put(r.x - 7 + i * 1.1, -10.6 - (i % 2) * 0.4, LOOKS.kor, { h: 0.5 }); }
  if (d.id === 'chapel') r.seats.filter(() => Math.random() < 0.35).forEach((s) => put(s.x, s.z, randomLook(), { pose: 'sit', h: Math.PI })); if (d.id === 'lounge') r.seats.forEach((s) => put(s.x, s.z, { ...randomLook(), hair: 0xe4e2dc, lue: 0, bag: 0 }, { pose: 'sit', h: s.h }));
  if (d.id === 'shop') { put(r.x + 8, 2.4, { ...randomLook(), shirt: 0xc4161c }, { h: -Math.PI / 2 }); put(r.x - 4.5, -1, randomLook(), { h: 1.6 }); } if (d.id === 'stue') put(r.x, -3.9, randomLook()); if (d.id === 'lobby') put(r.x, -5.6, { ...randomLook(), shirt: 0x17171c, collar: 0xffffff });
}
export function leaveRoom(silent) {
  const i = G.inside; if (!i) return; rooms[i.id].grp.visible = false; folk.forEach(removePerson); folk = []; lamp.intensity = 0; G.inside = null; G.warm = 1.5; if (silent) return;
  place(i.out.x, i.out.z, i.out.back ? Math.PI : 0); if (blocked(G.duo[1 - G.active].x, G.duo[1 - G.active].z)) G.duo[1 - G.active].x -= 1.8; fade(); sfx('door');
}
G.leaveRoom = leaveRoom;
// Går spilleren inn mot døra? dir er retningen gjennom døra langs z.
const pushing = (p, dir) => Math.hypot(I.x, I.y) > 0.3 && Math.cos(p.h) * dir > 0.6 && p.grounded;
export function updateInterior(dt) {
  if (G.talking || G.over || G.mode !== 'play') return; const p = G.player;
  if (G.inside) {
    const r = rooms[G.inside.id]; for (const q of folk) if (q.dance <= 0 && r.id === 'church' && Math.random() < dt * 0.02) q.dance = 2;
    if (Math.abs(p.x - r.door.x) < 1 && p.z > r.D / 2 - 0.75 && pushing(p, 1)) { leaveRoom(); return; }
    for (const o of r.points) if (dist(p, o) < o.r) { if (o.menu) { choose(o.fn(), typeof o.label === 'function' ? o.label() : o.label); return; } prompt(key(o.label)); if (tap('use')) o.fn(); return; }
    if (dist(p, r.door) < 1.5) { prompt(key('Gå ut')); if (tap('use')) leaveRoom(); } return;
  }
  if (G.car || p.state === 'fall') return; for (const d of doors) {
    const dx = Math.abs(d.x - p.x), dir = d.back ? 1 : -1, a = (p.z - d.z) * dir; if (dx > 1.7 || a < -1.7 || a > 2.8) continue; // a: hvor langt inn mot veggen
    prompt(key(`Gå inn: ${d.name}`)); if (tap('use') || (dx < 1.4 && a > 0 && pushing(p, dir) && blocked(p.x, p.z + dir * 0.6))) enterRoom(d); return;
  }
}
