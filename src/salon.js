// Panelet som brukes i bilsalongen, verkstedet og prøverommet: faner, varer og én stor knapp.
// Trykk på en vare for å prøve den. Eier du den fra før, tas den i bruk med en gang.
import { G, clamp, damp, writeSave } from './util.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id), nok = (n) => `${n.toLocaleString('nb-NO')} kr`; let S = null, tab = '', want = null, spin = 0, turn = 0, drag = null, view = 0;
// o: { title, sub, tabs() → [[id, navn]], items(tab) → [{ id, name, sub, kr, own, on, color, icon }], pick(tab, item) viser varen,
//      take(tab, item) tar den i bruk, reset() går tilbake til det som er lagret, stage(turn, dt) → { p, l, fov }, close() }
export function openSalon(o) {
  for (const p of G.duo) p.actT = 0; S = o; tab = o.tabs()[0][0]; want = null; spin = o.spin ?? 0; turn = o.turn ?? 0; view = 0; G.mode = 'shop'; document.exitPointerLock?.(); G.stage = stage; document.body.classList.add('salon'); $('salon').classList.add('on'); draw(); sfx('ui');
}
export function closeSalon() {
  if (!S) return; const o = S; o.reset(); S = null; G.stage = null; G.camera.clearViewOffset(); document.body.classList.remove('salon'); $('salon').classList.remove('on'); o.close?.(); writeSave(); G.resume();
}
function stage(dt) {
  if (!S) return; if (!drag) turn += spin * dt; const v = S.stage(turn, dt), c = G.camera, e = $('salon'), wide = innerWidth > innerHeight; view = damp(view, 1, 8, dt);
  c.position.set(...v.p); c.fov = v.fov * (wide ? clamp(0.72 + 0.3 * innerWidth / innerHeight * 0.4, 0.9, 1.05) : clamp(0.95 * innerHeight / innerWidth, 1, 1.9)); c.lookAt(...v.l); const r = e.firstElementChild.getBoundingClientRect(); c.setViewOffset(innerWidth, innerHeight, wide ? (innerWidth - r.left) * 0.5 : 0, wide ? 0 : (innerHeight - r.top) * 0.5, innerWidth, innerHeight); c.updateProjectionMatrix();
}
function draw() {
  if (!S) return; $('salname').textContent = S.title; $('salsub').textContent = S.sub?.() || ''; $('salkr').textContent = nok(G.save.kr); const T = $('saltabs'), L = $('salitems'), top = L.scrollTop; T.textContent = L.textContent = '';
  for (const [id, n] of S.tabs()) { const b = document.createElement('button'); b.textContent = n; b.className = id === tab ? 'sel' : ''; b.onclick = () => { S.reset(); want = null; tab = id; sfx('ui'); draw(); $('salitems').scrollTop = 0; }; T.append(b); }
  for (const q of S.items(tab)) {
    const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'), i = document.createElement('i'); n.textContent = q.name; s.textContent = q.sub || ''; if (q.color !== undefined) i.style.background = `#${q.color.toString(16).padStart(6, '0')}`; else i.textContent = q.icon || ''; if (q.shine) i.classList.add(q.shine);
    const p = document.createElement('em'); p.textContent = q.on ? (q.onText || 'På') : q.own ? (q.ownText || 'Din') : q.kr ? nok(q.kr) : 'Gratis'; b.className = (q.on ? 'on' : '') + (want === q.id ? ' want' : ''); b.append(i, n, s, p); b.disabled = !!q.off;
    b.onclick = () => { S.reset(); if (q.own || !q.kr) { want = null; if (!q.on || q.toggle) { S.take(tab, q); sfx('ui'); writeSave(); } } else { want = q.id; S.pick(tab, q); sfx('ui'); } draw(); }; L.append(b);
  }
  L.scrollTop = top; const w = want !== null && S.items(tab).find((q) => q.id === want), B = $('salbuy'), poor = w && G.save.kr < w.kr; B.hidden = !w; if (w) { B.textContent = poor ? `Mangler ${nok(w.kr - G.save.kr)}` : `Kjøp ${w.name}: ${nok(w.kr)}`; B.disabled = poor; }
}
export const redraw = draw;
export function initSalon() {
  $('salbuy').onclick = () => { const q = S?.items(tab).find((x) => x.id === want); if (!q || G.save.kr < q.kr) return; G.save.kr -= q.kr; want = null; S.reset(); S.take(tab, q, true); sfx('coin'); writeSave(); draw(); };
  $('salclose').onclick = closeSalon; addEventListener('keydown', (e) => { if (S && !e.repeat && ['Escape', 'KeyX'].includes(e.code)) { e.stopImmediatePropagation(); closeSalon(); } }, true);
  const v = $('salon'); v.addEventListener('pointerdown', (e) => { if (e.target === v) { drag = e.clientX; v.setPointerCapture(e.pointerId); } }); v.addEventListener('pointermove', (e) => { if (drag !== null) { turn += (e.clientX - drag) * 0.011; drag = e.clientX; } }); for (const k of ['pointerup', 'pointercancel']) v.addEventListener(k, () => { drag = null; });
}
