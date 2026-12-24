import * as THREE from 'three';
import { G, clamp } from './util.js';
import { Geo, puff } from './gfx.js';
import { PLACES, addBoxCollider } from './world.js';
import { drawBox } from './people.js';

// Små øyeblikk Jonas og Lydia kan dele på bestemte steder. Alt er frivillig, og samholdet øker bare første gang.
// J og L er hvor de står: { x, z, h, y (senkes når de sitter) }. shots er kameraet: fra, mot, brennvidde og hvor det glir.
// lines: [kamera, hvem, replikk]. m er antall fullførte oppdrag.
const P = PLACES, S = 'sit', clear = (c) => c.weather !== 'rain';
const cup = (p, c) => { const s = Math.sin(p.h), k = Math.cos(p.h), sip = Math.max(0, Math.sin(G.t * 0.7 + p.x)) ** 6, f = 0.34 - sip * 0.1, y = p.y + 1.19 + sip * 0.26, x = p.x + s * f, z = p.z + k * f; drawBox(x, y, z, 0.085, 0.12, 0.085, c, 0, p.h); drawBox(x, y + 0.06, z, 0.072, 0.008, 0.072, 0x3a2416, 0, p.h); p.grip = [-1, 1].map((e) => ({ s: e, x: x + k * e * 0.065, y: y - 0.01, z: z - s * e * 0.065, k: 1 })); if (Math.random() < G.dt * 4) puff(x, y + 0.12, z, { color: 0xffffff, alpha: 0.16, vy: 0.25, spread: 0.06, life: 0.8, size: 0.03, size1: 0.09 }); };
export const MOMENTS = [
  { id: 'kaffe', ask: 'Ta en kaffe sammen', x: 121, z: -104.6, r: 4.5, min: 8, act: 'kopp', J: { x: 120.35, z: -104.6, h: Math.PI / 2 }, L: { x: 121.65, z: -104.6, h: -Math.PI / 2 },
    shots: [{ p: [121, 1.75, -101.3], l: [121, 1.35, -104.6], fov: 42, d: [0.5, 0, 0] }, { p: [119.8, 1.72, -103.5], l: [121.6, 1.5, -104.6], fov: 38, d: [0, 0, -0.1] }, { p: [122.2, 1.72, -103.5], l: [120.4, 1.55, -104.6], fov: 38, d: [0, 0, -0.1] }],
    lines: () => [[0, 'Jonas', 'To kaffe. Én svart, og én med alt for mye melk.'], [1, 'Lydia', 'Du husket det.'], [2, 'Jonas', 'Det er det eneste jeg kan utenat. Det og Amazing Grace.'], [1, 'Lydia', 'Den er iskald, Jonas.'], [2, 'Jonas', 'Køen var hyggelig. Jeg ble litt.'], [0, 'Lydia', '… Den er god likevel.']], draw: (J, L) => { cup(J, 0xf2efe6); cup(L, 0xd8336f); } },
  { id: 'bedehus', ask: 'Sett dere ved øvingsrommet', x: -174.6, z: -170.6, r: 4.5, min: 18, J: { x: -175.05, z: -171.55, h: 0, pose: S }, L: { x: -174.15, z: -171.55, h: 0, pose: S },
    shots: [{ p: [-174.4, 1.5, -167.4], l: [-174.6, 1.05, -171.5], fov: 44, d: [-0.7, 0, 0] }, { p: [-172.6, 1.35, -169.9], l: [-174.4, 1.05, -171.5], fov: 40, d: [0, 0, 0.3] }, { p: [-176.7, 1.35, -169.9], l: [-174.9, 1.05, -171.5], fov: 40, d: [0, 0, 0.3] }],
    lines: (m) => [[0, 'Lydia', 'Kjelleren til Ebeneser. Tre dager i uka i fem år.'], [2, 'Jonas', '«Ingen dans etter 21.» Vi stampet takten i smug.'], [1, 'Lydia', 'Vinduet vårt er murt igjen. Men klistremerket sitter der ennå.'], [2, 'Jonas', '«Treenigheten». Med skrivefeil.'], ...(m < 5 ? [[0, 'Lydia', 'Det var han på trommer som skrev det.'], [2, 'Jonas', 'Jeg savner ham. Er det rart?'], [1, 'Lydia', 'Nei. Det er ikke rart.']] : m === 5 ? [[0, 'Lydia', 'Magnus skrev det. Han nektet å rette det opp.'], [2, 'Jonas', 'Han sitter vel alene i det tårnet nå.'], [1, 'Lydia', 'Ja. Og vi sitter her. Det er noe galt med det regnestykket.']] : [[0, 'Lydia', 'Magnus vil ha det ned og rammet inn.'], [2, 'Jonas', 'Med skrivefeilen?'], [1, 'Lydia', 'Særlig med skrivefeilen.']])] },
  { id: 'ark', ask: 'Sett dere på bryggekanten', x: -147.4, z: 326, r: 4.5, min: 28, J: { x: -148.85, z: 326.45, h: -Math.PI / 2, pose: S, y: -0.24 }, L: { x: -148.85, z: 325.5, h: -Math.PI / 2, pose: S, y: -0.24 },
    shots: [{ p: [-145.2, 1.7, 326.1], l: [-150, 0.85, 325.9], fov: 52, d: [-0.7, 0, 0] }, { p: [-151.6, 0.9, 328.4], l: [-148.8, 0.72, 325.9], fov: 40, d: [0, 0, -0.4] }, { p: [-151.6, 0.9, 323.4], l: [-148.8, 0.72, 326.1], fov: 40, d: [0, 0, 0.4] }],
    lines: () => [[0, 'Jonas', 'Det var her jeg sto kvelden før bussen.'], [1, 'Lydia', 'Jeg vet. Jeg så deg fra kaia.'], [2, 'Jonas', 'Hvorfor kom du ikke bort?'], [1, 'Lydia', 'Hvorfor snudde du deg ikke?'], [0, 'Jonas', '…'], [2, 'Jonas', 'Jeg ventet på et tegn.'], [1, 'Lydia', 'Jeg vinket, Jonas. Med begge armene.'], [0, 'Jonas', 'Da skal jeg se bedre etter fra nå av.']] },
  { id: 'stave', ask: 'Se utover byen', x: 0, z: -484, r: 5.5, min: 38, J: { x: -0.42, z: -483, h: 0 }, L: { x: 0.42, z: -483, h: 0 }, hands: 60,
    shots: [{ p: [1.1, 9.1, -486.6], l: [-0.1, 8.55, -478], fov: 50, d: [-0.8, 0.12, 0] }, { p: [2.2, 8.7, -480.7], l: [0.1, 8.42, -483], fov: 38, d: [-0.4, 0, 0] }, { p: [-2.2, 8.7, -480.7], l: [-0.1, 8.45, -483], fov: 38, d: [0.4, 0, 0] }],
    lines: () => [[0, 'Lydia', 'Hele byen får plass under tommelen herfra.'], [2, 'Jonas', 'Da jeg var liten, trodde jeg at verden sluttet ved den siste gatelykta.'], [1, 'Lydia', 'Og så reiste du for å sjekke.'], [2, 'Jonas', 'Den gjør ikke det. Det er bare flere gatelykter.'], [1, 'Lydia', 'Fant du noe fint der ute?'], [0, 'Jonas', 'Ja. Veien hit.']] },
  { id: 'strand', ask: 'Se på himmelen sammen', x: 139, z: 311, r: 6, min: 45, when: (c) => c.night && clear(c), hint: 'natt', J: { x: 138.55, z: 312.2, h: 0, pose: S }, L: { x: 139.42, z: 312.2, h: 0, pose: S }, hands: 70, draw: () => heaven(1),
    shots: [{ star: 1, p: [139, 0.75, 308.4], l: [139, 4.6, 320], fov: 62, d: [0, 0.1, 0.5] }, { star: 1, p: [141.4, 1.25, 314.4], l: [138.95, 1.02, 312.2], fov: 38, d: [-0.4, 0, 0] }, { star: 1, p: [136.6, 1.25, 314.4], l: [139, 1.02, 312.2], fov: 38, d: [0.4, 0, 0] }],
    lines: (m) => [[0, 'Jonas', 'Hør. Ingenting.'], [1, 'Lydia', 'Det er bølger. Og en måke med dårlig samvittighet.'], [0, 'Lydia', 'Jeg satt her den første vinteren. Jeg valgte ut en stjerne og kjeftet på den.'], [2, 'Jonas', 'Hva sa du?'], [1, 'Lydia', 'At du kunne ha ringt.'], [2, 'Jonas', 'Hvilken var det? Så skal jeg be om unnskyldning til den.'], ...(m >= 12 ? [[1, 'Lydia', 'Den slapp fri i julen. Se på den andre, ved siden av. Den er vår.']] : [[1, 'Lydia', 'Den der. Hun venter fortsatt. Men hun er ikke så sint lenger.']]), [0, 'Jonas', '…']] },
  { id: 'dans', ask: 'Dans med meg', x: 36, z: -26.4, r: 5, min: 70, dance: true, J: { x: 36, z: -26.66, h: 0 }, L: { x: 36, z: -26.14, h: Math.PI }, music: 'glade',
    shots: [{ orbit: 3.5, y: 1.6, c: [36, 1.25, -26.4], a: 1.2, v: 0.12, fov: 44 }, { orbit: 2.8, y: 1.62, c: [36, 1.48, -26.4], a: 1.3, v: 0.1, fov: 38 }],
    lines: () => [[0, 'Lydia', 'Det er ikke noe musikk her.'], [1, 'Jonas', 'Hysj. Det er det.'], [1, 'Lydia', 'Du teller høyt.'], [0, 'Jonas', 'Ett, to, tre. Det er en vals. Alt fint er i tre.'], [1, 'Lydia', '… Ikke slutt å telle.']] },
];
// Stjerner og nordlys over fjorden. Tennes sakte når de to setter seg.
let sky = null, lit = 0;
export function heaven(on) {
  if (!sky) {
    if (!on) return; sky = new THREE.Group(); const n = 900, a = new Float32Array(n * 3), c = new Float32Array(n * 3), R = 1000; for (let i = 0; i < n; i++) { const u = Math.random() * 6.283, v = 0.06 + Math.random() ** 1.4 * 1.4, b = 0.35 + Math.random() ** 3 * 0.65; a.set([Math.sin(u) * Math.cos(v) * R, Math.sin(v) * R, Math.cos(u) * Math.cos(v) * R], i * 3); c.set([b, b * 0.96, b * (0.85 + Math.random() * 0.15)], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const o = { transparent: true, opacity: 0, depthWrite: false, fog: false, vertexColors: true, blending: THREE.AdditiveBlending }; sky.add(new THREE.Points(g, new THREE.PointsMaterial({ ...o, size: 2.6, sizeAttenuation: false })));
    for (let k = 0; k < 3; k++) { const W = 70, q = new THREE.PlaneGeometry(1, 1, W, 6), col = new Float32Array(q.attributes.position.count * 3), T = [[0.12, 0.9, 0.5], [0.1, 0.7, 0.6], [0.6, 0.25, 0.7]][k]; for (let i = 0; i < col.length / 3; i++) { const x = (i % (W + 1)) / W, y = 1 - Math.floor(i / (W + 1)) / 6, f = Math.sin(x * Math.PI) * (y < 0.01 ? 0 : (1 - y) ** 1.3) * 0.5 * (0.7 + 0.3 * Math.sin(x * 60 + k)); col.set(T.map((v) => v * f), i * 3); } q.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ ...o, side: THREE.DoubleSide })); m.frustumCulled = false; m.userData = { k, W }; sky.add(m); }
    sky.renderOrder = 1; G.scene.add(sky);
  }
  lit = clamp(lit + (on ? 0.5 : -1.2) * G.dt, 0, 1); sky.visible = lit > 0; if (!sky.visible) return; sky.position.copy(G.camera.position); const t = G.t;
  for (const m of sky.children) { m.material.opacity = lit; if (!m.isMesh) continue; const { k, W } = m.userData, p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = (i % (W + 1)) / W, y = 1 - Math.floor(i / (W + 1)) / 6, a = (x - 0.5) * (1.7 - k * 0.2) + k * 0.12, r = 900 + Math.sin(x * 9 + t * 0.25 + k * 2) * 60; p.setXYZ(i, Math.sin(a) * r, 250 + k * 70 + Math.sin(x * 7 + t * 0.32 + k) * 38 + y * 230, Math.cos(a) * r); } p.needsUpdate = true; }
}
// Faste ting på stedene, så man ser at noen har pleid å sitte der
export function initMoments() {
  const g = new Geo(); g.cyl(121, 0.15, -104.6, 0.26, 0.26, 0.05, 12, 0x3a3f46); g.cyl(121, 0.15, -104.6, 0.05, 0.05, 1, 8, 0x3a3f46); g.cyl(121, 1.13, -104.6, 0.36, 0.36, 0.05, 16, 0xf2ece0); addBoxCollider(121, -104.6, 0.4, 0.4, 1.3);
  g.box(-174.6, 0.15, -171.75, 2.1, 0.4, 0.5, 0x8a5a36); for (const s of [-1, 1]) g.box(-174.6 + s * 0.9, 0.05, -171.75, 0.12, 0.36, 0.46, 0x5b3a22);
  for (let i = 0; i < 9; i++) g.cyl(137.7 + i * 0.32, 0.0, 312.05 + Math.sin(i * 0.7) * 0.04, 0.23, 0.21, 0.4 - (i % 3) * 0.015, 9, [0x9a7a58, 0x8a6b4a, 0xa88762][i % 3]);
  G.scene.add(g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
}
export function shotAt(s, t) { // kameraet glir sakte gjennom hele bildet
  const e = clamp(t / 14, 0, 1); if (s.orbit) { const a = s.a + t * s.v; return { p: [s.c[0] + Math.sin(a) * s.orbit, s.y, s.c[2] + Math.cos(a) * s.orbit], l: [s.c[0], s.c[1] - s.orbit * 0.1, s.c[2]], fov: s.fov }; }
  const far = Math.hypot(s.p[0] - s.l[0], s.p[2] - s.l[2]); return { p: s.p.map((v, i) => v + s.d[i] * e), l: [s.l[0], s.l[1] - far * 0.09, s.l[2]], fov: s.fov };
}
