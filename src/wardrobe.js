// Garderoben: klærne Jonas og Lydia eier og har på seg. Utseendet i LOOKS endres direkte, så klærne følger med i filmscenene.
import { G } from './util.js';
import { LOOKS } from './people.js';
import { openSalon, redraw } from './salon.js';

const WHO = ['jonas', 'lydia'], BASE = WHO.map((k) => ({ ...LOOKS[k] })), KEEP = ['skin', 'hair', 'hs', 'long', 'her', 'iris', 'hode', 'beard', 'size', 'wide', 'name'];
const knit = (a, b, c, d) => [{ shirt: a, band: 0xf2f2f2, band2: c }, { shirt: b, band: 0xffd166, band2: d }], W = 0xf6f3ea, K = 0x17171c;
// [id, navn, tekst, pris, ikon, Jonas, Lydia]
export const SETS = [
  ['genser', 'Strikkegenser', 'Den du kom i', 0, '🧶', ...knit(0x1f3557, 0xd8336f, 0xd0303c, 0xffd166)], ['rod', 'Rød genser', 'Varm som en lovsang', 0, '🧶', ...knit(0x8a1f2a, 0x2f6e4a, 0xffd166, 0xf2f2f2)], ['lys', 'Lys genser', 'Tåler ikke syltetøy', 0, '🧶', ...knit(0xd9d2c2, 0x4a3a7a, 0x1f3557, 0xff9ad5)], ['sort', 'Svart genser', 'Alvorlig, men strikket', 0, '🧶', ...knit(0x222228, 0xe9e2d2, 0x8a8f98, 0xd8336f)],
  ['hette', 'Hallelujaklubben', 'Hettegenser med lomme til nattverdskjeks', 120, '🙌', { shirt: 0xd8336f, hood: true, pants: 0x2b2d42 }, { shirt: 0x3fb8b0, hood: true, pants: 0x3a4150 }],
  ['trening', 'Treningsdress 1994', 'Fra menighetsweekenden i Hemsedal', 150, '🏃', { shirt: W, jacket: 0x6a2fa0, pants: 0x18a0a0, shoes: W }, { shirt: W, jacket: 0xff5db1, pants: 0x3a4ab8, shoes: W }],
  ['regn', 'Regntøy', 'Bergensk hverdagsrustning', 160, '☔', { shirt: 0x30343c, jacket: 0xf0c020, pants: 0xe0b010, shoes: 0x2f6e4a, sole: 0xf0c020 }, { shirt: 0x30343c, jacket: 0xf0c020, pants: 0x1f3557, shoes: 0xd0303c, sole: W }],
  ['sommer', 'Sommerklær', 'For Solstranda og optimister', 150, '🌞', { shirt: 0x7ac8e0, sleeve: 'hud', pants: 0xd8c8a0, shoes: W }, { shirt: 0xffd166, sleeve: 'hud', skirt: 0xff8a5a, pants: 0xff8a5a, tights: 'hud', shoes: W }],
  ['jul', 'Julegenser', 'Lyser nesten av seg selv', 190, '🎄', { shirt: 0xb01824, band: W, band2: 0x2f8a4a }, { shirt: 0x1f6a3a, band: W, band2: 0xe0303c }],
  ['dongeri', 'Dongerijakke', 'For friluftsgudstjenester', 280, '🧥', { shirt: W, jacket: 0x3f5f8a, stoff: 'dongeri', pants: 0x2b3a55, shoes: 0x7a4a26 }, { shirt: 0xffb0d0, jacket: 0x5a80b0, pants: 0x2b2d42, shoes: W }],
  ['skinn', 'Skinnjakke', '«Herrens ryttere» på ryggen', 450, '🏍️', { shirt: 0xf2f2f2, jacket: 0x1c1a1c, pants: 0x24262e, shoes: 0x15151a, sole: 0x2a2a2e }, { shirt: 0xd8336f, jacket: 0x1c1a1c, pants: 0x1c1c22, shoes: 0x15151a, sole: 0x2a2a2e }],
  ['kordrakt', 'Kordrakt', 'Klar for andre stemme', 320, '🎶', { shirt: 0x2f5fb8, robe: true, stole: 0xffffff, pants: K }, { shirt: 0xb02a5a, robe: true, stole: 0xffe08a, pants: K }],
  ['prest', 'Prestekjole', 'Med pipekrage. Ingen garanti for preken.', 520, '⛪', { shirt: 0x15151a, robe: true, ruff: true, pants: 0x15151a, shoes: 0x15151a }, { shirt: 0x15151a, robe: true, ruff: true, pants: 0x15151a, shoes: 0x15151a }],
  ['dress', 'Søndagsdressen', 'Bryllup, dåp og politiavhør', 680, '🤵', { shirt: 0xffffff, jacket: 0x26304a, tie: 0xd8336f, pants: 0x26304a, shoes: 0x15151a, sole: 0x15151a }, { shirt: 0xffffff, jacket: 0xd8336f, suit: true, wings: true, skirt: 0xd8336f, pants: 0xd8336f, tights: 0x2a2430, shoes: 0x15151a, sole: 0x15151a }],
  ['bunad', 'Bunad', 'Koster det samme som en liten bil', 950, '🇳🇴', { shirt: W, vest: true, jacket: 0x7a1f2a, sleeve: 0xffffff, silver: true, pants: K, knee: true, shoes: 0x15151a }, { shirt: 0x1d2f5a, vest: true, sleeve: 0xffffff, skirt: 0x1d2f5a, long2: true, apron: W, band: 0xc0392b, band2: 0xffd166, silver: true, pants: 0x1d2f5a, tights: W, shoes: 0x15151a }],
  ['gull', 'Gulldressen', 'Brukt av Mammon. Lukter anger.', 2500, '✨', { shirt: K, jacket: 0xe0ac20, tie: 0xffe08a, pants: 0xc89a18, shoes: 0xe0ac20, sole: K }, { shirt: K, jacket: 0xe0ac20, suit: true, pants: 0xc89a18, shoes: 0xe0ac20, sole: K }],
];
export const HEADS = [['', 'Bart hode', 'Gud teller hårstråene', 0, '🙂', {}], ['lue', 'Nisselue', 'Hele året, om du tør', 60, '🎅', { lue: 0xc0392b }], ['blalue', 'Blå lue', 'Strikket av kvinneforeningen', 60, '🧢', { lue: 0x1f5a8a, lue2: 0xffd166 }], ['krans', 'Blomsterkrans', 'Plukket i Edens hage', 70, '🌸', { krans: 1 }], ['caps', 'Caps', '«Spør meg om vafler»', 90, '🧢', { kaps: 0xd8336f, kaps2: 0xf6f3ea }], ['hatt', 'Predikanthatt', 'Gir tyngde til alt du sier', 160, '🎩', { hat: 0x3a2618 }], ['mitra', 'Bispelue', 'Kjøpt på bruktsalg. Ikke spør.', 650, '👑', { mitra: 0xf6f1e4 }], ['glorie', 'Glorie', 'Selvlysende. Fortjent? Tja.', 1500, '😇', { halo: 1 }]];
export const EXTRAS = [['briller', 'Briller', 'For å lese det med liten skrift', 50, '👓', { glasses: true }], ['sol', 'Solbriller', 'Lyset skinner i mørket', 90, '🕶️', { shades: true }], ['skjerf', 'Skjerf', 'To meter nestekjærlighet', 70, '🧣', { scarf: 0xc0392b }], ['votter', 'Votter', 'Begge er venstre', 40, '🧤', { gloves: 0x8a1f2a }], ['sekk', 'Ryggsekk', 'Plass til 40 vafler', 110, '🎒', { bag: 0x4f7f4a }]];
const PART = { klar: SETS, hode: HEADS, pynt: EXTRAS };

const data = () => { const s = G.save; if (!s.clothes) { const o = ['genser', 'rod', 'lys', 'rod', 'sort'][s.outfit || 0]; s.clothes = { own: {}, on: [0, 1].map(() => ({ set: o, head: '', ex: [] })) }; } return s.clothes; };
function wear(i, c) {
  const L = LOOKS[WHO[i]], q = SETS.find((x) => x[0] === c.set) || SETS[0], o = { pants: BASE[i].pants, shoes: BASE[i].shoes, ...q[5 + i], ...(HEADS.find((x) => x[0] === c.head) || HEADS[0])[5] }; for (const e of EXTRAS) if (c.ex.includes(e[0])) Object.assign(o, e[5]);
  if (o.shades) delete o.glasses; for (const k of ['sleeve', 'tights']) if (o[k] === 'hud') o[k] = L.skin; for (const k of Object.keys(L)) if (!KEEP.includes(k)) delete L[k]; Object.assign(L, o);
}
export const dress = () => data().on.forEach((c, i) => wear(i, c));
const plus = (c, t, id) => (t === 'klar' ? { ...c, set: id } : t === 'hode' ? { ...c, head: id } : { ...c, ex: c.ex.includes(id) ? c.ex.filter((e) => e !== id) : [...c.ex, id] });
// home: garderoben hjemme viser bare det man eier
export function openWardrobe(home) {
  const D = data(); let i = G.active; const own = (t, q) => !q[3] || !!D.own[`${t}:${q[0]}`], put = () => { G.duo.forEach((p, k) => Object.assign(p, { x: at.x + (k === i ? 0 : 1.15), z: at.z - (k === i ? 0 : 0.5), y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', tilt: 0, dance: 0, talk: 0, cue: k === i ? undefined : '' })); };
  const r = G.inside, at = home ? { x: r.x, z: -0.2 } : { x: r.x, z: -3.1 }, back = G.duo.map((p) => [p.x, p.z, p.h]); put();
  openSalon({
    title: home ? 'Garderoben' : 'Fikenbladet', sub: () => (home ? 'Alt dere eier. Nye klær fås på Fikenbladet.' : 'Klær siden 1. Mosebok. Dra for å snu.'), turn: 0.35,
    tabs: () => [['klar', 'Klær'], ['hode', 'På hodet'], ['pynt', 'Tilbehør'], ['hvem', ['Lydias tur', 'Jonas sin tur'][i]]].map((t) => t),
    items: (t) => (t === 'hvem' ? WHO.map((w, k) => ({ id: w, name: ['Jonas', 'Lydia'][k], sub: 'Velg hvem som skal prøve', icon: '👤', own: true, on: k === i, ownText: 'Bytt', onText: 'Prøver nå' })) : PART[t].filter((q) => !home || own(t, q)).map((q) => { const c = D.on[i], on = t === 'klar' ? c.set === q[0] : t === 'hode' ? c.head === q[0] : c.ex.includes(q[0]); return { id: q[0], name: q[1], sub: q[2], kr: q[3], icon: q[4], own: own(t, q), on, toggle: t === 'pynt' }; })),
    pick: (t, q) => wear(i, plus(D.on[i], t, q.id)), reset: () => dress(),
    take: (t, q, bought) => { if (t === 'hvem') { i = WHO.indexOf(q.id); put(); return; } if (bought) D.own[`${t}:${q.id}`] = 1; D.on[i] = plus(D.on[i], t, q.id); dress(); },
    stage: (turn) => { const p = G.duo[i], b = G.duo[1 - i]; p.h = turn; b.h = -0.5; p.gaze = b.gaze = null; return { p: [at.x - 0.1, 1.45, at.z + 4.1], l: [at.x + 0.12, 1.0, at.z], fov: 33 }; },
    close: () => { G.duo.forEach((p, k) => { [p.x, p.z, p.h] = back[k]; p.cue = undefined; }); G.cam.yaw = G.player.h; },
  }); redraw();
}
