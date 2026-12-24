import { G, clamp } from './util.js';

// Samler tastatur, mus og berøring i ett objekt som resten av spillet leser.
export const I = { x: 0, y: 0, run: false, fire: false, hand: false, nitro: false, gas: 0, brake: 0, dx: 0, dy: 0, hit: new Set(), any: false };
const keys = new Set(), touch = { x: 0, y: 0, gas: false, brake: false, fire: false, hand: false, nitro: false };
const MAP = { KeyF: 'enter', Enter: 'enter', KeyE: 'use', Tab: 'swap', KeyQ: 'radio', KeyT: 'taxi', KeyH: 'horn', KeyM: 'map', Escape: 'pause', KeyP: 'pause', Space: 'jump', Digit1: 'w0', Digit2: 'w1', Digit3: 'w2', Digit4: 'w3' };
export const tap = (n) => I.hit.has(n);
export function initInput(canvas) {
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && G.mode === 'play') e.preventDefault(); if (!e.repeat) { keys.add(e.code); if (MAP[e.code]) I.hit.add(MAP[e.code]); } });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse = false; });
  let mouse = false; const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener('mousedown', (e) => { if (G.touch || G.mode !== 'play') return; if (!locked()) { lock(canvas); I.hit.add('click'); return; } if (e.button === 0) { mouse = true; I.hit.add('click'); I.hit.add('fire'); } });
  addEventListener('mouseup', () => (mouse = false)); I.mouse = () => mouse;
  addEventListener('mousemove', (e) => { if (locked()) { I.dx += clamp(e.movementX, -180, 180); I.dy += clamp(e.movementY, -180, 180); } });
  addEventListener('wheel', (e) => { if (G.mode === 'play') I.hit.add(e.deltaY > 0 ? 'wnext' : 'wprev'); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { if (!locked() && G.mode === 'play' && !G.touch) I.hit.add('pause'); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  // Berøring
  const stick = document.getElementById('stick'), knob = stick.firstElementChild; let sid = null, sx = 0, sy = 0;
  const looks = new Map();
  addEventListener('touchstart', (e) => { if (!G.touch) { G.touch = true; document.body.classList.add('touch'); } for (const t of e.changedTouches) { if (G.mode !== 'play' || t.target.closest('button,.panel')) continue; if (t.clientX < innerWidth * 0.42 && sid === null) { sid = t.identifier; sx = t.clientX; sy = t.clientY; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); } else { looks.set(t.identifier, [t.clientX, t.clientY]); I.hit.add('click'); } } }, { passive: true });
  addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { let x = (t.clientX - sx) / 52, y = (t.clientY - sy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch.x = x; touch.y = -y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (looks.has(t.identifier)) { const o = looks.get(t.identifier); I.dx += (t.clientX - o[0]) * 2.4; I.dy += (t.clientY - o[1]) * 2; looks.set(t.identifier, [t.clientX, t.clientY]); } } if (G.mode === 'play') e.preventDefault(); }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; touch.x = touch.y = 0; knob.style.transform = ''; stick.classList.remove('on'); } looks.delete(t.identifier); } }; addEventListener('touchend', end); addEventListener('touchcancel', end);
  for (const b of document.querySelectorAll('[data-tap]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); I.hit.add(b.dataset.tap); });
  for (const b of document.querySelectorAll('[data-hold]')) { const k = b.dataset.hold; b.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[k] = true; I.hit.add(k); }); for (const v of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(v, () => (touch[k] = false)); }
}
export function lock(canvas) { if (G.touch) return; try { const p = canvas.requestPointerLock(); if (p?.catch) p.catch(() => {}); } catch { /* ikke støttet */ } }
export function readInput() {
  const k = (...c) => c.some((q) => keys.has(q)); const x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
  I.x = x || touch.x; I.y = y || touch.y; I.run = k('ShiftLeft', 'ShiftRight') || Math.hypot(touch.x, touch.y) > 0.94; I.fire = I.mouse() || touch.fire; I.hand = k('Space') || touch.hand; I.nitro = k('ShiftLeft', 'ShiftRight', 'KeyN') || touch.nitro; I.gas = y > 0 || touch.gas ? 1 : 0; I.brake = y < 0 || touch.brake ? 1 : 0;
}
export function endInput() { I.hit.clear(); I.dx = I.dy = 0; }
