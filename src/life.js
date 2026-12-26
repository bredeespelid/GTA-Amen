// Livet i byen: trikken, fergen og båtene, måkene, flaggene, karusellen, og folk som går inn og ut av dørene.
import * as THREE from 'three';
import { G, clamp, rand, pick, damp, TAU } from './util.js';
import { Geo, fx } from './gfx.js';
import { U, SKY_U, SKY_FN, FOG_FN, skyUniforms, quality } from './shade.js';
import { doors, blocked } from './world.js';
import { makePerson, removePerson, adopt } from './people.js';
import { sfx } from './audio.js';
import { tramAt, STOPS, TRAM_LEN, FLAGS, CAROUSEL } from './winter.js';
import { water } from './water.js';
import * as T2 from './utstyr.js';
import { kaster } from './natur.js';
import { dyreform } from './dyr.js';

let glowMat, bodyMat, glassMat, Q = null; const mesh = (g, m, s = true) => { const q = new THREE.Mesh(g.build ? g.build() : g, m); q.castShadow = s; q.receiveShadow = s; return q; };

// ---------- Trikken ----------
// To vogner på skinner. Den følger løypa si, stopper på holdeplassene, og venter på folk og biler som står i veien.
// Vognene ligger i G.cars, så trafikken bremser for dem og ingen kan gå gjennom dem. rail: true betyr at cars.js lar dem styre seg selv.
const LEN = 8.4, GAP = 8.9, T = { id: 'trikk', name: 'Trikken', L: LEN, W: 2.36, belt: 1.2, H: 3.3, r: 0.01, wb: 2.6, mass: 1e6, vmax: 9, acc: 1, grip: 9, lampY: 0.95 }, trams = [];
function section(front) { const b = new T2.Form(), n = new T2.Form(), r = new T2.Form(); T2.vogn(b, n, r, front, LEN); const g = new THREE.Group(), rute = mesh(r, glassMat, false); rute.renderOrder = 3; g.add(mesh(b, bodyMat), mesh(n, glowMat, false), rute); g.rotation.order = 'YXZ'; g.userData.mirror = 1; G.scene.add(g); return g; }
function addTram(s0) {
  const t = { s: s0, v: 0, wait: 0, stuck: 0, off: false, last: -1, cars: [] }; for (const front of [true, false]) t.cars.push({ T, type: 'trikk', g: section(front), color: 0x9c1f2e, x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, spin: 0, hp: 100, driver: 'trikk', rail: true, front, rear: !front, locked: true, grounded: true, pitch: 0, roll: 0, thr: 0, brk: 0, air: 0, f: 0 });
  trams.push(t); place(t); G.cars.push(...t.cars); return t;
}
function place(t) { t.cars.forEach((c, i) => { const m = t.s - i * GAP, a = tramAt(m + 2.6), b = tramAt(m - 2.6); c.x = (a[0] + b[0]) / 2; c.z = (a[1] + b[1]) / 2; c.h = Math.atan2(a[0] - b[0], a[1] - b[1]); c.y = 0; c.vx = Math.sin(c.h) * t.v; c.vz = Math.cos(c.h) * t.v; c.f = t.v; c.pitch = c.roll = c.vy = c.yaw = 0; c.hp = 100; c.grounded = true; }); }
let cutLast = false;
function moveTram(t, dt) {
  if (cutLast) return; // filmscenene har sin egen, tomme by
  const off = G.raceOn || !t.on; if (off !== t.off) { const far = t.cars.every((c) => Math.hypot(c.x - G.camera.position.x, c.z - G.camera.position.z) > 90); if (off || far || G.warm > 0) { t.off = off; for (const c of t.cars) { if (off) G.scene.remove(c.g); else G.scene.add(c.g); const i = G.cars.indexOf(c); if (off && i >= 0) G.cars.splice(i, 1); else if (!off && i < 0) G.cars.push(c); } } }
  if (t.off) return; for (const c of t.cars) if (c.gone || !G.cars.includes(c)) { c.gone = false; if (!c.g.parent) G.scene.add(c.g); if (!G.cars.includes(c)) G.cars.push(c); }
  // Er noen i veien? Sjekk skinnene et stykke foran fronten.
  let free = 99, who = null; const nose = t.s + LEN / 2 + 0.2, near = (o, r) => { const f = t.cars[0]; if (Math.abs(o.x - f.x) > 26 || Math.abs(o.z - f.z) > 26) return; for (let d = 0.4; d < Math.min(free, 19); d += 1.3) { const p = tramAt(nose + d); if (Math.hypot(o.x - p[0], o.z - p[1]) < r) { free = d; who = o; return; } } };
  for (const o of G.cars) if (!o.rail) near(o, 2.5); else if (!t.cars.includes(o)) near(o, 4.2); for (const p of G.people) if (!p.car && !p.hidden) near(p, 1.75);
  let want = 8.5; if (t.wait > 0) { t.wait -= dt; want = 0; } else for (const [i, q] of STOPS.entries()) { const d = (((q.s + LEN * 0.5 - t.s) % TRAM_LEN) + TRAM_LEN) % TRAM_LEN; if (i !== t.last && d < 17) { want = Math.min(want, Math.max(0.7, Math.sqrt(d * 3.4))); if (d < 0.6) { t.last = i; t.wait = 6.5; const f = t.cars[0]; if (Math.hypot(f.x - G.focus.x, f.z - G.focus.z) < 60) sfx('ding', f, 0.6); } } }
  const lead = free - 2.2; if (lead < 16) want = Math.min(want, lead < 0.4 ? 0 : Math.sqrt(lead * 6)); if (want < 0.3 && t.wait <= 0) { t.stuck += dt; const pc = who && who.T && who.driver !== 'player'; if (pc && t.stuck > 7) want = 0.8; if (t.stuck > 1.5 && (t.bell = (t.bell || 0) - dt) < 0) { t.bell = 5; if (Math.hypot(t.cars[0].x - G.focus.x, t.cars[0].z - G.focus.z) < 45) sfx('ding', t.cars[0], 0.8); } } else if (t.v > 2) t.stuck = 0;
  t.v = want < t.v ? Math.max(want, t.v - 6.5 * dt) : Math.min(want, t.v + 1.3 * dt); t.s = (t.s + t.v * dt) % TRAM_LEN; place(t); t.cars[0].brk = t.cars[1].brk = want < t.v ? 1 : 0;
}

// ---------- Båter ----------
// Hver båt har to utgaver: langt unna holder det med halvparten så fin inndeling (grov).
const boats = [], fleet = new THREE.Group(); fleet.userData.mirror = 1; let wakeMat;
function initBoats() {
  const mk = (build, o) => { const b = new T2.Form(), n = new T2.Form(); build(b, n); if (!n.p.length) n.kule(0, 10.45, 0.6, 0.07, 0xfff0d0, 6); const fj = new T2.Form(); fj.grov = 0.5; build(fj, new T2.Form()); const g = new THREE.Group(); g.add(mesh(b, bodyMat), mesh(n, glowMat, false), mesh(fj, bodyMat)); g.children[2].visible = false; g.rotation.order = 'YXZ'; fleet.add(g); if (o.v) { const w = new THREE.Mesh(new THREE.PlaneGeometry(o.w * 3.4, o.l * 2.6).rotateX(-Math.PI / 2).translate(0, 0, -o.l * 1.25), wakeMat); w.renderOrder = 6; fleet.add(w); o.wake = w; } boats.push({ g, a: rand(0, TAU), ...o }); };
  wakeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: skyUniforms, vertexShader: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec2 vQ; varying vec3 vW; uniform float uSunI; uniform vec3 uAmb; ${SKY_U} void main(){ float k=1.-vQ.y, x=abs(vQ.x-.5)*2., n=texture2D(uNoise,vW.xz*.09+uT*.01).g; float v=smoothstep(.2,.0,abs(x-.12-k*.8))*(1.-k); float c=smoothstep(.34,.0,x)*pow(max(1.-k,0.),1.4); float a=clamp((v+c)*smoothstep(.22,.75,n+.22*(1.-k)),0.,1.)*smoothstep(0.,.04,k)*smoothstep(1.,.93,x); gl_FragColor=vec4((uAmb+uSunCol*uSunI*.8)*vec3(.95,1.,1.02),a*.75); }` });
  mk(T2.ferge, { l: 46, w: 12, v: 5.5, cx: -20, cz: 505, rx: 330, rz: 62, a: 2.75, lights: [[0, 12, 20, 0xffd8a0, 6], [6, 5, 0, 0x50ff80, 3], [-6, 5, 0, 0xff4040, 3], [0, 15, 4, 0xffffff, 5]], name: 'ferge' });
  const sjark = (c) => (b, n) => T2.sjark(b, n, c);
  mk(sjark(0x2f6fa8), { l: 9.5, w: 3.2, v: 3.2, cx: -330, cz: 420, rx: 60, rz: 46, lights: [[0, 5.6, -2.4, 0xffe0b0, 3.2]] }); mk(sjark(0xb23a30), { l: 9.5, w: 3.2, v: 3.6, cx: 130, cz: 420, rx: 95, rz: 34, a: 4, lights: [[0, 5.6, -2.4, 0xffe0b0, 3.2]] }); mk(sjark(0x3f7d58), { l: 9.5, w: 3.2, v: 0, x: -158.5, z: 326, h: 0.06, lights: [[0, 5.6, -2.4, 0xffe0b0, 3.2]] });
  mk((b) => T2.seilbat(b), { l: 8, w: 2.6, v: 2.4, cx: 420, cz: 80, rx: 50, rz: 170, a: 3, lights: [[0, 10.4, 0.6, 0xffffff, 2.6]] });
}
function moveBoats(dt, light) {
  for (const b of boats) {
    b.g.visible = b.on && !G.inside; if (b.wake) b.wake.visible = b.g.visible; if (!b.g.visible) continue; if (b.v) { b.a += (b.v * dt) / Math.hypot(b.rx * Math.sin(b.a), b.rz * Math.cos(b.a)); b.x = b.cx + Math.cos(b.a) * b.rx; b.z = b.cz + Math.sin(b.a) * b.rz; b.h = Math.atan2(-Math.sin(b.a) * b.rx, Math.cos(b.a) * b.rz); }
    const s = Math.sin(b.h), k = Math.cos(b.h), l = b.l * 0.35, y0 = water.height(b.x, b.z), y1 = water.height(b.x + s * l, b.z + k * l), y2 = water.height(b.x - s * l, b.z - k * l), yr = water.height(b.x + k * b.w * 0.5, b.z - s * b.w * 0.5), yl = water.height(b.x - k * b.w * 0.5, b.z + s * b.w * 0.5); b.g.position.set(b.x, damp(b.g.position.y, (y0 + y1 + y2) / 3, 3, dt), b.z); b.g.rotation.set(clamp(Math.atan2(y2 - y1, l * 2), -0.2, 0.2), b.h, clamp(Math.atan2(yr - yl, b.w) * 0.6, -0.12, 0.12));
    if (b.wake) { b.wake.position.set(b.x, -0.9 + U.level.value + 0.1, b.z); b.wake.rotation.y = b.h; } const far = Math.hypot(b.x - G.camera.position.x, b.z - G.camera.position.z); b.g.children[0].visible = !(b.g.children[2].visible = far > 60 + b.l * 2); if (far < 600) for (const [x, y, z, c, q] of b.lights) light(b.x + k * x + s * z, b.g.position.y + y, b.z - s * x + k * z, q, c, 0.9);
  }
}

// ---------- Måker og flagg (beveger seg helt i shaderen) ----------
let gulls, gullNy = null, flags, ride, rideT = 0;
function initGulls() {
  const g = new Geo(); g.quad([-0.07, 0, 0.32], [0.07, 0, 0.32], [0.09, 0, -0.3], [-0.09, 0, -0.3], 0xffffff); g.quad([0.07, -0.02, 0.32], [-0.07, -0.02, 0.32], [-0.09, -0.02, -0.3], [0.09, -0.02, -0.3], 0xe8ecf0); g.tri([-0.03, 0, 0.32], [0.03, 0, 0.32], [0, -0.01, 0.42], 0xf0a030); for (const s of [-1, 1]) { g.quad([s * 0.06, 0, 0.14], [s * 0.5, 0.02, 0.16], [s * 0.5, 0.02, -0.1], [s * 0.06, 0, -0.14], 0xd6dde6); g.quad([s * 0.5, 0.02, 0.16], [s * 0.98, 0.0, -0.02], [s * 0.94, 0, -0.1], [s * 0.5, 0.02, -0.1], 0x8f9aa8); }
  const spots = [[-150, 11, 345, 26], [-180, 13, 300, 34], [-70, 16, 300, 30], [-36, 41, -22, 20], [140, 10, 315, 40], [0, 26, -505, 34]], n = 36, o = new Float32Array(n * 4), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = spots[i % 6]; o.set([s[0] + ((i * 37) % 17) - 8, s[1] + ((i * 23) % 9), s[2] + ((i * 53) % 21) - 10, s[3] * (0.45 + ((i * 29) % 10) / 14)], i * 4); q.set([(i * 2.4) % TAU, (0.2 + ((i * 13) % 7) * 0.02) * (i % 2 ? 1 : -1), 0.85 + ((i * 7) % 5) * 0.09], i * 3); }
  const geo = new THREE.InstancedBufferGeometry(), src = g.build(); geo.index = src.index; geo.setAttribute('position', src.attributes.position); geo.setAttribute('color', src.attributes.color); geo.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); geo.setAttribute('q', new THREE.InstancedBufferAttribute(q, 3)); geo.instanceCount = n;
  // Den ordentlige måka (NY) hentes først. Den enkle over brukes bare om det ikke går, så ingen ser dem bytte.
  gulls = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...skyUniforms, uMap: { value: null } }, vertexShader: '\n#ifdef NY\n varying vec2 vU;\n#endif\n attribute vec3 color; attribute vec4 o; attribute vec3 q; uniform float uT; varying vec3 vC, vW; void main(){ float a=q.x+uT*q.y; vec3 p=position; float gl=smoothstep(-.2,.5,sin(uT*.45+q.x*5.)); float f=sin(uT*9.+q.x*7.)*(1.-gl*.85)+.18*gl; float w=abs(p.x); p.y+=w*f*.62-w*w*.22; p*=q.z*1.25; float bk=.35*sign(q.y); p=vec3(p.x*cos(bk)-p.y*sin(bk),p.x*sin(bk)+p.y*cos(bk),p.z); float d=sign(q.y); vec2 t=vec2(-sin(a),cos(a))*d; vec3 c=o.xyz+vec3(cos(a)*o.w,sin(uT*.3+q.x*3.)*2.2,sin(a)*o.w); vW=c+vec3(t.y*p.x+t.x*p.z,p.y,-t.x*p.x+t.y*p.z); vC=color;\n#ifdef NY\n vU=uv; vC=vec3(.86+.2*normal.y);\n#endif\n gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `varying vec3 vC, vW;\n#ifdef NY\n varying vec2 vU; uniform sampler2D uMap;\n#endif\n uniform float uSunI; uniform vec3 uAmb; ${SKY_U} ${SKY_FN} ${FOG_FN} void main(){ vec3 c=vC;\n#ifdef NY\n c*=texture2D(uMap,vU).rgb;\n#endif\n gl_FragColor=vec4(air(c*(uAmb*1.1+uSunCol*uSunI*.7),vW),1.); }` })); gulls.frustumCulled = false; gulls.userData.mirror = 2; G.scene.add(gulls);
}
function initFlags() {
  const n = FLAGS.length, p = new THREE.PlaneGeometry(1, 1, 14, 5).translate(0.5, -0.5, 0), geo = new THREE.InstancedBufferGeometry(), o = new Float32Array(n * 3); FLAGS.forEach(([x, z, h], i) => o.set([x, (z < -400 ? 7 : z > 290 ? 0.2 : 0.15) + h - 0.1, z], i * 3)); geo.index = p.index; geo.setAttribute('position', p.attributes.position); geo.setAttribute('uv', p.attributes.uv); geo.setAttribute('o', new THREE.InstancedBufferAttribute(o, 3)); geo.instanceCount = n;
  flags = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: skyUniforms, vertexShader: 'attribute vec3 o; uniform float uT, uWind; varying vec2 vQ; varying float vL; varying vec3 vW; void main(){ float x=position.x, t=uT*(3.2+uWind)+o.x; float w=sin(x*7.-t)*.22*x+sin(x*13.-t*1.7)*.07*x; vL=cos(x*7.-t)*x; vec2 d=normalize(vec2(1.,.45)); vec3 q=vec3(d.x*x*2.5,position.y*1.8-x*x*.35/uWind,d.y*x*2.5)+vec3(-d.y,0.,d.x)*w*1.6; vQ=uv; vW=o+q; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `varying vec2 vQ; varying float vL; varying vec3 vW; uniform float uSunI, uLamp; uniform vec3 uAmb; ${SKY_U} ${SKY_FN} ${FOG_FN} void main(){ vec2 p=vQ*vec2(22.,16.); vec3 c=vec3(.70,.02,.05); if(abs(p.x-8.)<2.||abs(p.y-8.)<2.) c=vec3(.9); if(abs(p.x-8.)<1.||abs(p.y-8.)<1.) c=vec3(.0,.035,.17); c*=(uAmb*1.2+uSunCol*uSunI*.8+vec3(.25,.18,.1)*uLamp)*(1.+.32*vL); gl_FragColor=vec4(air(c,vW),1.); }` })); flags.frustumCulled = false; flags.userData.mirror = 2; G.scene.add(flags);
}
function initRide() {
  const b = new T2.Form(), n = new T2.Form(), N = 24; T2.karusell(b); for (let i = 0; i < N; i++) { const a = (i / N) * TAU; T2.paere(n, Math.sin(a) * 2.83, 3.04, Math.cos(a) * 2.83, 0.055, i % 2 ? 0xffc860 : 0xff8060); } for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; T2.paere(n, Math.sin(a) * 0.4, 2.62, Math.cos(a) * 0.4, 0.04, 0xffd890); }
  n.kule(0, 4.62, 0, 0.13, 0xffd060, 10); const sk = new T2.Form(); sk.grov = 0.4; T2.karusell(sk); ride = new THREE.Group(); ride.add(mesh(b, bodyMat), mesh(n, glowMat, false), kaster(sk.build(), bodyMat)); ride.children[0].castShadow = false; ride.position.set(CAROUSEL.x, 0.32, CAROUSEL.z); ride.userData.mirror = 2; G.scene.add(ride);
}

// ---------- Folk inn og ut av dørene ----------
let doorT = 3; const visitors = [];
function useDoors(dt) {
  if (G.cut) return; // ellers går det folk ut av kirkedøra midt i filmscenene
  for (let i = visitors.length - 1; i >= 0; i--) { const p = visitors[i]; if (p.gone || !G.people.includes(p) || p.kind !== 'gjest') { visitors.splice(i, 1); continue; } p.life -= dt; if (p.inn ? Math.hypot(p.x - p.goal.x, p.z - p.goal.z) < 0.9 || p.life < 0 : Math.hypot(p.x - p.goal.x, p.z - p.goal.z) < 1.4 || p.life < 0) { visitors.splice(i, 1); if (p.inn && p.life > 0) removePerson(p); else { p.kind = 'ped'; p.goal = null; adopt(p); } } }
  if (G.inside || G.mission != null || (doorT -= dt) > 0) return; doorT = rand(2.5, 5); if (visitors.length > 5) return; const f = G.focus, near = doors.filter((d) => { if (d.egen) return false; const m = Math.hypot(d.x - f.x, d.z - f.z); return m > 7 && m < 48 && d.key !== 'home'; }); if (!near.length) return; const d = pick(near), out = d.back ? -1 : 1, walk = { x: d.x + rand(-1, 1), z: d.z + out * 7 }; let ok = true; for (let k = 0.5; k < 7; k += 0.8) if (blocked(d.x, d.z + out * k)) ok = false; if (!ok) return;
  if (Math.random() < 0.5) { const p = makePerson('gjest', d.x, d.z + out * 0.3); Object.assign(p, { goal: walk, goalSpeed: 1.5, goalR: 1, life: 12, h: out > 0 ? 0 : Math.PI, base: 'walk' }); visitors.push(p); } else { const p = G.people.filter((q) => q.kind === 'ped' && q.state === 'walk' && !(q.dance > 0) && !q.blessed && Math.hypot(q.x - d.x, q.z - d.z) < 13 && (q.z - d.z) * out > 0.5)[0]; if (p) { Object.assign(p, { kind: 'gjest', goal: { x: d.x, z: d.z }, goalSpeed: 1.6, goalR: 0.4, life: 12, inn: true, base: 'walk' }); visitors.push(p); } }
}

export function initLife() {
  bodyMat = T2.tingmat(0, {}, 0.85); glassMat = fx(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x24343c, transparent: true, opacity: 0.42, depthWrite: false }), { det: 1, glans: 2 }); glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  G.scene.add(fleet); initBoats(); initGulls(); initFlags(); initRide(); addTram(STOPS[3].s - 40); addTram(STOPS[1].s - 60);
}
function nyeMaaker() {
  const a = dyreform('maake'); if (a === null) return; if (!a) { gullNy = false; return; }
  const gml = gulls.geometry, S = 1.6; gullNy = [1, 2].map((i) => { const g = a.geo(i, THREE.InstancedBufferGeometry); g.setAttribute('position', a.geo(i).attributes.position.clone().applyMatrix4(new THREE.Matrix4().makeScale(S, S, S).setPosition(0, -0.21 * S, 0))); for (const k of ['skinIndex', 'skinWeight', 'aP']) g.deleteAttribute(k); for (const k of 'oq') g.setAttribute(k, gml.attributes[k]); return g; });
  gulls.material.defines = { NY: 1 }; gulls.material.uniforms.uMap.value = a.map; gulls.material.needsUpdate = true; gml.dispose(); lifeQuality(quality());
}
export function lifeQuality(q) { if (gullNy) gulls.geometry = gullNy[q.lv > 1 ? 0 : 1]; gulls.geometry.instanceCount = q.gulls; boats.forEach((b, i) => (b.on = i < q.boats)); trams.forEach((t, i) => (t.on = i < q.trams)); }
export function updateLife(dt, light) {
  const out = !G.inside, n = U.lamp.value, c = G.camera.position; glowMat.color.setRGB(0.24 + n * 1.35, 0.27 + n * 1.2, 0.3 + n * 1.0); flags.visible = out; if (gullNy === null) nyeMaaker(); gulls.visible = out && gullNy !== null;
  if (G.cut) cutLast = true; if (out) for (const t of trams) moveTram(t, dt); cutLast = !!G.cut; moveBoats(dt, light); ride.visible = out && Math.abs(c.x - CAROUSEL.x) < 160 && Math.abs(c.z - CAROUSEL.z) < 160; rideT += dt; ride.rotation.y = rideT * 0.7; useDoors(dt);
}
