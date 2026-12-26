// Holder minnet nede, så telefonen ikke stenger spillet. Ingenting blir enklere: det som ikke har vært i bildet på en stund, tas av skjermkortet og legges tilbake når det trengs.
import { G } from './util.js';
const HVILE = 45, fulgt = new Set(); let nå = 0, neste = 0;
// Bildene t hører til materialet m. Tre.js laster dem opp igjen av seg selv neste gang noe tegnes med dem.
export function følg(m, ...t) { for (const q of t) if (q) fulgt.add(q); m.onBeforeRender = () => { for (const q of t) if (q) q.brukt = nå; }; }
// Når bildet ligger på skjermkortet, trengs ikke kopien i vanlig minne.
export function engang(t) { t.onUpdate = () => { t.onUpdate = null; const i = t.image; if (i?.close) i.close(); else if (i?.data) { i.data = null; if (t.mipmaps?.length) t.mipmaps = []; } }; return t; }
export function ryddMinne(...andre) {
  nå = performance.now() / 1000; if (nå < neste) return; neste = nå + 3; for (const t of fulgt) if (t.brukt && nå - t.brukt > HVILE) { t.dispose(); t.brukt = 0; } for (const f of andre) f(nå);
}
// Mister nettleseren skjermkortet (det skjer på telefon når minnet er knapt), lagres spillet og siden åpnes på nytt i stedet for å bli svart.
export function redd(canvas, lagre) {
  const KEY = 'gudspel-tapt', igjen = () => { if (document.hidden) { document.addEventListener('visibilitychange', igjen, { once: true }); return; } location.reload(); };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); if (G.mode !== 'title') lagre(); let sist = 0; try { sist = +sessionStorage.getItem(KEY) || 0; sessionStorage.setItem(KEY, Date.now()); } catch { /* privat modus */ }
    if (Date.now() - sist > 30000) igjen(); else { const d = document.createElement('div'); d.id = 'loading'; d.textContent = 'Telefonen gikk tom for minne. Spillet er lagret. Trykk for å åpne det igjen.'; d.onclick = () => location.reload(); document.body.append(d); }
  });
}
