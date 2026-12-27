// Lista til julekonserten og innsamlingen mot 2,4 millioner, fra oppdrag 6 er fullført til 12 er fullført.
// Alt følger av G.save.mission. Beløpene er kirkens innsamling i historien, ikke lommepengene til spilleren (G.save.kr).
import { G, clamp, smooth } from './util.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id), MÅL = 2400000, FØRST = 6, START = 48000;
const LISTE = [['Trommis', 310000], ['Sauer', 620000], ['Stjerne', 980000], ['Krybbespill', 1450000], ['Mat', 1900000], ['Organist', 2399999]];
// m er antall fullførte oppdrag, som i lagringen
export const samlet = (m) => (m < FØRST ? 0 : m === FØRST ? START : LISTE[Math.min(m - FØRST, LISTE.length) - 1][1]);
export const kroner = (n) => Math.round(n).toLocaleString('nb-NO');
const el = (t, x, to) => { const e = document.createElement(t); e.textContent = x; to.append(e); return e; };
function sum(e, n, ferdig) { e.querySelector('i').style.width = clamp((n / MÅL) * 100, 0, 100) + '%'; e.querySelector('b').textContent = kroner(n); e.querySelector('span').textContent = ferdig ? 'kr og en bukseknapp' : `av ${kroner(MÅL)} kr`; }
function bygg(e, m, punkter = true) {
  e.textContent = ''; if (punkter) { el('h3', 'Lista til julekonserten', e); const u = el('ul', '', e); LISTE.forEach(([t], i) => { el('li', t, u).className = i < m - FØRST ? 'ok' : ''; }); } else el('small', 'Innsamling til kirken', e);
  const b = el('div', '', e); b.className = 'bar'; el('i', '', b); const p = el('p', '', e); el('b', '', p); p.append(' '); el('span', '', p); sum(e, samlet(m));
}

// ---------- Boksen når et oppdrag er fullført ----------
// Den venter til «OPPDRAG FULLFØRT» og andre meldinger er borte. Så krysses tingen av, og måleren fylles.
let vis = 0, t = 0, vent = 0; const TID = 7.5;
export const listeOppe = () => vis > 0; // telefonen venter så lenge
export function visListe(m) { if (m >= FØRST) { vis = m; t = -0.4; vent = 7; } }
export function lukkListe() { vis = 0; $('liste').classList.remove('on'); }
export function updateListe(dt, opptatt) {
  if (!vis) return; const e = $('liste'), før = t; if (opptatt) { lukkListe(); return; }
  if (t < 0) { if (G.bigT > 0 || ((vent -= dt) > 0 && $('toast').classList.contains('on'))) return; if ((t += dt) < 0) return; t = 0; bygg(e, Math.max(FØRST, vis - 1)); if (vis === FØRST) sum(e, 0); e.classList.add('on'); sfx('ui'); return; }
  t += dt; if (før < 0.9 && t >= 0.9) { const li = e.querySelectorAll('li')[vis - FØRST - 1]; if (li) li.className = 'ok ny'; sfx('coin'); }
  const fra = samlet(vis - 1), k = smooth((t - 1.2) / 1.8); if (før < 3.1) sum(e, fra + (samlet(vis) - fra) * k, vis - FØRST >= LISTE.length && t >= 3); if (t > TID) lukkListe();
}
// ---------- Pausemenyen: hele lista under «Historien», og måleren oppå kartet ----------
export function pauseListe() { const m = G.save.mission, på = m >= FØRST && m < FØRST + LISTE.length; for (const [id, p] of [['pliste', true], ['kliste', false]]) { const e = $(id); e.hidden = !på; if (på) bygg(e, m, p); } }
export function initListe() { $('liste').onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); t = TID; }; }
