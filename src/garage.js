// Damaskus Bil: kjøp egne biler, bygg dem om i verkstedet og hent dem fram. Bilene ligger i G.save.garage.
import { G } from './util.js';
import { TYPES, makeCar, removeCar, setMod, showCar, unshow } from './cars.js';
import { addSpot } from './side.js';
import { openSalon, redraw } from './salon.js';
import { leaveCar } from './player.js';
import { popup, toast } from './hud.js';
import { sfx, hornTune } from './audio.js';

export const SALE = [['valfart', 700, 'Rust er bare bilens skriftemål'], ['bobla', 900, 'Liten, rund og alltid glad'], ['frelsevogn', 1200, 'Plass til hele bandet'], ['noah', 2600, 'Flyter ikke, men prøver'], ['testament', 2900, 'Stille som en bønn'], ['apostel', 3600, 'V8 med tolv disipler under panseret'], ['lam', 6500, 'Saktmodig navn. Usaktmodig bil.'], ['kalv', 7800, 'Gull. Moses er skuffet.'], ['seraf', 9900, 'Seks vinger, null bagasjerom']];
const HOME = [[-105, 68], [-98, 68], [-91, 68], [-84, 68]], LOT = [-187, 51]; // plassene utenfor Kollektivet, og henteplassen ved butikken
const PAINT = [['Kirkehvit', 0xf4f2ec, 'blank', 60], ['Sort får', 0x15161a, 'blank', 60], ['Pinserød', 0xc01822, 'blank', 80], ['Fjordblå', 0x1f5fa8, 'blank', 80], ['Edens grønne', 0x2f7a45, 'blank', 80], ['Vaffelgul', 0xf2b32e, 'blank', 80], ['Rosa nåde', 0xff5db1, 'blank', 120], ['Dåpsblå metallic', 0x4aa8d8, 'metallic', 180], ['Vinrød metallic', 0x7a1230, 'metallic', 180], ['Sølv, 30 av dem', 0xb8bec6, 'metallic', 180], ['Askeonsdag, matt', 0x3a3c42, 'matt', 260], ['Olivenberg, matt', 0x5a6238, 'matt', 260], ['Bispelilla perle', 0x7a3ad0, 'perle', 340], ['Nordlys perle', 0x20c8a0, 'perle', 340], ['Krom', 0xe8ecf2, 'krom', 700], ['Gullkalvgull', 0xffc030, 'krom', 1200]];
const HORN = { halle: ['Halleluja!', 0], deilig: ['Deilig er jorden', 180, [[65, 0, 0.5], [65, 0.5, 0.25], [65, 0.75, 0.25], [67, 1, 0.36], [64, 1.38, 0.12], [65, 1.5, 0.6]]], helgen: ['O når de hellige', 180, [[60, 0, 0.2], [64, 0.22, 0.2], [65, 0.44, 0.2], [67, 0.66, 0.7], [60, 1.5, 0.2], [64, 1.72, 0.2], [65, 1.94, 0.2], [67, 2.16, 0.7]]], glade: ['Glade jul', 180, [[67, 0, 0.45], [69, 0.46, 0.15], [67, 0.62, 0.3], [64, 0.94, 0.8]]], naade: ['Amazing Grace', 220, [[60, 0, 0.3], [65, 0.32, 0.6], [69, 0.94, 0.14], [65, 1.1, 0.14], [69, 1.26, 0.6], [67, 1.88, 0.3], [65, 2.2, 0.7]]] };
const RIMS = [['Standard', 0, 0], ['Hvite', 0xffffff, 90], ['Svarte', 0x303238, 90], ['Rosa', 0xff5db1, 140], ['Himmelblå', 0x4fc8ff, 140], ['Gull', 0xffc030, 380]];
const STRIPES = [['Uten striper', 0, 0], ['Hvite striper', 0xf6f3ea, 120], ['Sorte striper', 0x15161a, 120], ['Rosa striper', 0xff5db1, 150], ['Gullstriper', 0xf0b429, 220]], WINGS = [['Uten vinge', 0, 0], ['Leppespoiler', 1, 160], ['Racervinge', 2, 380], ['Englevinger', 3, 900]], ROOFS = [['Bart tak', '', 0], ['Skiboks', 'boks', 130], ['Lysbøyle', 'lys', 240], ['Neonkors', 'kors', 320], ['Glorie', 'glorie', 600]], GLOWS = [['Uten lys', 0, 0], ['Rosa understell', 0xff3fa4, 260], ['Himmelblått', 0x2aa8ff, 260], ['Grønt som Eden', 0x30ff80, 260], ['Bispelilla', 0x9a4bff, 260], ['Gyllent', 0xffb020, 340]];
const LEVELS = { motor: ['Motor', [['Original', 0, 'Som Vår Herre og fabrikken skapte den'], ['Trimmet', 400, '12 % mer toppfart og drag'], ['Turbofrelst', 950, '25 % mer av alt'], ['Pinsemotor', 2100, '40 % mer. Tungetale fra eksosen.']]], tank: ['Nitrotank', [['Original', 0, 'Varer drøyt tre sekunder'], ['Stor tank', 350, 'Varer nesten fem'], ['Olje på krukka', 900, 'Varer over seks. 1. Kong 17.']]], grip: ['Dekk', [['Original', 0, 'Runde'], ['Sportsdekk', 280, 'Sitter bedre i svingene'], ['Piggfrie av tro', 700, 'Sitter som et bibelvers']]] };
const garage = () => (G.save.garage ||= []), live = (o) => G.cars.find((c) => c.mine === o);
export const honk = (c) => { const h = HORN[c?.mod?.horn]?.[2]; if (h) hornTune(h); return !!h; };

function park(o, x, z, h) { // setter en egen bil på plass, og rydder unna det som står der
  let c = live(o); if (c && G.car === c) return c; for (const q of [...G.cars]) if (q !== c && !q.keep && q.driver !== 'player' && Math.hypot(q.x - x, q.z - z) < 5) removeCar(q); const s = HOME[garage().indexOf(o)] || HOME[0], keep = { x: s[0], z: s[1] };
  if (!c || c.gone) { c = makeCar(o.type, x, z, h, { mod: o, color: o.paint, keep }); c.mine = o; } else Object.assign(c, { x, z, h, y: 0.2, vx: 0, vz: 0, vy: 0, yaw: 0, f: 0, pitch: 0, roll: 0, driver: null }); c.keep = keep; c.hp = 100; c.told = false; return c;
}
export function spawnGarage() { for (const c of [...G.cars]) if (c.mine && !garage().includes(c.mine)) removeCar(c); garage().forEach((o, i) => { if (!live(o)) park(o, ...HOME[i], Math.PI / 2); }); }
// Knapper for å hente egne biler. shop: ved butikken, ellers utenfor Kollektivet
export const carMenu = (shop) => { const L = garage(); return L.length ? L.map((o, i) => ({ label: TYPES[o.type].name, sub: shop ? 'kjør fram' : 'sett utenfor', fn: () => { park(o, ...(shop ? [LOT[0] - i * 5, LOT[1]] : HOME[i]), shop ? 0 : Math.PI / 2); sfx('door'); popup(shop ? 'Bilen står klar utenfor' : 'Bilen står utenfor Kollektivet', '#9dffb0'); } })) : [{ label: 'Ingen egne biler ennå', sub: 'Damaskus Bil selger', off: true }]; };

let car = null, room = null; const SPOT = [0, -1.6];
const stand = (type, mod) => { if (car) unshow(car); car = showCar(type, room.x + SPOT[0], 0.26, SPOT[1], 0.6, mod); };
const stage = (turn) => { if (car) car.h = turn; const s = car ? car.T.L / 4.7 : 1; return { p: [room.x + 1.2, 2.15 * s, SPOT[1] + 7.9], l: [room.x + SPOT[0], 0.72 * s, SPOT[1]], fov: 52 * s }; };
export function openCars(first) { // bilsalongen
  room = G.inside; const pick = (id) => { const [t] = SALE.find((q) => q[0] === id); stand(t, { paint: TYPES[t].cols[0] }); }; let now = first || 'seraf';
  openSalon({ title: 'Damaskus Bil', sub: () => `${garage().length} av ${HOME.length} plasser brukt. Dra for å snu bilen.`, spin: 0.35, turn: 0.7, tabs: () => [['biler', 'Biler til salgs']],
    items: () => SALE.map(([id, kr, sub]) => { const T = TYPES[id]; return { id, name: T.name, sub: `${sub}. ${Math.round(T.vmax * 3.6)} km/t.`.replace('..', '.'), kr, color: T.cols[0], off: garage().length >= HOME.length }; }),
    pick: (t, q) => { now = q.id; pick(now); }, reset: () => { if (car?.type !== now) pick(now); },
    take: (t, q) => { const o = { type: q.id, paint: TYPES[q.id].cols[0], own: {} }; garage().push(o); park(o, ...LOT, 0); toast(TYPES[q.id].name, 'Gratulerer! Den står utenfor. Bygg den om i verkstedet, eller kjør!', 4200); }, stage, close: leave }); pick(now);
}
function leave() { if (car) unshow(car); car = null; stock(); }
const opt = (o, tab, id, L, k) => L.map(([name, v, kr]) => ({ id: `${id}${v}`, name, kr, own: !!o.own[`${id}${v}`], on: (o[id] || (typeof v === 'string' ? '' : 0)) === v, set: { [id]: v }, ...k(v) }));
export function openWorkshop(o) {
  room = G.inside; let sure = false; const T = TYPES[o.type], fit = (m) => { if (!car || car.type !== o.type) stand(o.type, m); else setMod(car, m); };
  openSalon({ title: 'Verkstedet', sub: () => T.name, spin: 0.2, turn: 0.7, tabs: () => [['lakk', 'Lakk'], ['felg', 'Felger'], ['stil', 'Striper'], ['vinge', 'Vinge'], ['tak', 'Tak'], ['lys', 'Lys'], ['kraft', 'Ytelse'], ['horn', 'Horn'], ['selg', 'Selg']],
    items: (t) => t === 'lakk' ? PAINT.map(([name, c, fin, kr]) => ({ id: name, name, sub: { blank: 'Blank', metallic: 'Metallic', matt: 'Matt', perle: 'Perlemor', krom: 'Speilblank' }[fin], kr, color: c, shine: fin, own: !!o.own[name], on: o.paint === c && (o.fin || 'blank') === fin && !!o.own[name], set: { paint: c, fin } }))
      : t === 'felg' ? opt(o, t, 'rim', RIMS, (v) => ({ color: v || 0xc8ccd2 })) : t === 'stil' ? opt(o, t, 'stripe', STRIPES, (v) => (v ? { color: v } : { icon: '–' })) : t === 'vinge' ? opt(o, t, 'wing', WINGS, (v) => ({ icon: ['–', '▂', '🏁', '👼'][v] })) : t === 'tak' ? opt(o, t, 'roof', ROOFS, (v) => ({ icon: { '': '–', boks: '🎿', lys: '💡', kors: '✝', glorie: '😇' }[v] })) : t === 'lys' ? opt(o, t, 'glow', GLOWS, (v) => (v ? { color: v } : { icon: '–' }))
        : t === 'kraft' ? Object.entries(LEVELS).flatMap(([id, [n, L]]) => L.map(([name, kr, sub], v) => ({ id: id + v, name: `${n}: ${name}`, sub, kr, icon: { motor: '🔧', tank: '🔥', grip: '🛞' }[id], own: !!o.own[id + v], on: (o[id] || 0) === v, set: { [id]: v } })))
          : t === 'horn' ? Object.entries(HORN).map(([id, [name, kr]]) => ({ id, name, kr, icon: '📯', own: !!o.own[id], on: (o.horn || 'halle') === id, toggle: true, set: { horn: id } })) : [{ id: 'selg', name: sure ? 'Trykk igjen for å selge' : `Selg for ${worth(o).toLocaleString('nb-NO')} kr`, sub: 'Halv pris tilbake. Bilen får et nytt og godt hjem.', icon: '👋', own: true, ownText: 'Selg' }],
    pick: (t, q) => { fit({ ...o, ...q.set }); if (q.set.horn) honk({ mod: q.set }); }, reset: () => fit(o),
    take: (t, q, bought) => { if (t === 'selg') { if (!sure) { sure = true; return; } G.save.kr += worth(o); const c = live(o); if (c) { if (G.car === c) leaveCar(true); removeCar(c); } garage().splice(garage().indexOf(o), 1); popup('Solgt!', '#9dffb0'); setTimeout(() => document.getElementById('salclose').click()); return; } sure = false; if (bought) o.own[q.id] = 1; Object.assign(o, q.set); fit(o); const c = live(o); if (c) setMod(c, o); if (q.set.horn) honk({ mod: o }); }, stage, close: leave }); redraw();
}
const worth = (o) => Math.round(((SALE.find((q) => q[0] === o.type)?.[1] || 0) + Object.keys(o.own).length * 60) / 20) * 10;
export const workMenu = () => { const L = garage(); return L.length ? L.map((o) => ({ label: TYPES[o.type].name, sub: 'bygg om', fn: () => openWorkshop(o) })) : [{ label: 'Kjøp en bil først', sub: 'så bygger vi den om', off: true }]; };

// Bilene som står utstilt når man kommer inn
const SHOWN = [['lam', -9.2, -5, 0.9], ['noah', -9.2, 1.6, 0.9], ['kalv', 9.2, -5, -0.9], ['apostel', 9.2, 1.6, -0.9]]; let shown = [];
export function stock() { if (!G.inside || G.inside.id !== 'bil') return; room = G.inside; if (!shown.length) shown = SHOWN.map(([t, x, z, h]) => showCar(t, room.x + x, 0, z, h, { paint: TYPES[t].cols[0] })); if (!car) car = showCar('seraf', room.x + SPOT[0], 0.26, SPOT[1], 0.7, { paint: TYPES.seraf.cols[0], fin: 'perle', glow: 0x2aa8ff }); }
export function clear() { shown.forEach(unshow); shown = []; if (car) unshow(car); car = null; }
export const turnShow = (dt) => { if (car) car.h += dt * 0.35; };
export function initGarage(enter) { // kjør inn på det gule feltet foran porten
  addSpot({ x: -168, z: 40, r: 3.4, icon: '🔧', color: '#ff9d2e', name: 'Verksted', title: 'Verkstedet', drive: true, up: 4.6, menu: () => { const o = G.car?.mine; if (G.car && !o) return [{ label: 'Bare egne biler', sub: 'Kjøp en inne i butikken', off: true }]; return (o ? [o] : garage()).map((q) => ({ label: `Bygg om ${TYPES[q.type].name}`, sub: 'Kjør inn', fn: () => { if (G.car) { leaveCar(true); } enter(); openWorkshop(q); } })).concat(o || garage().length ? [] : [{ label: 'Ingen egne biler ennå', off: true }]); } });
}

