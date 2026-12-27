// Små hjelpefunksjoner og delt spilltilstand.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const mod = (a, n) => ((a % n) + n) % n;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
export const rand = (a, b) => a + Math.random() * (b - a);
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// G er den ene globale spilltilstanden. Modulene leser og skriver her i stedet
// for å importere hverandre på kryss og tvers.
export const G = {
  mode: 'title', // title | play | pause | shop
  t: 0, dt: 0, hour: 20.2,
  scene: null, camera: null, renderer: null,
  people: [], cars: [], duo: [], active: 0,
  sin: 0, sinTimer: 0, caught: 0,
  cam: { yaw: Math.PI, pitch: 0.12, dist: 5.4, idle: 0, shake: 0 },
  touch: false,
  settings: { quality: 'high', weather: 'auto', volume: 0.7, music: 0.6, sens: 1, kind: 'off', voice: 'on' },
  save: null,
  // Snill modus: ingen blir påkjørt, frastjålet noe eller kastet i lufta.
  get kind() { return this.settings.kind === 'on'; },
  get player() { return this.duo[this.active]; },
  get car() { return this.player ? this.player.car : null; },
  // Posisjonen til den som styres, enten til fots eller i bil.
  get focus() { return this.car || this.player; },
};

const KEY = 'gta-gospel-save-v1';
export const fresh = () => ({ mission: 0, points: 0, kr: 150, bond: 0, talks: {}, moments: {}, seen: {}, books: [], ramps: [], waffles: 20, booms: 1, armor: 0, tank: false, story: 1, blessed: 0, unlocked: false, members: 0, church: {}, organ: {}, side: { waffle: { best: 0, served: 0 }, race: {}, fish: {}, lys: 0, hellig: false }, bible: {}, settings: null });
export function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* privat modus */ }
  if (s && !s.story && s.mission) s.seen = { ...s.seen, opening: 1 }; // lagret før historien kom: ikke tving fram åpningen
  G.save = Object.assign(fresh(), s || {});
  if (s && s.bond === undefined) G.save.bond = Math.min(84, G.save.mission * 7); // eldre lagringer: samholdet følger historien
  if (G.save.settings) Object.assign(G.settings, G.save.settings);
  return !!s;
}
// Historien kan be om snø en stund. Spillerens eget valg ligger urørt i lagringen og kommer tilbake etterpå.
const layer = { mission: null, scene: null }; let own = null, forced = null;
const ownWeather = () => (forced && G.settings.weather === forced ? own : G.settings.weather);
export const hellig = () => !!G.save?.side?.hellig; // Amen-bazookaen er forvandlet i «Lyset over fjorden», og går aldri tom
export function forceWeather(who, w) { const o = ownWeather(); if (forced && G.settings.weather !== forced) layer.mission = null; layer[who] = w; own = o; forced = layer.scene || (o === 'auto' ? layer.mission : null); G.settings.weather = forced || o; }
export function writeSave() {
  G.save.settings = { ...G.settings, weather: ownWeather() };
  try { localStorage.setItem(KEY, JSON.stringify(G.save)); } catch { /* privat modus */ }
}
export function resetSave() { G.save = fresh(); writeSave(); }
