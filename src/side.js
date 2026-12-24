// Felles for sideaktivitetene: steder, kort, resultater og trygg avslutning.
import { G } from './util.js';
import { I } from './input.js';
import { begin } from './missions.js';
import { SIDE, bigOff, toast } from './hud.js';

export const $ = (id) => document.getElementById(id);
export const nok = (n) => `${n.toLocaleString('nb-NO')} kr`;
export const addSpot = (s) => { SIDE.push(s); return s; }; // {x, z, r, icon, color, name, ask, open}
let old = null, freeMouse = false;

// Kjører en aktivitet i samme spor som oppdragene, så bare én ting kan pågå om gangen.
// stop rydder opp og kalles alltid, uansett hvordan aktiviteten slutter.
export function runSide(name, gen, { stop, done, fail }) {
  begin(gen, -2, { name, stop: () => { release(); stop(); }, done, fail: (why) => (fail ? fail(why) : toast(`${name} avsluttet`, why === 'Avbrutt' ? 'Takk for innsatsen' : why, 3000)) });
  document.body.classList.add('side'); $('sidequit').textContent = G.touch ? 'Avslutt' : 'Avslutt [X]';
}
// Spilleren står fast mens aktiviteten bestemmer styring og kamera.
export function seat(p, view, mouse) {
  const a = G.player; Object.assign(a, { x: p.x, z: p.z, y: p.y, h: p.h, vx: 0, vz: 0, vy: 0, dance: 0 }); if (p.pal) { const b = G.duo[1 - G.active]; Object.assign(b, { x: p.pal.x, z: p.pal.z, y: p.y, h: p.pal.h ?? p.h, vx: 0, vz: 0, state: 'idle', tilt: 0, fixed: true, vy: 0 }); }
  old = { weapon: G.weapon }; G.weapon = 0; G.view = view; G.hold = () => { a.vx = a.vz = 0; G.nearCar = null; G.cool = Math.max(0, G.cool - G.dt); }; document.body.classList.add('busy'); fade();
  if (mouse && document.pointerLockElement) { freeMouse = true; document.exitPointerLock(); }
}
export const fade = () => { const f = $('fade'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };
function release() {
  if (old) { G.weapon = old.weapon; old = null; G.duo.forEach((p) => { p.fixed = false; p.aim = 0; p.aimBoth = false; }); G.cam.yaw = G.player.h; G.cam.pitch = 0.12; }
  G.hold = G.view = null; document.body.classList.remove('side', 'busy', 'racing'); for (const id of ['stall', 'fishing', 'race']) $(id).hidden = true; if (!G.over) bigOff(); G.bigT = 0;
}
export function initSide() {
  // Musa slippes løs i vaffelboden. Det skal ikke telle som pause.
  document.addEventListener('pointerlockchange', () => { if (freeMouse && !document.pointerLockElement) { freeMouse = false; I.hit.delete('pause'); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyX' && !e.repeat && G.mode === 'play' && G.mission === -2) G.abortSide(); });
  $('sidequit').onpointerdown = (e) => { e.preventDefault(); G.abortSide(); };
}
// Godta/avslå-kortet, det samme som oppdragene bruker.
export function offer({ name, sub, desc, reward, list = [], yes }) {
  G.mode = 'shop'; document.exitPointerLock?.(); G.onAccept = yes; $('oname').textContent = name; $('osub').textContent = sub; $('odesc').textContent = desc; $('oreward').textContent = reward; $('olist').textContent = '';
  for (const [t, sel, fn] of list) { const b = document.createElement('button'); b.textContent = t; b.className = sel ? 'sel' : ''; b.onclick = fn; $('olist').append(b); } $('offer').classList.add('on');
}
// Resultater og fangstbok. rows: [tittel, undertekst, høyre side, dempet]
export function board({ title, sub, rows, close = 'Ferdig', again }) {
  G.mode = 'shop'; document.exitPointerLock?.(); for (const e of document.querySelectorAll('.panel')) e.classList.remove('on'); $('sidename').textContent = title; $('sidesub').textContent = sub; const L = $('siderows'); L.textContent = '';
  for (const [a, b, c, dim] of rows) { const r = document.createElement('div'), s = document.createElement('span'), t = document.createElement('b'), u = document.createElement('small'), e = document.createElement('em'); r.className = `good${dim ? ' dim' : ''}`; t.textContent = a; u.textContent = b; e.textContent = c; s.append(t, u); r.append(s, e); L.append(r); }
  L.scrollTop = 0; $('sideagain').hidden = !again; $('sideagain').onclick = () => { G.resume(); again(); }; $('sideclose').textContent = close; $('sideclose').onclick = () => G.resume(); $('sideboard').classList.add('on');
}
