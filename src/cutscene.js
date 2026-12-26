// Filmscener: kamera, skuespillere, bjelker, undertekster og «Hopp over».
// En scene spilles i sin egen lille verden. Folk, biler og spillere legges til side når den starter,
// og kommer tilbake akkurat slik de var, enten scenen ble sett ferdig, hoppet over eller feilet.
// Det som skal endre seg i spillet, gjør den som starter scenen, etterpå. Da blir resultatet alltid det samme.
import * as THREE from 'three';
import { G, clamp, wrap, dampAngle, damp, forceWeather } from './util.js';
import { tap } from './input.js';
import { groundH } from './world.js';
import { U } from './shade.js';
import { makePerson, LOOKS } from './people.js';
import { stride } from './figure.js';
import { B as BEIN, figurKlar } from './avatar.js';
import { dyr } from './dyr.js';
import { makeCar, bilKlar } from './cars.js';
import { sfx, setStation, station } from './audio.js';
import { here } from './rooms.js';
import { speak, preload } from './voice.js';

const $ = (id) => document.getElementById(id);
export const NOA = { name: 'Noa', skin: 0xc98d62, hair: 0xe9e4da, beard: 0xe9e4da, shirt: 0x7a5a36, jacket: 0x2d5a4a, pants: 0x4a3a2a, lue: 0x1f3557, wide: 1.12 };
export const MONSEN = { ...LOOKS.mammon, name: 'Magnus', shades: false };
export const CAST = { j: ['Jonas', LOOKS.jonas], l: ['Lydia', LOOKS.lydia], b: ['Biskop Bodil', LOOKS.bodil], m: ['Magnus', MONSEN], n: ['Noa', NOA], jl: ['Jonas og Lydia'], radio: ['Radio Nådevik'] };

// ---------- Rekvisitter av enkle former ----------
const SHAPE = { ball: new THREE.SphereGeometry(0.5, 16, 12), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20), cone: new THREE.ConeGeometry(0.5, 1, 16) }, mats = new Map();
const matOf = (c, glow) => { const k = c + (glow ? 'g' : ''); if (!mats.has(k)) mats.set(k, glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(glow === true ? 1.6 : glow) }) : new THREE.MeshLambertMaterial({ color: c })); return mats.get(k); };
export const part = (g, s, c, x, y, z, sx, sy, sz, o = {}) => { const m = new THREE.Mesh(SHAPE[s], matOf(c, o.glow)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); m.castShadow = !o.glow; m.receiveShadow = !o.glow; g.add(m); return m; };
export const sign = (g, tex, x, y, z, w, h, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, 0); if (o.dim) m.material.color.setScalar(o.dim); g.add(m); return m; };

const v = new THREE.Vector3(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), e1 = new THREE.Euler(), q1 = new THREE.Quaternion();
const xyz = (p) => (Array.isArray(p) ? p : [p.x, p.y ?? 0, p.z]), mix = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
export const portrait = () => innerWidth / innerHeight < 0.9;

class Scene {
  constructor(def, done) {
    Object.assign(this, { def, done, id: def.id, a: {}, props: [], cars: [], t: 0, ct: 0, shot: null, black: def.black ?? 1, blackTo: 0, blackV: 2.4, music: def.music ?? null, hour: def.hour, keyI: def.key ?? 1 });
    const L = here.lamp; this.old = { people: G.people, cars: G.cars, duo: G.duo, active: G.active, hour: G.hour, last: G.lastHour, inside: G.inside, talking: G.talking, speaker: G.speaker, finale: G.finale, flash: G.flash, folk: here.folk, st: station(), clock: G.clock, lamp: [L.position.clone(), L.color.clone(), L.intensity], vis: G.cars.map((c) => c.g.visible), fov: G.camera.fov };
    const f = this.focus = { x: def.focus?.[0] ?? G.focus.x, z: def.focus?.[1] ?? G.focus.z, y: 0, h: 0, vx: 0, vz: 0, car: null, name: '', state: 'idle', look: {}, aim: 0 }; f.y = groundH(f.x, f.z);
    G.cars.forEach((c) => (c.g.visible = false)); G.people = []; G.cars = []; G.duo = [f]; G.active = 0; G.talking = true; G.speaker = null; G.finale = null; G.flash = null; G.hideBeams?.(); if (!def.inside) { G.inside = null; L.intensity = 0; } here.folk = []; setStation(-1);
    if (def.weather) forceWeather('scene', def.weather); this.setHour(def.hour ?? G.hour); if (def.clock) G.clock = def.clock;
    document.body.classList.add('cut'); $('cut').hidden = false; this.sub(); this.card(); $('ccred').hidden = true; this.paintBlack();
    this.gen = def.play(this);
  }
  setHour(h) { this.hour = h; G.hour = h; G.lastHour = Math.floor(h); }
  // ---------- Skuespillere ----------
  cast(k, x, z, h = 0, o = {}) {
    const [name, look] = CAST[k] || [o.name || '', o.look], p = makePerson('actor', x, z, o.look || look); Object.assign(p, { name: o.name || name, state: 'idle', base: 'idle', fixed: true, h: this.ang(p, h), gy: 0, gp: 0, cue: o.act || '', cueT: 9, own: o.act || '', feel: o.feel || 'rolig', seed: o.seed ?? 20 + G.people.length * 7.3, key: undefined }); p.hT = p.h; if (o.y !== undefined) p.y = p.fy = o.y; if (o.pose) p.pose = o.pose; if (o.name) p.look = { ...p.look, name: o.name };
    // Noen ser mot en som ikke er satt inn ennå. De snur seg når den andre kommer.
    if (typeof h === 'string' && !this.a[h]) p.late = h.replace(/0$/, ''); this.a[k] = p; for (const q of G.people) if (q.late === k) { q.h = q.hT = this.ang(q, k); q.late = null; }
    if (this.def.inside) G.duo.push(p); p.tgt = o.look2 ?? null; return p;
  }
  ang(p, h) { if (typeof h === 'number') return h; if (typeof h === 'string' && !this.a[h] && h !== 'cam') return p.hT ?? 0; const q = this.at(h); return Math.atan2(q[0] - p.x, q[2] - p.z); }
  at(t) { return typeof t === 'string' ? (t === 'cam' ? G.camera.position.toArray() : this.head(t)) : t.length === 2 ? [t[0], 1.5, t[1]] : xyz(t); }
  head(k) { const p = typeof k === 'string' ? this.a[k] : k, s = p.look.size || 1; return [p.x + Math.sin(p.h) * 0.05, p.y + ((p.pose === 'sit' ? 0.47 : 0.89) + 0.77) * s, p.z + Math.cos(p.h) * 0.05]; }
  act(k, a, once) { const p = this.a[k]; p.cue = a; p.cueT = 0; if (!once) p.own = a; }
  feel(k, f) { this.a[k].feel = f; }
  look(k, t) { this.a[k].tgt = t; }
  face(k, h) { const p = this.a[k]; p.hT = this.ang(p, h); }
  put(k, x, z, h) { const p = this.a[k]; Object.assign(p, { x, z, y: p.fy ?? groundH(x, z), goal: null, vx: 0, vz: 0 }); if (h !== undefined) p.h = p.hT = this.ang(p, h); }
  walk(k, x, z, o = {}) { const p = this.a[k]; p.goal = { x, z, sp: o.sp || 1.4, face: o.face }; }
  walking(k) { return !!this.a[k].goal; }
  extra(x, z, h, look, o = {}) { return this.cast('x' + Object.keys(this.a).length, x, z, h, { look, ...o }); }
  car(type, x, z, h, o = {}) { const c = makeCar(type, x, z, h, { hp: 100, ...o }); c.film = true; this.cars.push(c); // i film brukes alltid den detaljerte modellen
    return c; }
  prop(build, x = 0, y = 0, z = 0, h = 0) { const g = new THREE.Group(); g.rotation.order = 'YXZ'; build(g); g.position.set(x, y, z); g.rotation.y = h; G.scene.add(g); this.props.push(g); return g; }
  // Fester en ting til en hånd ('R' eller 'L') eller til kroppen (null). off og rot er i hånda sine egne akser.
  hold2(g, k, hand, off = [0, 0, 0], rot = [0, 0, 0]) { g.held = k ? { k, hand, off, rot } : null; }
  handM(p, side, out = m1) {
    // Den realistiske figuren har egne armer. Da brukes håndflaten slik den sist ble tegnet, med de samme aksene som under.
    const av = p.av; if (av?.m && av.sett >= G.t - 0.2) { const n = side === 'R' ? 0 : 1, b = BEIN.arm[n] + 3, L = av.f.L[b]; out.fromArray(av.m.skeleton.boneMatrices, b * 16); v.set(L[0], L[1], L[2]).applyMatrix4(out); out.multiply(m2.makeRotationFromQuaternion(q1.copy(av.f.stell[n].hand).invert())).setPosition(v).multiply(m2.makeTranslation(0, -0.07, 0)); return out.premultiply(av.m.matrix); }
    const s = p.look.size || 1, w = p.look.wide || 1, i = side === 'R' ? 1 : 0, j = p.j || [], u = i ? 1 : -1; out.makeRotationY(p.h); out.scale(v.set(s, s, s)); out.setPosition(p.x, p.y, p.z); const mul = (x, y, z, rx, ry, rz) => { m2.makeRotationFromEuler(e1.set(rx, ry, rz)); m2.setPosition(x, y, z); out.multiply(m2); };
    mul(0, p.pose === 'sit' ? 0.47 : 0.89, 0, j[10] || 0, j[11] || 0, 0); mul(u * 0.208 * (0.4 + w * 0.6), 0.5, 0, j[4 + i] || 0, 0, u * (j[8 + i] || 0)); mul(0, -0.29, 0, j[6 + i] || 0, 0, 0); mul(0, -0.31, 0, 0, 0, 0); return out;
  }
  // To som holder hender: begge hendene når de står mot hverandre, ellers den som er nærmest. k er styrken fra 0 til 1.
  holdHands(a, b, k, y = 0.96) {
    const p = this.a[a], q = this.a[b]; if (k < 0.01) { p.grip = q.grip = null; return; } const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, mot = Math.cos(p.h - q.h) < -0.5, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    for (const [r, e] of [[p, 1], [q, -1]]) { const cx = Math.cos(r.h), cz = -Math.sin(r.h), near = (ux * cx + uz * cz) * e > 0 ? 1 : -1; r.grip = (mot ? [1, -1] : [near]).map((s) => ({ s, x: mx + (mot ? cx * s * 0.1 : 0) - ux * e * 0.05, y: p.y + (mot ? y : 0.84), z: mz + (mot ? cz * s * 0.1 : 0) - uz * e * 0.05, k })); }
  }
  hand(k, side = 'R') { return v.setFromMatrixPosition(this.handM(this.a[k], side)).toArray(); }
  move(dt) {
    for (const p of G.people) {
      if (p.kind !== 'actor') continue; p.cueT += dt; if (p.goal) { const g = p.goal, dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz), V = (g.v = Math.min(damp(g.v ?? Math.hypot(p.vx, p.vz), g.sp, 7, dt), 0.3 + d * 4)), st = Math.min(d, V * dt); if (d < 0.04) { p.goal = null; p.vx = p.vz = 0; if (g.face !== undefined) p.hT = this.ang(p, g.face); } else { p.x += (dx / d) * st; p.z += (dz / d) * st; p.vx = (dx / d) * V; p.vz = (dz / d) * V; p.hT = Math.atan2(dx, dz); p.phase += (V * dt * Math.PI) / stride(V); } }
      p.y = p.fy ?? groundH(p.x, p.z); p.grounded = true; if (!p.fly) p.h = dampAngle(p.h, p.hT, 6, dt); this.gaze(p, 5, dt);
    }
  }
  gaze(p, k, dt) { let y = 0, q = 0; if (p.tgt) { const t = this.at(p.tgt), h = this.head(p), a = wrap(Math.atan2(t[0] - h[0], t[2] - h[2]) - p.h); if (Math.abs(a) < 2.2) { y = clamp(a, -1.15, 1.15); q = clamp(Math.atan2(h[1] - t[1], Math.hypot(t[0] - h[0], t[2] - h[2])), -0.5, 0.5); } } p.gy = damp(p.gy, y, k, dt); p.gp = damp(p.gp, q, k, dt); }
  // ---------- Kamera ----------
  // Et utsnitt er { at(k, t) → [posisjon, blikkpunkt], fov, see }. k går rolig mot 1, så bildet aldri står helt stille.
  cam(shot) { this.shot = shot; this.ct = 0; for (const p of G.people) if (p.kind === 'actor') { if (!p.goal) p.h = p.hT; this.gaze(p, 1e3, 1); } }
  pan(from, to, look, look2 = look, o = {}) { this.cam({ at: (k) => [mix(from, to, k), mix(look, look2, k)], fov: 45, tau: 5, see: [], ...o }); }
  // Nærbilde. to: den som skuespilleren snakker med, yaw: hvor langt kameraet står fra blikklinjen.
  cu(k, to, o = {}) { const { yaw = 0.42, d = 1.5, push = 0.16, up = 0, fov = 27 } = o; const h = this.head(k), t = to === undefined ? null : this.at(to), a0 = t ? Math.atan2(t[0] - h[0], t[2] - h[2]) : this.a[k].hT; let A = null; this.cam({ kind: 'cu', see: [k], face: [k], tau: 6, fov, at: (q) => { const p = this.head(k), r = d - push * q; if (A === null) { const g = this.a[k].h + this.a[k].gy; A = g + clamp(wrap(a0 + yaw - g), -0.62, 0.62); } const a = A; // ansiktet skal alltid synes, også når noen ser bort
 return [[p[0] + Math.sin(a) * r, p[1] + up, p[2] + Math.cos(a) * r], [p[0], p[1] - 0.05, p[2]]]; }, ...o }); }
  // Over skulderen på a, mot b.
  ots(a, b, o = {}) { const { side = 1, back = 1.25, off = 0.78, up = 0.12, fov = 28 } = o; this.cam({ kind: 'ots', see: [b], face: [b], tau: 7, fov, at: (q) => { const p = this.head(a), h = this.head(b), dx = h[0] - p[0], dz = h[2] - p[2], d = Math.hypot(dx, dz) || 1, x = dx / d, z = dz / d, r = back - 0.08 * q; return [[p[0] - x * r - z * off * side, Math.max(p[1], h[1]) * 0.5 + p[1] * 0.5 + up, p[2] - z * r + x * off * side], [h[0] + (p[0] - h[0]) * 0.06, h[1] - 0.06, h[2] + (p[2] - h[2]) * 0.06]]; }, ...o }); }
  // Flere i bildet, sett fra siden. bias dreier mot den ene.
  two(ks, o = {}) { const { side = 1, d = 3, up = 0, bias = 0, fov = 34, low = 0.12, push = 0.25 } = o; const A = this.head(ks[0]), B = this.head(ks.at(-1)), a0 = Math.atan2(B[0] - A[0], B[2] - A[2]) + side * Math.PI / 2 + bias; this.cam({ kind: 'two', see: ks, face: [], tau: 7, fov, at: (q) => { const H = ks.map((k) => this.head(k)), c = [0, 1, 2].map((i) => H.reduce((s, h) => s + h[i], 0) / H.length), r = d - push * q; return [[c[0] + Math.sin(a0) * r, c[1] + up, c[2] + Math.cos(a0) * r], [c[0], c[1] - low, c[2]]]; }, ...o }); }
  // Flytur langs en myk kurve. P er kameraets punkter, L det kameraet ser på.
  fly(P, L, sec, o = {}) { const c = (A) => new THREE.CatmullRomCurve3(A.map((q) => new THREE.Vector3(...q)), false, 'centripetal'), a = c(P), b = c(L), p = new THREE.Vector3(), q = new THREE.Vector3(); this.cam({ see: [], fov: 58, up: 0, shake: 0.05, ease: o.rett ? (t) => Math.min(1, t / sec) : (t) => { const k = Math.min(1, t / sec); return k * k * (3 - 2 * k) * 0.6 + (1 - (1 - k) ** 1.6) * 0.4; }, at: (k) => [a.getPoint(k, p).toArray(), b.getPoint(k, q).toArray()], ...o }); }
  // Skyer og nordlys i scenen, uavhengig av været
  himmel() { if (this.sky) { U.cover.value = this.sky[0]; U.heaven.value = this.sky[1]; } }
  // Følger en skuespiller med fast avstand.
  track(k, off, o = {}) { const up = o.look ?? 0; this.cam({ kind: 'track', see: [k], tau: 6, fov: 36, at: (q) => { const p = this.head(k); return [[p[0] + off[0] * (1 - 0.1 * q), Math.max(p[1] + off[1], groundH(p[0] + off[0], p[2] + off[2]) + 0.3), p[2] + off[2] * (1 - 0.1 * q)], [p[0], p[1] + up, p[2]]]; }, ...o }); }
  view(dt) {
    const c = G.camera, s = this.shot; if (!s) return; this.ct += dt; const t = this.ct, k = s.ease ? s.ease(t) : 1 - Math.exp(-t / (s.tau || 5)), [p, l] = s.at(k, t), n = s.shake ?? 0.012, tall = portrait(), wide = innerWidth / innerHeight;
    c.position.set(p[0] + Math.sin(t * 0.71) * n + Math.sin(t * 1.9) * n * 0.3, Math.max(p[1] + Math.sin(t * 0.93 + 1) * n, G.inside ? 0.3 : groundH(p[0], p[2]) + 0.25), p[2] + Math.cos(t * 0.63) * n); c.lookAt(l[0], l[1], l[2]); if (s.roll) c.rotateZ(s.roll(k)); c.updateMatrixWorld(); this.fokus(s, p, dt);
    let T = Math.tan((s.fov || 40) * Math.PI / 360); const up = s.up ?? (s.see?.length ? (tall ? 0.24 : 0.16) : 0.04);
    if (s.see?.length) { const V = m1.copy(c.matrixWorld).invert(); for (const q of s.see) { if (!this.a[q]) continue; v.fromArray(this.head(q)).applyMatrix4(V); const z = Math.max(0.2, -v.z), r = 0.2, top = this.a[q].look.mitra ? 0.43 : r; T = Math.max(T, (Math.abs(v.x) + r) / z / (wide * 0.9), (v.y + top) / z / (0.76 - up), (r - v.y) / z / (0.34 + up)); } } else if (wide < 1.7) T *= Math.sqrt(1.7 / wide);
    T = Math.min(T, 1.2); c.fov = Math.atan(T) * 360 / Math.PI; c.setViewOffset(innerWidth, innerHeight, 0, (up * innerHeight) / 2, innerWidth, innerHeight);
    // Inne flyttes taklampa mot kameraet, så ansiktene ikke står med ryggen til lyset.
    if (G.inside) { const L = here.lamp, [q0, , i0] = this.old.lamp; if (s.see?.length) { const h = this.head(s.see.at(-1)), dx = p[0] - h[0], dz = p[2] - h[2], d = Math.hypot(dx, dz) || 1, r = Math.max(3.2, d); L.position.set(h[0] + (dx / d) * r + (dz / d) * 1.8, h[1] + 1.7, h[2] + (dz / d) * r - (dx / d) * 1.8); L.intensity = i0 * 0.5; } else { L.position.copy(q0); L.intensity = i0; } }
    if (!G.inside) { const L = here.lamp, near = s.see?.length && s.key !== 0; L.color.set(s.warm ?? 0xffd6ae); L.intensity = 0; this.rim = s.rimlys ? s.rimlys(t) : null; if (near) { const h = this.head(s.see.at(-1)), flom = 1 - 0.65 * clamp((12 - Math.hypot(h[0] + 36, h[2] + 14)) / 5, 0, 1), // flomlyset foran kirken gir det meste selv
 dx = p[0] - h[0], dz = p[2] - h[2], d = Math.hypot(dx, dz) || 1, r = clamp(d, 2.1, 2.6); L.position.set(h[0] + (dx / d) * r + (dz / d) * 1.7, h[1] + 0.9, h[2] + (dz / d) * r - (dx / d) * 1.7); L.intensity = (s.key ?? 1) * this.keyI * (0.35 + G.night * 3.6) * flom;
      if (G.night > 0.3) this.rim = { x: h[0] - (dx / d) * 1.5 - (dz / d) * 1.3, y: h[1] + 0.9, z: h[2] - (dz / d) * 1.5 + (dx / d) * 1.3, c: s.rimc ?? 0x9fc4ff, i: (s.rim ?? 1) * 9 * G.night * flom }; } // kantlys bakfra, så skuespilleren løsner fra bakgrunnen
    }
  }
  // Skarpheten følger den det handler om. s.fokus er en skuespiller, et punkt eller meter. Bytter den underveis i et klipp, glir skarpheten over.
  fokus(s, p, dt) {
    const L = (this.lens ||= { f: 0, on: 0, N: 2 }), w = s.fokus ?? s.see?.at(-1); let f = 0; if (typeof w === 'number') f = w; else if (w && (typeof w !== 'string' || this.a[w])) { const h = this.at(w); f = Math.hypot(h[0] - p[0], h[1] - p[1], h[2] - p[2]); }
    L.on = f && s.fokus !== 0 ? 1 : 0; L.N = s.blender || (G.inside ? 2.8 : 2); if (f) L.f = this.fs === s && L.f ? damp(L.f, f, 4, dt) : f; this.fs = s;
  }
  // ---------- Tid og replikker ----------
  *hold(s) { let t = 0; yield; while (t < s && !(t > 0.35 && tap('next'))) { t += G.dt; yield; } }
  *until(fn, max = 8) { let t = 0; yield; while (!fn() && t < max && !(t > 0.35 && tap('next'))) { t += G.dt; yield; } }
  *say(k, text, o = {}) {
    const p = this.a[k], name = o.name || p?.name || CAST[k]?.[0] || ''; this.line = { k, text }; this.sub(name, text); if (p) { if (o.feel) p.feel = o.feel; if (o.act !== undefined) { p.cue = o.act; p.cueT = 0; } else if (!p.own && !p.goal) { p.cue = 'prat'; p.cueT = 0; } }
    // Replikken går videre av seg selv: når stemmen er ferdig, eller når man har rukket å lese den. E eller «Neste» spoler.
    const V = (this.voice = speak(k, text)), read = clamp(1.4 + text.length * 0.062, 2, 8.5), dur = V ? V.dur : clamp(text.length * 0.05, 0.7, 4.5); let t = 0, gap = 0, blip = 0; yield;
    while (!(t > 0.3 && tap('next')) && (V && !V.failed ? gap < 0.4 && t < dur + 3 : t < read)) { t += G.dt; if (V?.ended) gap += G.dt; const on = V && !V.failed ? !V.ended : t < dur; G.speaker = on && (p || k === 'jl') ? name : null; if (k === 'jl') for (const q of ['j', 'l']) this.a[q].talk = on ? G.t + 0.1 : 0; blip -= G.dt; if (!V && blip < 0 && t < dur * 0.7) { sfx('talk'); blip = 0.09; } yield; }
    V?.stop(); G.speaker = null; if (p && p.cue !== p.own) { p.cue = p.own; p.cueT = 9; } this.line = null; this.sub();
  }
  sub(who = '', text = '') { $('csub').hidden = !text; $('cwho').textContent = who; $('ctext').textContent = text; $('cnext').textContent = G.touch ? 'Neste' : 'Neste [E]'; }
  // Kort: '' er datokortet nede til venstre, 'logo' er tittelen midt i bildet
  card(title = '', sub = '', cls = '') { const e = $('ccard'); e.className = title ? 'on ' + cls : ''; if (title) { e.firstElementChild.textContent = title; e.lastElementChild.textContent = sub; } }
  // Åpner en scene: kortet står mens den første replikken begynner.
  *intro(title, sub) { this.card(title, sub); this.cardT = 2.8; yield* this.hold(0.45); }
  fade(to, sec = 0.7) { this.blackTo = to; this.blackV = 1 / Math.max(0.05, sec); }
  *dip(sec = 0.6) { this.fade(1, sec); let t = 0; while (t < sec) { t += G.dt; yield; } this.fade(0, sec); }
  paintBlack() { $('cblack').style.opacity = this.black; }
  // ---------- Hopp over: ett trykk på X eller knappen ----------
  press() { if (this.t > 0.5) this.skip(); }
  skip() { this.skipped = true; this.finish(); }

  // Bildet er svart til skuespillere, biler og dyr i scenen er hentet, så ingen bytter utseende foran kameraet.
  venter() {
    if (/[?&]manual/.test(location.search) || this.gittOpp) return false; const nå = performance.now(); let klar = !dyr.venter;
    for (const p of Object.values(this.a)) if (!p.klar) { p.klar = figurKlar(p.look, p.seed); klar &&= p.klar; } for (const c of this.cars) if (!c.klar) { c.klar = bilKlar(c.type); klar &&= c.klar; }
    // Delene er hentet. Figurene settes sammen én for hvert bilde, så det holdes svart til alle har fått sin.
    if (klar && this.ventet) { const N = Object.values(this.a); if (this.etter === undefined) { this.etter = N.length + 3; for (const p of N) { p.gml = false; if (p.av) p.av.vt = undefined; } } if (this.etter-- > 0) return true; this.etter = undefined; }
    if (klar) { if (this.ventet) { this.ventet = 0; this.black = this.t < 0.5 ? 1 : 0.6; this.blackV = Math.min(this.blackV, 2); this.paintBlack(); } return false; }
    this.ventet ||= nå; this.vb = (this.vb || 0) + 1; if (nå - this.ventet > 9000 && this.vb > 40) { this.gittOpp = true; this.paintBlack(); return false; } if (this.t < 0.5) $('cblack').style.opacity = 1; return true;
  }
  step(dt) {
    if (dt && this.venter()) return;
    this.t += dt; G.hour = this.hour; if (this.cardT > 0 && (this.cardT -= dt) <= 0) this.card();
    if (this.black !== this.blackTo) { const d = this.blackTo - this.black; this.black += Math.sign(d) * Math.min(Math.abs(d), this.blackV * dt); this.paintBlack(); }
    try { const r = this.gen.next(); if (this.over) return; this.move(dt); this.each?.(dt); if (r.done) { this.finish(); return; } } catch (e) { G.cutError = e; console.error('Scenen stoppet:', this.id, e); this.finish(); return; }
    for (const g of this.props) if (g.held) { const h = g.held, p = this.a[h.k]; if (h.hand) this.handM(p, h.hand); else { m1.makeRotationY(p.h); m1.setPosition(p.x, p.y, p.z); } m2.makeRotationFromEuler(e1.set(...h.rot)); m2.setPosition(...h.off); m1.multiply(m2).decompose(g.position, g.quaternion, v); }
  }
  finish() {
    if (this.over) return; this.over = true; this.voice?.stop(); const o = this.old, L = here.lamp; for (const c of G.cars) G.scene.remove(c.g); for (const g of this.props) G.scene.remove(g); for (const p of G.people) p.gone = true;
    Object.assign(G, { people: o.people, cars: o.cars, duo: o.duo, active: o.active, hour: o.hour, lastHour: o.last, inside: o.inside, talking: o.talking, speaker: o.speaker, finale: o.finale, flash: o.flash, clock: o.clock }); G.cars.forEach((c, i) => (c.g.visible = o.vis[i])); here.folk = o.folk; L.position.copy(o.lamp[0]); L.color.copy(o.lamp[1]); L.intensity = o.lamp[2];
    forceWeather('scene', null); const c = G.camera; c.clearViewOffset(); c.fov = o.fov; c.updateProjectionMatrix(); document.body.classList.remove('cut'); $('cut').hidden = true; $('ccred').hidden = true; this.card(); this.sub(); G.cut = null; setStation(o.st); const f = $('fade'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); this.done?.(this);
  }
}

export function startCut(def, done) { G.cut?.finish(); preload(def.id); G.cut = new Scene(def, done); G.cut.step(0); G.cut?.view(0); return G.cut; }
// Brukes i oppdragene: yield* cut(scene). Oppdraget står stille til scenen er over.
export function* cut(def) { startCut(def); while (G.cut) yield; }
export function updateCut(dt) { G.cut.step(dt); }
export function initCut() {
  const e = $('cskip'); e.addEventListener('pointerdown', (q) => { q.preventDefault(); q.stopPropagation(); G.cut?.press(); });
  addEventListener('keydown', (q) => { if (q.code === 'KeyX' && !q.repeat && G.cut && G.mode === 'play') G.cut.press(); });
}
