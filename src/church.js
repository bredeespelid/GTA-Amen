import * as THREE from 'three';
import { G, dist, pick, clamp, writeSave } from './util.js';
import { Geo, U } from './gfx.js';
import { PLACES, addBoxCollider, groundH } from './world.js';
import { makePerson, removePerson, randomLook, LOOKS } from './people.js';
import { makeCar } from './cars.js';
import { HYMNS, LEVELS, startOrgan } from './organ.js';
import { popup } from './hud.js';
import { sfx } from './audio.js';

// Menigheten vokser med hver person du velsigner. Kollekten brukes på kirken.
const $ = (id) => document.getElementById(id);
export const members = () => G.save.blessed + G.save.members;
const SIZE = [[0, 'Tre gamle damer og en katt'], [10, 'Første benk er full'], [25, 'Folk må dele salmebok'], [50, 'Ståplass i midtgangen'], [100, 'Kø helt til Torget'], [200, 'Vekkelse i hele Nådevik'], [400, 'Større enn Brann stadion']];
export const UPGRADES = [
  { id: 'bod', name: 'Vaffelbod', sub: 'Gratis påfyll til 20 vafler ved kirken', kr: 250, need: 0 },
  { id: 'kor', name: 'Større kor', sub: 'Koret synger ute, og Halleluja rekker lenger', kr: 350, need: 10 },
  { id: 'lys', name: 'Lyskastere', sub: 'Tre lysstråler over byen om natta', kr: 450, need: 20 },
  { id: 'buss', name: 'Turbobuss', sub: 'Menighetsbuss ved kirken, med ekstra trøkk', kr: 600, need: 35 },
  { id: 'tak', name: 'Gulltak', sub: 'Dobbel kollekt hver time', kr: 900, need: 60 },
];
export const has = (id) => !!G.save.church[id];
const vis = {}; let flock = [], choir = [], stallCol = null, lvl = 0;
const SPOTS = []; for (let i = 0; i < 26; i++) SPOTS.push(i < 12 ? { x: -58 + (i % 6) * 8.8 + (i > 5 ? 3.6 : 0), z: i > 5 ? -8.6 : -13.4 } : { x: i % 2 ? -57.5 + (i % 4) : -14.5 - (i % 4), z: -18 - (i - 12) * 2.8 });
const FREE = SPOTS.filter((s) => ['church', 'confess'].every((k) => dist(s, PLACES[k]) > 3.4) && Math.hypot(s.x + 36, s.z + 15) > 2.6 && Math.hypot(s.x + 34, s.z + 13.6) > 2 && Math.hypot(s.x + 28.5, s.z + 13) > 3);
export function initChurch() {
  const cx = -36, cz = -40, gold = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.28 }), add = (k, m) => { m.visible = false; G.scene.add(m); vis[k] = m; };
  let g = new Geo(); g.gable(cx, 14.22, cz, 18, 8.05, 36, 0xffc83a, 'z', 0xffc83a, 0.7); g.gable(cx, 11.22, cz - 4, 34, 5.05, 12, 0xffc83a, 'x', 0xffc83a, 0.7); for (const [x, h, w] of [[0, 32, 8.4], [-10, 20, 6], [10, 20, 6]]) g.cyl(cx + x, h + 0.62, cz + 18, w * 0.74, 0, h * 0.62 + 0.1, 4, 0xffc83a, Math.PI / 4); add('tak', g.mesh(gold));
  g = new Geo(); const x = -28.5, z = -14.6; g.box(x, 0.15, z, 3.6, 1.1, 1.4, 0xd8336f); g.box(x, 1.25, z, 3.8, 0.1, 1.6, 0xfff2d8); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(x + a * 1.7, 0.15, z + b * 0.65, 0.1, 2.6, 0.1, 0xffffff); g.gable(x, 2.7, z, 3.9, 0.8, 2, 0xffc04d, 'x', 0xffc04d, 0.25); for (let i = 0; i < 4; i++) g.cyl(x - 1.2 + i * 0.8, 1.35, z, 0.27, 0.27, 0.08 + (i % 3) * 0.07, 5, 0xd99a3f); add('bod', g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const beam = new THREE.Group(), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { night: U.night }, vertexShader: 'varying float y; void main(){ y=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform float night; void main(){ gl_FragColor=vec4(vec3(1.,.88,.6),pow(1.-y,1.5)*.3*night); }' });
  for (const [dx, y] of [[0, 34], [-10, 21], [10, 21]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(9, 0.8, 170, 20, 1, true).translate(0, 85, 0), m); b.position.set(cx + dx, y, cz + 22); b.userData.s = dx || 4; beam.add(b); } add('lys', beam);
  $('churchclose').onclick = () => G.resume(); lvl = 0; for (const [k, l] of LEVELS.entries()) { const b = document.createElement('button'); b.textContent = l.name; b.onclick = () => { lvl = k; ui(); }; $('olevels').append(b); }
}
export function updateChurch(dt) {
  for (const k in vis) vis[k].visible = has(k) && (k !== 'lys' || G.night > 0.05); if (vis.lys.visible) vis.lys.children.forEach((b, i) => { b.rotation.z = Math.sin(G.t * 0.35 + i * 2) * 0.35; b.rotation.x = Math.cos(G.t * 0.28 + i) * 0.3; });
  if (has('bod') && !stallCol) stallCol = addBoxCollider(-28.5, -14.6, 3.6, 1.4, 2);
  const d = dist(G.focus, PLACES.church), near = d < 120 && !G.inside, want = near && !G.finale ? Math.min(FREE.length, Math.floor(members() / 5)) : 0;
  while (flock.length < want) { const s = FREE[flock.length], p = makePerson('flock', s.x, s.z, randomLook()); p.state = p.base = 'idle'; p.blessed = true; p.h = Math.atan2(-36 - s.x, -20 - s.z); p.home = s; flock.push(p); }
  while (flock.length > want) removePerson(flock.pop());
  const cw = near && has('kor') && !G.finale ? 5 : 0; while (choir.length < cw) { const i = choir.length, p = makePerson('flock', -44.5 + i * 1.3, -16.2, { ...LOOKS.kor, hair: pick([0x3a2618, 0xe8cf8a, 0xb8622e, 0x1c1614]) }); p.state = p.base = 'idle'; p.h = 0; p.home = { x: p.x, z: p.z }; choir.push(p); } while (choir.length > cw) removePerson(choir.pop());
  for (const p of [...flock, ...choir]) { if (p.state !== 'fall' && p.dance <= 0 && Math.random() < dt * 0.05) p.dance = 2.5; if (p.goal && dist(p, p.goal) < 1.2) p.goal = null; else if (!p.goal && dist(p, p.home) > 2.5) { p.goal = p.home; p.goalSpeed = 2; p.goalR = 0.8; } }
}
G.collection = () => { const n = Math.min(has('tak') ? 160 : 80, Math.floor(members() * 0.5) * (has('tak') ? 2 : 1)); if (n > 0) { G.save.kr += n; popup(`Kollekt: +${n} kr`, '#a9f0b0'); } };
export function spawnBus() { if (has('buss') && !G.cars.some((c) => c.type === 'buss' && c.boost)) makeCar('buss', -78, -36, Math.PI, { keep: { x: -78, z: -36 }, boost: 1.55, color: 0xffd8ea }); }
G.openChurch = () => { G.mode = 'shop'; document.exitPointerLock?.(); $('church').classList.add('on'); ui(); };
function ui() {
  const m = members(), i = SIZE.filter((s) => m >= s[0]).length, n = SIZE[i]; $('cmem').textContent = m; $('csize').textContent = SIZE[i - 1][1]; $('cnext').textContent = n ? `${n[0] - m} til før: ${n[1]}` : 'Dere har velsignet omtrent alle'; $('cbar').style.width = (n ? clamp((m - SIZE[i - 1][0]) / (n[0] - SIZE[i - 1][0]), 0.02, 1) * 100 : 100) + '%'; $('ckr').textContent = `kr ${G.save.kr.toLocaleString('nb-NO')}`;
  [...$('olevels').children].forEach((b, k) => b.classList.toggle('sel', k === lvl)); const row = (box, title, sub, end, off, fn) => { const b = document.createElement('button'), s = document.createElement('span'), t = document.createElement('b'), l = document.createElement('small'), e = document.createElement('em'); b.className = 'good'; t.textContent = title; l.textContent = sub; e.textContent = end; s.append(t, l); b.append(s, e); b.disabled = off; b.onclick = fn; box.append(b); };
  $('hymns').textContent = ''; for (const h of HYMNS) { const st = G.save.organ[h.id + lvl] || 0; row($('hymns'), h.name, h.sub, st ? '✝'.repeat(st) : 'Spill', false, () => startOrgan(h, lvl)); }
  $('upgrades').textContent = ''; for (const u of UPGRADES) { const own = has(u.id), lock = m < u.need; row($('upgrades'), u.name, u.sub, own ? 'Kjøpt' : lock ? `${u.need} medlemmer` : `${u.kr} kr`, own || lock || G.save.kr < u.kr, () => { G.save.kr -= u.kr; G.save.church[u.id] = 1; sfx('win'); if (u.id === 'buss') spawnBus(); writeSave(); ui(); }); }
}
