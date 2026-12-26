import { G } from './util.js';

// Egenskapene Jonas og Lydia får av å spille bibelhistoriene. Den som spiller, lærer alt. Den andre får høre om det og lærer halvparten.
// Hver egenskap går til 12, og fortellingene fyller alle fem med god margin.
const MAKS = 12;
export const STATS = [
  { id: 'mot', name: 'Mot', icon: '🦁', does: (v) => `Tåler ${Math.round(v * 6)} % mer` },
  { id: 'kjærlighet', name: 'Nestekjærlighet', icon: '❤️', does: (v) => `Halleluja rekker ${Math.round(v * 6)} % lenger` },
  { id: 'gave', name: 'Gavmildhet', icon: '🍞', does: (v) => `${Math.round(v * 7)} % sjanse for at vaffelen ikke brukes opp` },
  { id: 'ut', name: 'Utholdenhet', icon: '👣', does: (v) => `Løper ${Math.round(v * 2)} % raskere` },
  { id: 'tilgi', name: 'Tilgivelse', icon: '🕊️', does: (v) => `Vergene glemmer ${Math.round(v * 12)} % fortere` },
];
export const TEACH = { david: { mot: 3 }, daniel: { mot: 2 }, samaritan: { kjærlighet: 3, gave: 1 }, bread: { gave: 3, kjærlighet: 1 }, jericho: { ut: 3, tilgi: 1 }, moses: { ut: 2, kjærlighet: 1 }, son: { tilgi: 4, gave: 1 },
  noah: { ut: 2, kjærlighet: 1 }, jona: { tilgi: 2, ut: 1 }, ester: { mot: 2 }, jul: { gave: 1 }, storm: { mot: 1 }, sauen: { kjærlighet: 2 }, sakkeus: { gave: 2, tilgi: 1 },
  skapelse: { gave: 2, ut: 1 }, josef: { tilgi: 3, ut: 1 }, gideon: { mot: 2, ut: 1 }, elia: { mot: 2 }, fangst: { gave: 2, ut: 1 }, paske: { kjærlighet: 2 }, fengsel: { kjærlighet: 2, tilgi: 1 },
  babel: { ut: 1 }, ovnen: { mot: 3 }, rut: { kjærlighet: 2, ut: 2 }, kana: { gave: 2 }, taket: { kjærlighet: 2, mot: 1 }, husene: { ut: 2, gave: 1 }, pinse: { mot: 2, tilgi: 1 },
  eden: { tilgi: 1 }, abraham: { ut: 2 }, jakob: { tilgi: 2 }, budene: { kjærlighet: 1, ut: 1 }, samson: { mot: 1 }, samuel: { ut: 1, mot: 1 }, salomo: { kjærlighet: 2 }, vismenn: { gave: 2, ut: 1 }, dapen: { gave: 1 }, berg: { kjærlighet: 2, tilgi: 1 }, samann: { gave: 1, ut: 1 },
  vannet: { mot: 2 }, lasarus: { kjærlighet: 2 }, nattverd: { kjærlighet: 1, tilgi: 1 }, langfredag: { kjærlighet: 3 }, damaskus: { tilgi: 2, mot: 1 } };
const me = () => G.duo[G.active].name, all = () => (G.save.stats ||= {});
// Lagringer fra før egenskapene fantes: begge har lært det de har spilt.
const learned = (who, id) => all()[who]?.[id] ?? (G.save.bible?.[id] && !Object.values(all()).some((r) => r[id]) ? 1 : 0);
export const stat = (id, who = me()) => Math.min(MAKS, Object.keys(TEACH).reduce((n, s) => n + (TEACH[s][id] || 0) * learned(who, s), 0));
export function learn(story) { // gir tilbake hva den som spilte, vokste i
  const a = me(), out = []; for (const p of G.duo) { const k = p.name === a ? 1 : 0.5, old = learned(p.name, story); if (p.name === a && old < 1) for (const [id, n] of Object.entries(TEACH[story])) out.push(`${STATS.find((s) => s.id === id).name} +${`${n * (1 - old)}`.replace('.', ',')}`); (p.fresh ||= {})[story] = Math.max(old, k); }
  for (const p of G.duo) { (all()[p.name] ||= {})[story] = p.fresh[story]; delete p.fresh; } return out;
}
export const teaches = (story) => Object.keys(TEACH[story]).map((id) => STATS.find((s) => s.id === id)).map((s) => `${s.icon} ${s.name}`).join(', ');
export function drawStats() {
  const box = document.getElementById('traits'), el = (t, x, to, c) => { const e = document.createElement(t); e.textContent = x; if (c) e.className = c; to.append(e); return e; }; box.textContent = '';
  for (const p of [G.duo[G.active], G.duo[1 - G.active]]) { const c = el('section', '', box); el('h3', p.name, c); for (const s of STATS) { const v = stat(s.id, p.name), r = el('div', '', c), bar = el('i', '', r); bar.title = `${v} av ${MAKS}`; el('span', `${s.icon} ${s.name}`, r); el('b', `${v}`.replace('.', ','), r); bar.style.setProperty('--v', `${(v / MAKS) * 100}%`); el('small', v ? s.does(v) : 'Ikke lært ennå', r); } }
}
