// Dyrene: én glatt kropp med skjelett for hver art, laget av tools/dyr.py og lagret i dyr/ (se dyr/KILDER.md).
// nyttDyr() gir en gruppe som er tom til arten er hentet. Bare om hentingen feiler, tegnes det enkle dyret i stedet, så man ser aldri to utgaver.
import * as THREE from 'three';
import { G, clamp, damp, wrap, rand } from './util.js'; import { følg } from './minne.js';
import { quality } from './shade.js';
import { fx, Geo, canvasTex } from './gfx.js';

const REF = new URL('../dyr/', import.meta.url).href, PAKKE = { sau: 'gard', gris: 'gard', esel: 'gard', katt: 'gard', maake: 'gard', love: 'vill', sjiraff: 'vill', elefant: 'vill', elg: 'vill', pingvin: 'vill' }, NB = 33, manuell = /[?&]manual/.test(location.search);
const FAR = [-1, 0, 1, 2, 3, 4, 5, 5, 5, 0, 9, 10, 2, 12, 13, 14, 2, 16, 17, 18, 0, 20, 21, 22, 0, 24, 25, 26, 5, 28, 29, 30, 31], SPEIL = Array.from({ length: NB }, (_, i) => (i === 7 ? 8 : i > 11 && i < 16 ? i + 4 : i > 19 && i < 24 ? i + 4 : i));

// ---------- Henting ----------
const pakker = new Map(), arter = new Map(); let feil = 0;
function pakke(navn) {
  if (!pakker.has(navn)) pakker.set(navn, (async () => { const r = await fetch(REF + navn + '.bin'); if (!r.ok) throw new Error(navn + ' ' + r.status); const b = await r.blob(), n = new DataView(await b.slice(0, 4).arrayBuffer()).getUint32(0, true), h = JSON.parse(await b.slice(4, 4 + n).text()), ut = {}; for (const k in h) ut[k] = b.slice(4 + n + h[k][0], 4 + n + h[k][0] + h[k][1], k.endsWith('.geo') ? '' : 'image/webp'); return ut; })());
  return pakker.get(navn);
}
const bilde = (b) => new Promise((ok, nei) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = nei; i.src = u; });
// Bildene ligger under hverandre i gråtoner og legges i hver sin kanal her.
function lag(img, n, fn) { const w = img.width, c = document.createElement('canvas'); c.width = w; c.height = w * n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const s = g.getImageData(0, 0, w, w * n).data, d = new Uint8Array(w * w * 4), P = w * w; for (let i = 0; i < P; i++) for (let k = 0; k < n; k++) d[i * 4 + k] = s[(k * P + i) * 4]; fn?.(d, w); const t = new THREE.DataTexture(d, w, w); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
async function form(blob) {
  const raw = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hl = new DataView(raw).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hl))), B = new Uint8Array(raw), n = H.n; let o = 4 + hl;
  const tall = (t) => { const a = new Int32Array(t); let v = 0; for (let i = 0; i < t; i++) { const q = B[o + i] | (B[o + t + i] << 8); a[i] = v += (q >> 1) ^ -(q & 1); } o += 2 * t; return a; }, par = (T, c, les) => { const f = new T(n * 2 * c); for (let j = 0; j < c; j++) { const a = les(j); for (let i = 0; i < n; i++) f[i * c + j] = f[(n + i) * c + j] = a(i); } return f; }, byte = () => { const p = o; o += n; return (i) => B[p + i]; };
  const pos = par(Float32Array, 3, (j) => { const a = tall(n), k = (H.hi[j] - H.lo[j]) / 16383; return (i) => a[i] * k + H.lo[j]; }), nor = par(Float32Array, 3, () => { const b = byte(); return (i) => ((b(i) << 24) >> 24) / 127; }), uv = par(Float32Array, 2, () => { const a = tall(n); return (i) => a[i] / 16383; }), si = par(Uint8Array, 4, byte), sw = par(Uint8Array, 4, byte), ps = par(Uint8Array, 1, byte);
  for (let i = n; i < 2 * n; i++) { pos[i * 3] *= -1; nor[i * 3] *= -1; for (let j = 0; j < 4; j++) si[i * 4 + j] = SPEIL[si[i * 4 + j]]; }
  const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), uv: new THREE.BufferAttribute(uv, 2), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true), aP: new THREE.BufferAttribute(ps, 1, true) };
  const ix = H.i.map((t) => { const a = tall(t), q = new Uint16Array(t * 2); for (let i = 0; i < t; i++) { q[i] = a[i]; q[t + i] = a[i - (i % 3) + 2 - (i % 3)] + n; } return q; }), horn = ix[3], geo = (i, C = THREE.BufferGeometry, h = false) => { const g = new C(); for (const k in A) g.setAttribute(k, A[k]); let v = ix[i]; if (h && horn.length) { v = new Uint16Array(ix[i].length + horn.length); v.set(ix[i]); v.set(horn, ix[i].length); } g.setIndex(new THREE.BufferAttribute(v, 1)); return g; };
  return { H, geo, ix };
}
let fliser = null;
function hent(art) {
  let a = arter.get(art); if (a) return a; arter.set(art, (a = { art, klar: null, feil: false }));
  a.lover = (async () => {
    const d = await pakke(PAKKE[art]); fliser ||= pakke('gard').then((q) => bilde(q.fliser)).then((i) => { const w = i.width, c = document.createElement('canvas'); c.width = w; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const s = g.getImageData(0, 0, w, i.height).data, P = w * w; return [0, 1, 2].map((k) => { const o = new Uint8Array(P * 4), h = (x, y) => s[(k * P + ((y + w) % w) * w + ((x + w) % w)) * 4]; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) o.set([h(x, y), 128 + (h(x - 1, y) - h(x + 1, y)) * 0.8, 128 + (h(x, y - 1) - h(x, y + 1)) * 0.8, 255], (y * w + x) * 4); const t = new THREE.DataTexture(o, w, w); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }); });
    const [f, farge, l, fl] = await Promise.all([form(d[art + '.geo']), bilde(d[art + '.farge']), bilde(d[art + '.lag']), fliser]); const map = new THREE.Texture(farge); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.needsUpdate = true; const H = f.H, L = Array.from({ length: NB }, (_, i) => new THREE.Vector3().fromArray(H.ledd, i * 3));
    a.klar = { ...f, map, lag: lag(l, 4), fl, L, mats: new Map(), geoer: new Map(), mål: mål(H, L) };
  })().catch((e) => { a.feil = true; if (!feil++) console.warn('Dyr: ' + e.message); });
  return a;
}
// Begynner å hente arten, og svarer true når den er klar (eller ikke lar seg hente).
export const dyrKlar = (...L) => L.map((n) => { const a = hent(n); return !!a.klar || a.feil; }).every(Boolean);
// Formen til en art, for dem som tegner den selv (måkene i life.js): null mens den hentes, false om det feilet.
export const dyreform = (art) => { const a = hent(art); return a.feil ? false : a.klar; };
export const dyr = { alle: new Set(), get venter() { return [...arter.values()].filter((a) => !a.klar && !a.feil).length; }, get tegnet() { return [...this.alle].filter((d) => d.m?.visible).length; }, arter };

// ---------- Overflaten ----------
// Bildet «lag» har helning (r, g), skygge i krokene (b) og blankhet (a). Det fine strøket: 0 pels, 1 ull, 2 hud.
const base = THREE.Material.prototype.onBeforeCompile, key0 = THREE.Material.prototype.customProgramCacheKey, vec = (c) => { const q = new THREE.Color(c); return new THREE.Vector3(q.r, q.g, q.b); };
function mat(a, tint, skall) {
  const k = a.klar, H = k.H, id = (tint ?? 'x') + (skall ? 's' : ''); if (k.mats.has(id)) return k.mats.get(id); const st = H.strok ?? 0, m = new THREE.MeshStandardMaterial({ map: k.map, normalMap: k.lag, roughness: 0.9, side: skall ? THREE.DoubleSide : THREE.FrontSide }), U = { uFl: { value: k.fl[st] }, uTint: { value: tint ? vec(tint) : new THREE.Vector3(1, 1, 1) }, uLen: { value: H.pels }, uSk: { value: 8 }, uFs: { value: H.rute ?? 9 } };
  m.onBeforeCompile = function (s) {
    base.call(this, s); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aP; varying float vP, vL; varying vec3 vO, vB; uniform float uLen, uSk;`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vB=normal; vO=position; vP=aP; vL=0.;').replace('#include <begin_vertex>', `#include <begin_vertex>\n ${skall ? `vL=(float(gl_InstanceID)+1.)/uSk; transformed+=(normal+vec3(0.,-.55,-.35)*vL*vL*${st === 1 ? '.25' : '.8'})*uLen*smoothstep(.25,.8,aP)*vL;` : ''}`);
    const L = quality().lv; let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vP, vL; varying vec3 vO, vB; uniform sampler2D uFl; uniform vec3 uTint; uniform float uFs; vec4 lg=vec4(.5,.5,1.,0.), fl=vec4(.5);`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        lg=texture2D(normalMap,vNormalMapUv); ${st === 0 ? `{ vec3 b=abs(vB); b*=b; b*=b; b/=b.x+b.y+b.z; vec3 p=vO*uFs; ${L ? '' : 'b=step(max(b.yzx,b.zxy),b);'} vec2 q=vec2(p.y*.87-p.z*.5,-p.z*.87-p.y*.5); fl=texture2D(uFl,q)*b.x+texture2D(uFl,vec2(p.x,-p.z))*b.y+texture2D(uFl,vec2(p.x,p.y))*b.z; }` : 'fl=texture2D(uFl,vMapUv*uFs);'}
        ${skall ? `{ float h=texture2D(uFl,vMapUv*uFs*${st === 1 ? '1.7' : '2.6'}).r; if(vP<.3||h<${st === 1 ? '.2+vL*vL*.5' : '.26+vL*.42'}) discard; diffuseColor.rgb*=.8+.34*vL; }` : `diffuseColor.rgb*=1.+(fl.r-.5)*${st === 0 ? '.9*(1.-lg.a)' : st === 1 ? '.55*vP' : '.5'}; `}
        diffuseColor.rgb*=mix(vec3(1.),uTint,smoothstep(.5,.2,lg.a)); lg.b=mix(lg.b,1.,vL*.6); diffuseColor.rgb*=.55+.45*lg.b;`)
      .replace('#include <normal_fragment_maps>', `{ vec2 x=lg.rg*2.-1.; vec3 q=vec3(x,sqrt(max(1.-dot(x,x),.02))); ${st && L ? `q.xy+=(fl.gb*2.-1.)*${st === 1 ? '1.4*vP' : '.7'}*(1.-lg.a);` : ''} normal=normalize(tbn*normalize(q)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.94,.16,lg.a);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=lg.b; reflectedLight.indirectSpecular*=lg.a*lg.b; reflectedLight.directSpecular*=lg.a;');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = function () { return key0.call(this) + 'dyr' + st + (skall ? 's' : ''); }; fx(m, { snow: 0.12, rim: 1 }); følg(m, k.map, k.lag, ...k.fl); m.skallU = U.uSk; k.mats.set(id, m); return m;
}

// ---------- Kroppen ----------
const M = new THREE.Matrix4(), T = new THREE.Matrix4(), W = Array.from({ length: NB }, () => new THREE.Matrix4()), e = new THREE.Euler(), q0 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), en = new THREE.Vector3(1, 1, 1), IDENT = new THREE.Matrix4(), R = new Float32Array(NB * 3), F = new Float32Array(NB * 3);
// Mål som trengs i bevegelsene, og nakkevinklene som får mulen ned til bakken.
function mål(H, L) {
  const tf = new THREE.Vector3().fromArray(H.tane, 0), tb = new THREE.Vector3().fromArray(H.tane, 3), lf = L[12].y, lb = L[20].y, m = { tf, tb, lf, lb, hale: L[9].y, beit: 0 }; if (!H.mule) return m;
  let best = 9; for (let a = 0; a < 1.9; a += 0.05) for (let b = -0.6; b < 1.3; b += 0.1) { const s = (p, o, r) => [o[0] + p[0] * Math.cos(r) - p[1] * Math.sin(r), o[1] + p[0] * Math.sin(r) + p[1] * Math.cos(r)], c1 = a * 0.62, c2 = a, h = a + b; let p = [L[3].y - (H.ned || 0), L[3].z]; p = s([L[4].y - L[3].y, L[4].z - L[3].z], p, c1); p = s([L[5].y - L[4].y, L[5].z - L[4].z], p, c2); p = s([H.mule[0] - L[5].y, H.mule[1] - L[5].z], p, h); const d = Math.abs(p[0] - 0.03) + Math.abs(h - (H.beiteh ?? 0.75)) * 0.08 + a * 0.01; if (d < best) { best = d; m.beit = a; m.beith = b; } }
  return m;
}
const ror = (i, x, y = 0, z = 0) => { R[i * 3] += x; R[i * 3 + 1] += y; R[i * 3 + 2] += z; };
// Inne finnes ingen skygger, så der får dyret en myk flekk under seg, slik folkene har.
let flekkM, flekkG; function flekk(H) { flekkG ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); flekkM ||= new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.5, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }); const f = new THREE.Mesh(flekkG, flekkM), l = H.tane[2] - H.tane[5]; f.scale.set(H.hi[0] * 2.1 + 0.1, 1, l * 1.75 + H.hi[0]); f.position.set(0, 0.025, (H.tane[2] + H.tane[5]) / 2); return f; }
function nett(d) {
  const a = d.a.klar, id = d.horn ? 'h' : ''; if (!a.geoer.has(id)) a.geoer.set(id, [0, 1, 2].map((i) => a.geo(i, undefined, d.horn && i < 2))); d.geo = a.geoer.get(id);
  const m = (d.m = new THREE.SkinnedMesh(d.geo[0], mat(d.a, d.tint))), sk = new THREE.Skeleton(Array.from({ length: NB }, () => new THREE.Bone()), Array.from({ length: NB }, () => new THREE.Matrix4())); sk.computeBoneTexture(); sk.update = () => {}; m.bindMode = 'detached'; m.bind(sk, IDENT); m.castShadow = m.receiveShadow = true;
  const lo = a.H.lo, hi = a.H.hi; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, hi[1] / 2, (lo[2] + hi[2]) / 2), Math.hypot(hi[0], hi[1] / 2, (hi[2] - lo[2]) / 2) * 1.25); d.g.add(m); if (a.H.type !== 'flyr') d.g.add((d.flekk = flekk(a.H))); d.g.scale.setScalar(d.skala); d.t = rand(0, 60); stell(d, 0.01);
}
function skall(d, paa, n) {
  if (!paa) { if (d.s) d.s.visible = false; return; } const a = d.a.klar; if (!d.s) { if (!a.sg) { a.sg = a.geo(1, THREE.InstancedBufferGeometry); } const m = (d.s = new THREE.SkinnedMesh(a.sg, mat(d.a, d.tint, true))); m.bindMode = 'detached'; m.bind(d.m.skeleton, IDENT); m.receiveShadow = true; m.boundingSphere = d.m.boundingSphere; d.g.add(m); } a.sg.instanceCount = n; d.s.material.skallU.value = n; d.s.visible = true;
}
// Stillingen: gange, beiting, hvile, blikk, pust, hale og ører. Vinklene går mykt mot målet, bortsett fra gangen.
function stell(d, dt) {
  const k = d.a.klar, H = k.H, L = k.L, m = k.mål, t = (d.t += dt), fugl = H.type === 'fugl', sk = d.skala, v = (d.vm = damp(d.vm || 0, d.v || 0, 8, dt)), go = clamp(v / 0.5, 0, 1), len = m.lf; R.fill(0);
  d.hv = damp(d.hv || 0, d.hvile ? 1 : 0, 2.6, dt); const hv = d.hv * d.hv * (3 - 2 * d.hv), fart = v / sk / Math.sqrt(9.8 * len), A = clamp(0.24 + fart * 0.42, 0, 0.62) * go, steg = Math.max(0.12, 2 * Math.sin(A) * len / 0.6); d.fase = (d.fase + (v / sk) * dt / steg) % 1; const trav = clamp((fart - 0.55) * 5, 0, 1);
  // Hva det holder på med når det står
  if ((d.nt = (d.nt ?? rand(0, 3)) - dt) < 0) { d.nt = rand(3, 9); const r = Math.random(); d.gjor = d.beiter !== false && m.beit && r < 0.55 ? 'beite' : r < 0.8 ? 'se' : ''; d.sx = rand(-0.12, 0.2); d.sy = rand(-0.7, 0.7); d.nt *= d.gjor === 'beite' ? 1.6 : 1; } if ((d.ore = (d.ore ?? 2) - dt) < -0.35) { d.ore = rand(0.6, 5); d.os = Math.random() < 0.5 ? 0 : 1; }
  let sy = d.gjor === 'se' ? d.sy : 0, sx = d.gjor === 'se' ? d.sx : 0; const p = d.ser === undefined ? G.player : d.ser; if (p && d.vis < 9) { v0.setFromMatrixPosition(d.g.matrixWorld); const dx = p.x - v0.x, dz = p.z - v0.z, r = Math.hypot(dx, dz), y = wrap(Math.atan2(dx, dz) - Math.atan2(d.g.matrixWorld.elements[8], d.g.matrixWorld.elements[10])); if (r < 5.5 && Math.abs(y) < 1.9 && d.gjor !== 'beite') { sy = clamp(y, -1.1, 1.1); sx = clamp(((v0.y + L[5].y * sk) - (p.y || 0) - 1.6) / Math.max(r, 1) * 0.6, -0.3, 0.4); } }
  const be = (d.be = damp(d.be || 0, d.gjor === 'beite' && go < 0.2 && !d.hvile ? 1 : 0, 2.2, dt)); d.by = damp(d.by || 0, sy * (1 - be) * (1 - go * 0.5), 3, dt); d.bx = damp(d.bx || 0, sx * (1 - be), 3, dt);
  const pust = Math.sin(t * (H.pust || 1.7) + d.t0), F2 = d.fase * 6.2832, nikk = Math.sin(F2 * 2) * 0.05 * go, la = H.type === 'lang' ? 0.5 : 1; let y0 = 0;
  // Nakke og hode
  const a = m.beit || 0, tygg = Math.max(0, Math.sin(t * 7)) * (be > 0.7 || (d.gjor === '' && H.mule && !fugl) ? 0.09 : 0); ror(3, a * 0.62 * be + d.bx * 0.3 + nikk * la + (H.gaan || 0) * go, d.by * 0.3); ror(4, a * 0.38 * be + d.bx * 0.2 - pust * 0.008, d.by * 0.3); ror(5, (m.beith || 0) * be + d.bx * 0.6 - nikk * 1.3 * la + (be > 0.7 ? Math.sin(t * 2.3) * 0.05 : 0), d.by * 0.45, d.by * -0.12); ror(6, tygg + (d.gap || 0));
  const of = d.ore < 0 ? Math.sin((-d.ore / 0.35) * 9.42) * 0.35 : 0; ror(7, 0, (d.os ? 0 : of) + Math.sin(t * 0.7) * 0.06, 0); ror(8, 0, (d.os ? of : 0) + Math.sin(t * 0.7) * 0.06, 0);
  // Halen og snabelen svinger etter
  const hs = H.halesving ?? 0.25; for (let i = 9; i < 12; i++) ror(i, Math.sin(t * 1.1 + i) * 0.05 + (H.halehev || 0) * go * 0.3, Math.sin(t * (go > 0.3 ? 4 : 2.1) - (i - 9) * 0.9) * hs * (0.5 + 0.5 * Math.sin(t * 0.37 + d.t0)), 0); if (H.snabel) for (let i = 28; i < NB; i++) { const j = i - 28; ror(i, Math.sin(t * 0.8 - j * 0.7) * 0.07 + (be * (j < 2 ? 0.05 : -0.28)), 0, Math.sin(t * 0.55 - j * 0.6) * 0.09); }
  // Beina: hælen følger bakken når den bærer, og bøyes når den svinger fram
  for (let i = H.type === 'flyr' ? 4 : 0; i < 4; i++) {
    const bak = i > 1, hoy = i % 2, o = bak ? 20 + hoy * 4 : 12 + hoy * 4, gf = bak ? (hoy ? 0.5 : 0) : hoy ? 0.75 : 0.25, tf = (bak ? 0 : 0.5) + (hoy ? 0.5 : 0), f = (d.fase + gf + (tf - gf) * trav + 2) % 1, st = f < 0.6, s = st ? 1 - (f / 0.6) * 2 : -Math.cos(((f - 0.6) / 0.4) * Math.PI), lo2 = st ? 0 : Math.sin(((f - 0.6) / 0.4) * Math.PI) * go * (0.55 + trav * 0.5) * (H.loft || 1), th = -s * A;
    if (fugl) { if (bak) { ror(o, th * 1.6 - lo2 * 0.4); ror(o + 1, lo2 * 0.8); } continue; }
    if (bak) { ror(o, th - 0.5 * lo2); ror(o + 1, 0.7 * lo2 + (st ? 0.1 * Math.max(0, s) * go : 0)); ror(o + 2, -0.75 * lo2); ror(o + 3, 0.7 * lo2 - (st ? th * 0.7 : 0)); } else { ror(o, th - 0.3 * lo2); ror(o + 1, -0.45 * lo2); ror(o + 2, 1.25 * lo2); ror(o + 3, 0.6 * lo2 - (st ? th * 0.7 : 0)); }
  }
  if (fugl) { ror(0, 0, Math.sin(F2) * 0.12 * go, Math.sin(F2) * 0.13 * go); for (const [i, u] of [[12, 1], [16, -1]]) ror(i, 0, 0, u * (0.08 + 0.05 * pust + 0.35 * go + (d.ore < 0 ? 0.3 * Math.sin(t * 14) : 0))); }
  else { ror(0, 0, Math.sin(F2) * 0.03 * go, Math.sin(F2) * 0.025 * go); ror(1, 0, -Math.sin(F2) * 0.04 * go, 0); ror(2, 0, -Math.sin(F2) * 0.02 * go, 0); y0 = Math.abs(Math.sin(F2 * 2)) * 0.02 * go * len; }
  // Hvile: løver og katter ligger som en sfinks, de andre legger beina under seg
  let ned = 0; if (hv > 0.001) { F.set(R); R.fill(0); const S = H.hvile; for (const i in S.b) ror(+i, ...S.b[i]); for (let i = 3; i < 12; i++) for (let j = 0; j < 3; j++) R[i * 3 + j] += F[i * 3 + j]; for (let i = 0; i < NB * 3; i++) R[i] = F[i] + (R[i] - F[i]) * hv; ned = S.ned * hv; }
  if (d.pose) d.pose(ror, t);
  // Regn ut matrisene. Kroppen senkes eller løftes så den laveste foten står på bakken.
  for (let i = 0; i < NB; i++) { const f = FAR[i], A2 = L[i]; q0.setFromEuler(e.set(R[i * 3], R[i * 3 + 1], R[i * 3 + 2])); if (f < 0) v0.copy(A2); else { v0.subVectors(A2, L[f]); if (i === 3) v0.y -= (H.ned || 0) * be; } M.compose(v0, q0, en); if (f < 0) W[i].copy(M); else W[i].multiplyMatrices(W[f], M); }
  let lav = 9; if (!hv && H.type !== 'flyr') for (const [i, q] of [[15, m.tf], [19, m.tf], [23, m.tb], [27, m.tb]]) { v0.copy(q).sub(L[i < 20 ? 15 : 23]); if (i === 19 || i === 27) v0.x *= -1; lav = Math.min(lav, v0.applyMatrix4(W[i]).y - q.y); } const dy = lav < 9 ? -clamp(lav, -0.3 * len, 0.3 * len) : -ned; d.dy = hv ? dy : damp(d.dy ?? dy, dy, 30, dt); const pb = pust * 0.012;
  const bm = d.m.skeleton.boneMatrices; for (let i = 0; i < NB; i++) { const E = W[i].elements, A2 = L[i], o = i * 16, sx2 = i === 1 || i === 2 ? 1 + pb : 1; for (let c = 0; c < 12; c++) bm[o + c] = E[c] * (c < 3 ? sx2 : 1); for (let c = 0; c < 3; c++) bm[o + 12 + c] = E[12 + c] - (bm[o + c] * A2.x + E[4 + c] * A2.y + E[8 + c] * A2.z) + (c === 1 ? d.dy + y0 : 0); bm[o + 15] = 1; bm[o + 3] = bm[o + 7] = bm[o + 11] = 0; }
  d.m.skeleton.boneTexture.needsUpdate = true;
}

// ---------- Dyrene som er i bruk ----------
// o: skala, tint (farge oppå pels og hud), horn, beiter, hvile, ser (hvem det ser på), gammel (fn som bygger det enkle dyret om hentingen feiler)
export function nyttDyr(art, o = {}) { const g = new THREE.Group(); g.rotation.order = 'YXZ'; const d = { art, a: hent(art), g, skala: 1, v: 0, fase: Math.random(), t: 0, t0: rand(0, 6), vis: 0, sist: 0, ...o }; if (d.a.klar) nett(d); dyr.alle.add(d); return d; }
export function fjernDyr(d) { dyr.alle.delete(d); d.g.removeFromParent(); d.m?.skeleton.dispose(); }
const naer = [], synlig = (o) => { while (o) { if (!o.visible) return false; if (o === G.scene) return true; o = o.parent; } return null; };
export function oppdaterDyr(dt) {
  const q = quality().lv, c = G.camera.position; naer.length = 0;
  for (const d of dyr.alle) {
    const s = synlig(d.g); if (s === null) { if (d.sett) fjernDyr(d); continue; } d.sett = true; if (!d.m) { if (d.a.feil && !d.gml) { d.gml = true; const m = d.gammel?.(); if (m) d.g.add(m); } if (!d.a.klar || !s) continue; nett(d); } if (!s) continue;
    d.g.updateWorldMatrix(true, false); v1.setFromMatrixPosition(d.g.matrixWorld); const r = (d.vis = Math.hypot(v1.x - c.x, v1.y + 0.5 - c.y, v1.z - c.z) / Math.max(0.5, d.skala * d.a.klar.H.hi[1])); d.m.visible = r < 190; if (d.flekk) d.flekk.visible = !!G.inside && d.m.visible; if (!d.m.visible) continue;
    d.m.geometry = d.geo[r > 34 ? 2 : r > (q ? 11 : 4) ? 1 : 0]; d.m.castShadow = r < 45; d.sist += dt; if (r < 25 || d.sist > r * 0.003) { stell(d, Math.min(d.sist, 0.1)); d.sist = 0; } if (q && r < (q > 1 ? 6 : 4) && d.a.klar.H.skall) naer.push(d); else skall(d, false);
  }
  naer.sort((a, b) => a.vis - b.vis); naer.forEach((d, i) => skall(d, i < (q > 1 ? 4 : 2), q > 1 ? 8 : 5));
}
// Hentes når spillet har startet og det er ledig, så ingen må vente senere.
export function initDyr() { if (typeof DecompressionStream === 'undefined') { for (const a in PAKKE) arter.set(a, { art: a, klar: null, feil: true }); return; } if (manuell) return; setTimeout(() => { dyrKlar('maake'); }, 300); if (!navigator.connection?.saveData) setTimeout(() => { pakke('gard').catch(() => {}); pakke('vill').catch(() => {}); }, 6000); }
// Enkle dyr av kuler og bokser, bare til nød. fn får de samme tegneverktøyene som rommene.
export function enkel(fn) {
  const g = new Geo(), o = { g, shadow: () => o, box: (a, y, b, w, t, d, c) => { g.box(a, y, b, w, t, d, c); return o; }, cyl: (a, y, b, r0, r1, t, c, seg = 10) => { g.cyl(a, y, b, r0, r1, t, seg, c); return o; }, ball: (a, y, b, s, c, sy = 1) => { for (let i = 0; i < 5; i++) { const t = (v) => (v / 5) * Math.PI; g.cyl(a, y - Math.cos(t(i)) * s * sy, b, Math.max(0.002, Math.sin(t(i)) * s), Math.max(0.002, Math.sin(t(i + 1)) * s), (Math.cos(t(i)) - Math.cos(t(i + 1))) * s * sy, 9, c); } return o; } };
  fn(o); const m = g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })); m.matrixAutoUpdate = true; m.castShadow = true; return m;
}
