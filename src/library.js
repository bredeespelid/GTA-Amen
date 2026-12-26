// Nådevik bibliotek: rommet med den store Bibelen, og boka man blar i for å velge fortelling.
// Fortellingene selv står i bible.js, som melder seg her med initLibrary().
import { G, pick } from './util.js';
import { I } from './input.js';
import { popup, bubble } from './hud.js';
import { sfx } from './audio.js';
import { teaches } from './stats.js';
import { ROOMS, here, indoor, staff } from './rooms.js';

const $ = (id) => document.getElementById(id), el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
export const BOK = { x: 0, z: -1.6 }; // midten av lesepulten, målt fra midten av rommet
let B = null; // { STORIES, read, start }
const count = () => B.STORIES.filter((s) => B.read()[s.id]).length;

// ---------- Rommet ----------
const WOOD = 0x6f4526, DARK = 0x4a2c18;
const LINES = ['Hysj! … Nei da. Her er det lov å le. Bare litt lavt.', 'Metusalem leverte en bok i går. 969 år for sent. Vi ettergir purregebyret.', 'Boka i midten er 66 bøker i én. Det kaller jeg plassbesparende.', 'Jona vil flyttes fra «Reise» til «Ufrivillig camping».', 'Noah låner alltid to av hver.', 'Job har stått på venteliste i tre år. Han klager ikke. Eller jo, litt.', 'Hvor Bibelen står? Snu deg. Det er den på størrelse med en sofa.', 'Jeg har lest den fra perm til perm. Slektstavlene leste jeg to ganger.'];
// Frittstående reol med bøker på begge sider
const reol = (k, x, z, w, h, t) => {
  const o = k.at(x, z, 1), m = Math.round(h / 0.44); o.box(0, 0, 0, w, h, 0.05, DARK).box(0, 0, 0, w, 0.09, 0.74, DARK); for (const s of [-1, 1]) o.box(s * (w / 2 - 0.03), 0, 0, 0.07, h + 0.06, 0.74, WOOD);
  for (let i = 0; i <= m; i++) { const y = 0.08 + (i / m) * (h - 0.1); o.box(0, y, 0, w, 0.04, 0.72, WOOD); if (i < m) for (const s of [-1, 1]) k.books(o, 0, y + 0.04, s * 0.2, w - 0.16); }
  k.at(x, z + w / 2).box(0, h - 0.5, 0.03, 0.72, 0.4, 0.04, DARK).text(0, h - 0.47, 0.055, 0.68, 0.34, t, '', '#2c2140', '#ffe08a', 220); return o.block(0, 0, w, 0.76, h);
};
const lese = (k, x, z) => { // lesebord med grønn lampe og oppslåtte bøker
  const o = k.table(x, z, 2.8, 1.2, 0.76, WOOD); for (const a of [-0.75, 0.75]) { k.chair(x + a, z - 0.92, 0, WOOD, 0x7a2f3a, 'les'); k.chair(x + a, z + 0.92, 2, WOOD, 0x7a2f3a, 'les'); for (const s of [-1, 1]) o.skra(a + 0.1, s * 0.33, s > 0 ? 0 : Math.PI, (q) => k.apenbok(q, 0, 0.76, 0, 0.42, [0x7a1f2a, 0x1f3557, 0x2f6e4a, 0x5a3a22][(a > 0 ? 2 : 0) + (s > 0 ? 1 : 0)])); }
  k.lys(x, 1.08, z, 0.4, 0.1, 0.12, 0xffe8b8); k.bok(o, 0.35, 0.76, 0.02, 0.24, 0.04, 0.17, 9, 1, true); k.bok(o, 0.36, 0.8, 0.02, 0.22, 0.05, 0.16, 51, 1, true); return o.m('gull').drei(0, 0.76, 0, [[0.12, 0], [0.12, 0.015], [0.05, 0.03], [0.015, 0.06], [0.013, 0.36]], 0xc9a04a, 16).m('lakk').ror([[-0.31, 1.13, 0], [0.31, 1.13, 0]], 0.075, 0x1f7a52, 16).m('glod').box(0, 1.052, 0, 0.56, 0.006, 0.09, 0xfff0c0, { bottom: true, r: 0 }).m('gull').ball(0.32, 1.13, 0, 0.022, 0xc9a04a).ball(-0.32, 1.13, 0, 0.022, 0xc9a04a).m();
};
// Den store, oppslåtte Bibelen. Sidene er skrå flater som buer opp fra ryggen, med skriftlinjer og forsiret stor bokstav.
function bibel(k) {
  const { x, z } = BOK, o = k.at(x, z), P = (u, v, h) => [x + u, 1.02 + v * 0.4 + h, z + 0.48 - v * 0.96], q = (u0, u1, v0, v1, h, c) => (c > 0x900000 && c < 0xf00000 ? skinn : papir)(P(u0, v0, h(u0)), P(u1, v0, h(u1)), P(u1, v1, h(u1)), P(u0, v1, h(u0)), c), H = (u) => { const t = Math.abs(u) / 0.82; return 0.035 + 0.115 * Math.sin(Math.min(1, t * 2.4) * 1.571) * (1 - t * 0.72); };
  function papir(...a) { k.at(0, 0).m('papir').flat(...a); } function skinn(...a) { k.at(0, 0).m('stoff').flat(...a); }
  k.disc(x, z + 0.3, 2.7, 0x7a1f2a, 0xc9a04a);
  o.block(0, 0, 1.7, 0.95, 1.4).box(0, 0, 0, 1.25, 0.1, 0.85, DARK).box(0, 0.1, 0, 1.1, 0.05, 0.72, WOOD).box(0, 0.15, 0, 0.6, 0.72, 0.44, WOOD).box(0, 0.8, 0, 0.9, 0.05, 0.56, WOOD).box(0, 0.85, 0, 1.5, 0.11, 0.84, DARK); for (const a of [-1, 1]) for (const b of [-1, 1]) o.drei(a * 0.36, 0.15, b * 0.25, [[0.06, 0], [0.04, 0.05], [0.035, 0.12], [0.05, 0.3], [0.035, 0.52], [0.055, 0.6], [0.06, 0.65]], DARK, 12); k.luke(o, 0, 0.24, 0.222, 0.44, 0.52, DARK); k.cross(o, 0.42, 0.25, 0.3, 0xe8c34a);
  for (const s of [-1, 1]) { const A = P(s * 0.92, 0, 0), D = P(s * 0.92, 1, 0), a = [A[0], 0.96, A[2]], d = [D[0], 0.96, D[2]]; s > 0 ? k.g.quad(a, d, D, A, WOOD) : k.g.quad(d, a, A, D, WOOD); }
  k.g.quad(P(-0.92, 0, -0.06), P(0.92, 0, -0.06), P(0.92, 0, 0), P(-0.92, 0, 0), WOOD); k.g.quad(P(0.92, 1, -0.46), P(-0.92, 1, -0.46), P(-0.92, 1, 0), P(0.92, 1, 0), WOOD); q(-0.92, 0.92, 0, 1, () => 0, WOOD); q(-0.88, 0.88, 0.03, 0.98, () => 0.02, 0x5a1424);
  for (const s of [-1, 1]) {
    const U = [0, 0.05, 0.12, 0.2, 0.34, 0.5, 0.66, 0.82].map((u) => u * s).sort((a, b) => a - b); for (let i = 0; i < U.length - 1; i++) { q(U[i], U[i + 1], 0.07, 0.94, H, [0xf7eed6, 0xf3e8cc][i % 2 ? 1 : 0]); k.g.quad(P(U[i], 0.07, 0.02), P(U[i + 1], 0.07, 0.02), P(U[i + 1], 0.07, H(U[i + 1])), P(U[i], 0.07, H(U[i])), 0xdccfa8); }
    const e = s * 0.82, a = P(e, 0.07, 0.02), b = P(e, 0.94, 0.02), c = P(e, 0.94, H(e)), d = P(e, 0.07, H(e)); s > 0 ? k.g.quad(a, b, c, d, 0xdccfa8) : k.g.quad(b, a, d, c, 0xdccfa8);
    const L = (u) => H(u) + 0.006, line = (u0, u1, v, h, col) => { const n = [u0, u0 + (u1 - u0) / 3, u0 + ((u1 - u0) * 2) / 3, u1]; for (let i = 0; i < 3; i++) q(n[i], n[i + 1], v, v + h, L, col); };
    for (const [u0, u1] of s < 0 ? [[-0.76, -0.47], [-0.42, -0.13]] : [[0.13, 0.42], [0.47, 0.76]]) for (let i = 0; i < 15; i++) { const big = s < 0 && u0 < -0.7 && i < 4; line(big ? u0 + 0.13 : u0, i % 5 === 4 ? u1 - 0.08 : u1, 0.83 - i * 0.047, 0.014, 0x5a4a3c); }
    if (s < 0) { q(-0.76, -0.65, 0.69, 0.85, L, 0xa8242f); q(-0.74, -0.67, 0.71, 0.83, (u) => L(u) + 0.004, 0xe8c34a); line(-0.6, -0.29, 0.885, 0.025, 0xa8242f); } else line(0.29, 0.6, 0.885, 0.025, 0xa8242f);
  }
  q(-0.02, 0.02, 0.02, 0.95, (u) => H(0.05) + 0.02 - Math.abs(u), 0xc62a35); k.g.quad([x - 0.02, 0.78, z + 0.5], [x + 0.02, 0.78, z + 0.5], [x + 0.02, 1.08, z + 0.5], [x - 0.02, 1.08, z + 0.5], 0xc62a35);
  for (const s of [-1, 1]) { const c = k.at(x + s * 1.35, z - 0.35).block(0, 0, 0.3, 0.3, 1.4); k.lysestake(c, 0, 0, 0, 1.2, 0.4); }
}

ROOMS.bibliotek = { W: 18, D: 17, H: 4.8, music: 'stue', light: 15, tint: 0xffdcae, seed: 66, start: 3.4, wall: { c: 0x5f7a68, low: 0x5b3a22, sill: 1.1, trim: DARK, rail: 0xc9a04a, crown: DARK, f: 'tapet' }, floor: { plank: 0.36, parkett: 1, c: 0x9a6a42 }, ceil: 0xe6dac2, tak: 'bjelker', bjelke: DARK,
  build(k) {
    const { at, on } = k; bibel(k); k.rug(0, 4.4, 1.9, 6.4, 0x7a1f2a, 0xc9a04a);
    k.shelf(0, -5.6, 6.2, 3.1, WOOD); k.shelf(0, 5.6, 6.2, 3.1, WOOD); k.window(0, 0, { w: 3.2, h: 2.4, y: 1.35, c: [0xffc860, 0x8fd0f0, 0xff9ab0], frame: 0xe9dfc8, bars: 3 }); on(0).box(0, 3.98, 0.03, 5.2, 0.62, 0.05, DARK).text(0, 4.02, 0.06, 5, 0.52, 'I BEGYNNELSEN VAR ORDET', '', '#2c2140', '#ffe08a', 130);
    for (const [u, t] of [[-5.6, 'LANGT OG GAMMELT'], [5.6, 'NYTT (OGSÅ GAMMELT)']]) on(0, u).box(0, 3.2, 0.2, 3.2, 0.5, 0.05, DARK).text(0, 3.24, 0.23, 3.05, 0.42, t, '', '#2c2140', '#ffe08a', 120); { const o = at(0, -8.05).block(0, 0, 2.8, 0.5, 0.5); k.skjenk(o, 0, 0, 2.8, 0.42, 0.5, WOOD, 4); o.m('skinn').pute(0, 0.41, 0.01, 2.76, 0.1, 0.48, 0x7a2f3a, { m: 8 }).m(); k.pute(o, -1.1, 0.48, 0.02, 0xc9a04a, 0.36, 0.25); k.pute(o, 1.05, 0.48, 0.02, 0x2f5a45, 0.36, -0.3); }
    { const l = on(0, -3.9); for (const s of [-1, 1]) l.box(s * 0.24, 0, 0.5, 0.04, 3.3, 0.07, 0xb88a54); for (let i = 0; i < 10; i++) l.box(0, 0.26 + i * 0.31, 0.5, 0.45, 0.025, 0.09, 0xc49a64); l.m('gull').ror([[-3.4, 3.12, 0.44], [3.4, 3.12, 0.44]], 0.016, 0xc9a04a, 8); for (const s of [-1, 1]) l.ror([[s * 0.24, 3.28, 0.5], [s * 0.24, 3.2, 0.42]], 0.012, 0xc9a04a, 6); l.m(); l.block(0, 0.5, 0.55, 0.12, 3.3); }
    k.shelf(1, -4.4, 5.4, 3.1, WOOD); reol(k, -5.6, -3.7, 4.2, 2.1, 'REISE|OG BÅTLIV'); for (const z of [0.6, 4]) k.window(1, z, { w: 1.6, h: 2.4, y: 1.35, cur: 0x7a2f3a, frame: 0xe9dfc8 }); on(1, 2.3).frame(1.7, 1, 1.3, ART_ARK, 0xc9a04a);
    lese(k, -5.2, 2.4); lese(k, -5.2, 5.8);
    // Peiskroken
    k.fire(3, -3.9, 0x8a5548); on(3, -3.9).frame(2.2, 1.5, 1, ART_HYSJ, 0xc9a04a, 0, 150); k.rug(6.2, -3.9, 2.6, 3, 0x2f5a45, 0xc9a04a); k.sofa(4.5, -3.9, 1, 0x2f5a45, 2.2, 'peis'); k.lamp(4.4, -5.6, 0xffe0a0); k.shelf(3, -0.9, 2.4, 2.4, WOOD); k.cat(5.9, 0.03, -2.9, 1.2, 0xc88a4a);
    // Skranken
    const c = k.counter(5.5, 3.6, 3, 3.6, WOOD, 0xc9a04a); k.skjerm(c, -1.1, 1.05, 0, 0xffe0a0, -1); k.bok(c, 1.1, 1.05, 0, 0.32, 0.07, 0.24, 12, 1, true); k.bok(c, 1.12, 1.12, 0, 0.3, 0.06, 0.22, 3, 1, true); k.bok(c, 1.08, 1.18, 0.01, 0.31, 0.05, 0.23, 40, 1, true); k.blomst(c, 1.5, 1.05, -0.05); c.text(0, 0.3, 0.42, 2.6, 0.5, 'UTLÅN OG INNLÅN', 'Purregebyr: ettergitt', '#2c2140', '#ffe08a', 130); k.bell(c, 0.35, 1.05, 0.15);
    k.point(4.3, 3.6, 'Snakk med bibliotekaren', () => { const p = here.folk[0]; if (p) bubble(p, pick(LINES)); sfx('ui'); }, 1.6);
    k.shelf(3, 3.6, 4.4, 2.4, WOOD); k.on(2, -5.4).frame(1.6, 2, 1.2, ART_BOK, 0xc9a04a, 0, 130); k.plant(8.2, 7.6, 1.3); k.plant(-8.3, 7.7, 1.2); k.plant(2.9, -7.9, 1); k.globus(at(-2.6, 7.6).block(0, 0, 0.6, 0.6, 1.3));
    for (const [x, z] of [[-5.2, 2.4], [-5.2, 5.8], [5.2, 3.6]]) k.pendant(x, z, 0x1f7a52, 2.95, 0.36);
    k.lysekrone(BOK.x, BOK.z, 3.5, 0.86, 8, 0xb8923a);
    k.point(BOK.x, BOK.z + 1.35, 'Åpne Bibelen', openBook, 1.9);
  },
  greet: ['Velkommen! Bibelen ligger framme. Den er alltid utlånt og alltid inne.', 'Hei! Bla så mye du vil, men ikke bruk vaffel som bokmerke. Igjen.', 'Velkommen til Nådevik bibliotek. Vi har åpent til siste kapittel.'],
  people(put, r) {
    put(6.8, 3.6, staff(0x7a2f3a, { vest: true, sleeve: 0xf2efe6, her: true, hs: 'bun', hair: 0xb8b2a8, glasses: true, skirt: 0x2f3350 }), { h: -Math.PI / 2 }); const L = r.seats.filter((s) => s.tag === 'les');
    for (const i of [1, 4, 7]) { const s = L[i]; put(s.x - r.x, s.z, indoor(), { pose: 'sit', h: s.h }); } put(-7.1, -3, indoor({ glasses: true }), { h: -Math.PI / 2 });
  } };
const paint = (bg, fg, L) => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; L.forEach((t, i) => { c.font = `${(h / L.length) * 0.56}px Anton`; c.fillText(t, w / 2, (h * (i + 0.55)) / L.length, w * 0.88); }); };
const ART_HYSJ = paint('#f7f0dc', '#7a2020', ['HYSJ.', 'ELIA HØRTE HAM', 'I EN STILLE SUSEN']), ART_BOK = paint('#2f5a45', '#ffe9c0', ['LES EN BOK', 'DEN TÅLER DET']);
function ART_ARK(c, w, h) { c.fillStyle = '#f3d9a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#3f7fa0'; c.fillRect(0, h * 0.68, w, h); c.lineWidth = w * 0.035; ['#d8336f', '#ffc04d', '#2fa39a', '#4f6f8a'].forEach((k, i) => { c.strokeStyle = k; c.beginPath(); c.arc(w / 2, h * 0.6, w * (0.42 - i * 0.04), Math.PI, 0); c.stroke(); }); c.fillStyle = '#7a4e2b'; c.beginPath(); c.moveTo(w * 0.2, h * 0.58); c.lineTo(w * 0.8, h * 0.58); c.lineTo(w * 0.7, h * 0.74); c.lineTo(w * 0.3, h * 0.74); c.fill(); c.fillRect(w * 0.34, h * 0.48, w * 0.32, h * 0.1); }

// ---------- Boka man velger fra ----------
const shown = () => $('bok').classList.contains('on');
// Filtrene øverst i boka. Hvert filter er et navn og en regel for hvilke fortellinger som blir med.
const med = (...L) => (s) => L.includes(s.id), FILTER = [['Alle', () => true], ['Ikke spilt', (s) => !B.read()[s.id]], ['Det gamle', (s) => s.del === 'G'], ['Det nye', (s) => s.del === 'N'], ['Under', med('moses', 'jericho', 'jona', 'daniel', 'storm', 'bread', 'elia', 'fangst', 'paske', 'fengsel', 'ovnen', 'kana', 'taket', 'pinse', 'budene', 'vannet', 'lasarus', 'damaskus')], ['Lignelser', med('samaritan', 'sauen', 'son', 'husene', 'samann')], ['Jesus’ liv', med('jul', 'vismenn', 'dapen', 'kana', 'fangst', 'berg', 'taket', 'storm', 'bread', 'vannet', 'lasarus', 'sakkeus', 'nattverd', 'langfredag', 'paske')], ['Modige folk', med('david', 'ester', 'daniel', 'moses', 'gideon', 'elia', 'fengsel', 'ovnen', 'rut', 'taket', 'abraham', 'samson', 'vannet', 'damaskus')], ['Med dyr', med('skapelse', 'noah', 'jona', 'daniel', 'jul', 'sauen', 'son', 'samaritan', 'eden', 'abraham', 'samson', 'vismenn', 'dapen')], ['Til sjøs', med('noah', 'moses', 'jona', 'storm', 'fangst', 'vannet')]]; let valgt = 0;
function openBook() {
  if ((G.mission ?? null) !== null) { popup('Gjør ferdig det du holder på med først', '#ffe08a'); return; } if (G.sin >= 1) { popup('Rist av deg kirkevergene først', '#ffe08a'); return; }
  const L = $('bokark'), n = count(), done = B.read(); L.textContent = ''; G.mode = 'shop'; document.exitPointerLock?.();
  const head = el('header', ''), shut = el('button', 'lukk', 'Lukk boka'); shut.onclick = shutBook; if (!G.touch) shut.append(el('kbd', '', 'X')); head.append(el('h2', '', 'Bibelen'), el('p', '', `${n} av ${B.STORIES.length} fortellinger spilt. Velg én, og gå inn i den. En ny fortelling gir ${B.LONN.forst} kr.`), shut); L.append(head);
  const nav = el('nav', ''), liste = B.STORIES.filter(FILTER[valgt][1]); FILTER.forEach(([navn, regel], i) => { const c = el('button', '', navn); c.append(el('small', '', B.STORIES.filter(regel).length)); c.setAttribute('aria-pressed', i === valgt); c.onclick = () => { valgt = i; const x = nav.scrollLeft; openBook(); const n = L.querySelector('nav'); n.scrollLeft = x; n.children[i].focus({ preventScroll: true }); n.children[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }; nav.append(c); }); L.append(nav); L.classList.toggle('filt', valgt > 0);
  if (!liste.length) L.append(el('p', 'tom', 'Du har spilt alle. Velg «Alle» for å spille en om igjen.'));
  liste.forEach((s, i) => {
    if (!valgt && s.del !== liste[i - 1]?.del) L.append(el('h3', s.del === 'G' ? 'gt' : 'nt', s.del === 'G' ? 'Det gamle testamentet' : 'Det nye testamentet'));
    const b = el('button', `${s.del === 'G' ? 'gt' : 'nt'}${done[s.id] ? ' lest' : ''}`), t = el('b', '', s.name); if (!G.touch && i < 9) t.prepend(el('kbd', '', i + 1));
    b.append(t, el('em', '', s.ref), el('span', '', s.idea), el('i', '', s.teaser), el('small', '', done[s.id] ? `✓ Fullført. ${B.LONN.igjen} kr for å spille den om igjen` : `${B.LONN.forst} kr, 60 nåde og ${teaches(s.id)}`)); b.onclick = () => choose(s); L.append(b);
  });
  $('bok').classList.add('on'); L.scrollTop = 0; { const c = nav.children[valgt]; nav.scrollLeft = c.offsetLeft - (nav.clientWidth - c.offsetWidth) / 2; } (L.querySelector(':scope>button:not(.lest)') || shut).focus({ preventScroll: true }); sfx('ui');
}
function shutBook() { I.hit.clear(); G.resume(); sfx('ui'); }
function choose(s) { shutBook(); B.start(s); }
export function initLibrary(o) {
  B = o; $('bok').addEventListener('click', (e) => { if (e.target === $('bok')) shutBook(); });
  // 1–9 velger, pilene flytter, X, E og Esc lukker. Enter og mellomrom trykker på den som er merket.
  addEventListener('keydown', (e) => {
    if (!shown()) return; const L = [...$('bokark').querySelectorAll(':scope>button')], n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code), at = L.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code]; if (e.code === 'Tab') return; e.stopImmediatePropagation(); if (e.repeat && !step) { e.preventDefault(); return; }
    if (n) { e.preventDefault(); L[n[1] - 1]?.click(); } else if (step) { e.preventDefault(); L[(at + step + L.length) % L.length]?.focus(); } else if (['KeyX', 'KeyE', 'Escape'].includes(e.code)) { e.preventDefault(); shutBook(); }
  }, true);
}
