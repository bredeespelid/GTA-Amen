// Bilmodellene i biler/ (åpne modeller, se biler/KILDER.md, laget av tools/biler.py): henting, lakk og hjul.
// Hver bil har en nær utgave (kropp og glass) og en lett utgave der alt er ett tegnekall. Til de er hentet, brukes de enkle bilene i cars.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quality } from './shade.js'; import { følg } from './minne.js';
import { fx, Batch } from './gfx.js';

export const lysU = { value: 0.1 }; // hvor sterkt lyktene lyser
const REF = new URL('../biler/', import.meta.url).href, PAKKE = { valfart: 'hverdag', verge: 'hverdag', testament: 'stille', bobla: 'stille', frelsevogn: 'stor', buss: 'stor', noah: 'tung', kalv: 'tung', apostel: 'tung', lam: 'super', seraf: 'super', nattbuss: 'stor', pave: 'stille' }, SOM = { nattbuss: 'buss', pave: 'bobla' }, pakker = new Map();
function pakke(navn) {
  if (!pakker.has(navn)) pakker.set(navn, (async () => { const r = await fetch(REF + navn + '.bin'); if (!r.ok) throw new Error(navn + ' ' + r.status); const b = await r.blob(), n = new DataView(await b.slice(0, 4).arrayBuffer()).getUint32(0, true), h = JSON.parse(await b.slice(4, 4 + n).text()), ut = {}; for (const k in h) ut[k] = b.slice(4 + n + h[k][0], 4 + n + h[k][0] + h[k][1], k.endsWith('bilde') ? 'image/webp' : ''); return ut; })());
  return pakker.get(navn);
}
async function form(blob) {
  const raw = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hl = new DataView(raw).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hl))), B = new Uint8Array(raw), out = { meta: H }; let o = 4 + hl;
  // Tallene ligger felt for felt, lave byte før høye, og som forskjell fra forrige punkt. Da pakkes de godt.
  const tall = (t) => { const a = new Uint16Array(t); for (let i = 0; i < t; i++) a[i] = B[o + i] | (B[o + t + i] << 8); o += 2 * t; return a; }, lengder = (n, c, k, lo) => { const a = tall(n * c), f = new Float32Array(n * c); for (let j = 0; j < c; j++) { let v = 0; for (let i = 0; i < n; i++) { const q = a[j * n + i]; v += (q >> 1) ^ -(q & 1); f[i * c + j] = v * k[j] + lo[j]; } } return f; }, byte = (n, c, ut, fn) => { for (let j = 0; j < c; j++) for (let i = 0; i < n; i++) ut[i * c + j] = fn(B[o + j * n + i]); o += n * c; return ut; }, lik = (v) => v;
  for (const d of H.deler) {
    const g = new THREE.BufferGeometry(), n = d.n, A = (k, a, c, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, c, norm));
    A('position', lengder(n, 3, d.hi.map((h, j) => (h - d.lo[j]) / 16383), d.lo), 3); A('normal', byte(n, 3, new Float32Array(n * 3), (v) => ((v << 24) >> 24) / 127), 3); A('uv', lengder(n, 2, [1 / 16383, 1 / 16383], [0, 0]), 2); A('aC', byte(n, 4, new Uint8Array(n * 4), lik), 4, true); A('aK', byte(n, 4, new Uint8Array(n * 4), lik), 4, true); A('aU', byte(n, 1, new Float32Array(n), (v) => v / 255), 1);
    const k = tall(d.i); let top = -1; for (let i = 0; i < d.i; i++) { const v = top + 1 - k[i]; k[i] = v; if (v > top) top = v; } g.setIndex(new THREE.BufferAttribute(k, 1)); out[d.navn] = g;
  }
  return out;
}
const bilde = (b) => new Promise((ok, nei) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.premultiplyAlpha = false; t.anisotropy = 4; t.needsUpdate = true; URL.revokeObjectURL(u); ok(t); }; i.onerror = nei; i.src = u; });
const lager = new Map(); let feil = 0;
// Gir modellen hvis den er klar, ellers null (og begynner å hente den). pynt(m) legger til deler før den tas i bruk.
export function modell(type, nær, pynt) {
  const id = type + nær; let f = lager.get(id); if (f) return f.klar; lager.set(id, (f = { klar: null }));
  pakke(nær ? PAKKE[type] : 'lett').then(async (d) => { const [m, map] = await Promise.all([form(d[(SOM[type] || type) + '.geo']), bilde(d[(SOM[type] || type) + '.bilde'])]); m.map = map; pynt?.(m); for (const k of ['kropp', 'glass']) m[k]?.computeBoundingSphere(); f.klar = m; }).catch((e) => { f.feil = true; if (!feil++) console.warn('Biler: ' + e.message); });
  return null;
}
export const modellKlar = (type, nær, pynt) => !!modell(type, nær, pynt) || !!lager.get(type + nær).feil;
export const bilerKlare = () => [...lager].filter(([, f]) => f.klar).map(([k]) => k); // til testene

// ---------- Lakk ----------
// aC er fargen (roten av den) og gjennomsiktighet, aK er lakk, lys, ruhet og metall, aU er 0 inne i bilen. Alfa i bildet sier hvor det er lakk.
// Himmelen speiles over byens silhuett. Under den er det mørk asfalt, og det er skillet mellom dem som får lakken til å se blank ut.
const HIMMEL = `#include <lights_fragment_maps>
  if(uOut<.5){ reflectedLight.directDiffuse*=.4; reflectedLight.directSpecular*=.12; // lampene inne står tett på bilen
  #ifdef USE_CLEARCOAT
    clearcoatSpecularDirect*=.12;
  #endif
  }
  #ifdef USE_ENVMAP
  { vec3 rW=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix); float by=uOut>.5?.03+.2*pow(texture2D(uNoise,vec2(atan(rW.z,rW.x)*.32,.37)).r,2.):0., m=mix(uOut>.5?mix(.16,.42,metalnessFactor):.12,uOut>.5?1.:.36,smoothstep(by-.05-material.roughness*.5,by+.03+material.roughness*.5,rW.y)); radiance*=m;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance*=m*2.2;
  #endif
  }
  #endif`;
const base = THREE.Material.prototype.onBeforeCompile, key0 = THREE.Material.prototype.customProgramCacheKey;
function lakk(m, U, glass) {
  m.onBeforeCompile = function (s) {
    base.call(this, s); Object.assign(s.uniforms, U, { uLys: lysU });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC, aK; attribute float aU; varying vec4 vC, vK; varying float vU; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aC; vK=aK; vU=aU; vO=position;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPaint, uFin; uniform vec4 uStripe; uniform float uLys; varying vec4 vC, vK; varying float vU; varying vec3 vO;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bP=vK.x*diffuseColor.a; vec3 lk=uPaint; ${glass ? '' : 'float ax=abs(vO.x); lk=mix(lk,uStripe.rgb,uStripe.a*smoothstep(.108,.112,ax)*smoothstep(.292,.288,ax));'} diffuseColor.rgb*=mix(vC.rgb*vC.rgb,lk,bP); diffuseColor.a=${glass ? 'vC.a' : '1.'};`)
      .replace('uSnow*uSnA*s', 'uSnow*uSnA*s*vU')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(vK.z,uFin.x,bP),.9,gSnow);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vK.w,uFin.y,bP)*(1.-gSnow);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(vK.y*uLys*(abs(vK.y-.9)<.03?2.4:1.));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat*=bP*(1.-gSnow);\n #endif').replace('#include <lights_fragment_maps>', HIMMEL);
    if (glass) f = f.replace('#include <opaque_fragment>', '{ float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.); diffuseColor.a=clamp(max(diffuseColor.a+fr*.45,gSnow)+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.3)),0.,1.); }\n#include <opaque_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = function () { return key0.call(this) + (glass ? 'bilglass' : 'bil'); }; return m;
}
const FIN = { blank: [0.34, 0.1, 1], metallic: [0.3, 0.72, 1], matt: [0.72, 0.12, 0], krom: [0.05, 1, 0], perle: [0.24, 0.55, 1] }, mats = new Map();
export function lakkMat(map, color, fin, stripe, metal) {
  const hi = quality().lv > 0, k = [map.uuid, color, fin || '', stripe || 0, hi].join(); if (mats.has(k)) return mats.get(k); const F = FIN[fin] || (metal ? FIN.krom : FIN.blank), c = new THREE.Color(stripe || 0);
  const m = hi ? new THREE.MeshPhysicalMaterial({ map, clearcoat: F[2], clearcoatRoughness: 0.03 }) : new THREE.MeshStandardMaterial({ map });
  lakk(m, { uPaint: { value: new THREE.Color(color).multiply(new THREE.Color(...(metal && !fin ? [1, 0.84, 0.62] : [1, 1, 1]))) }, uFin: { value: new THREE.Vector3(metal && !fin ? 0.16 : F[0], F[1], 0) }, uStripe: { value: new THREE.Vector4(c.r, c.g, c.b, stripe ? 1 : 0) } }); fx(m, { snow: 0.85 }); følg(m, map); mats.set(k, m); return m;
}
let gm = null; export const glassMat = () => (gm ||= fx(lakk(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false }), { uPaint: { value: new THREE.Color() }, uFin: { value: new THREE.Vector3() }, uStripe: { value: new THREE.Vector4() } }, true), { snow: 0.5 }));
// Gjør om en Geo (enkle former) til samme oppsett som modellene, så pynt som horn og kors blir en del av bilen. k: [lakk, lys, ruhet, metall]
export function påBil(m, geo, k, ute = 1) { // ute: 0 for det som er inne i bilen
  const i0 = m.map.image, uv = i0.width === 512 && i0.height === 64 ? [342 / 512, 0.5] : [1366 / 1536, 992 / 1024]; geo = mergeGeometries(geo.map((g) => { const h = g.clone(); if (!h.index) h.setIndex([...Array(h.attributes.position.count).keys()]); for (const a in h.attributes) if (!['position', 'normal', 'color'].includes(a)) h.deleteAttribute(a); return h; })); const n = geo.attributes.position.count, c = geo.attributes.color, aC = new Uint8Array(n * 4), aK = new Uint8Array(n * 4), q = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { aC.set([c.getX(i), c.getY(i), c.getZ(i), 1].map((v) => Math.round(Math.sqrt(v) * 255)), i * 4); aK.set(k.map((v) => v * 255), i * 4); }
  q.setAttribute('position', geo.attributes.position); q.setAttribute('normal', geo.attributes.normal); q.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => uv[i % 2]), 2)); q.setAttribute('aC', new THREE.BufferAttribute(aC, 4, true)); q.setAttribute('aK', new THREE.BufferAttribute(aK, 4, true)); q.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(n).fill(ute), 1)); q.setIndex(geo.index); m.kropp = mergeGeometries([m.kropp, q]);
}

// ---------- Hjul ----------
// Ett sett for hver felgtype, med radius 1 og utsiden mot +x. Dekk og felg er hvert sitt tegnekall for alle biler.
const lathe = (P, n) => { // P: [x, r, lyshet, hakk i mønsteret]
  const p = [], c = [], ix = [], m = P.length; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.28318; for (const [x, r, l, w] of P) { const q = w && i % 2 ? r - w : r; p.push(x, Math.sin(a) * q, Math.cos(a) * q); c.push(l, l, l); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal, last = n * m; for (let j = 0; j < m; j++) { const v = new THREE.Vector3().fromBufferAttribute(N, j).add(new THREE.Vector3().fromBufferAttribute(N, last + j)).normalize(); N.setXYZ(j, v.x, v.y, v.z); N.setXYZ(last + j, v.x, v.y, v.z); } return g;
};
const flat = (g) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; }, tint = (g, l) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(l), 3)); return g; };
const STYLE = { // rr: felgens radius, w: halve bredden, n: eiker, a og b: bredden inne og ute, kn: delte eiker
  stål: { rr: 0.66, w: 0.29 }, fem: { rr: 0.73, w: 0.32, n: 5, a: 0.2, b: 0.13 }, sport: { rr: 0.78, w: 0.36, n: 5, a: 0.07, b: 0.06, kn: 0.13 }, grov: { rr: 0.56, w: 0.35, n: 6, a: 0.17, b: 0.14, grov: 1 }, retro: { rr: 0.62, w: 0.25, kapsel: 1 },
};
function hjul(S) {
  const { rr, w } = S, R = [], t = S.grov ? 0.045 : 0.012, m = (rr + 1) / 2;
  const dekk = lathe([[-w * 0.8, rr - 0.02, 0.5], [-w, m, 0.75], [-w * 0.93, 0.95, 0.8], [-w * 0.8, 0.99, 0.6, t], [-w * 0.36, 1, 0.9, t], [-w * 0.33, 0.975, 0.2], [-w * 0.27, 0.975, 0.2], [-w * 0.24, 1, 0.9], [w * 0.24, 1, 0.9], [w * 0.27, 0.975, 0.2], [w * 0.33, 0.975, 0.2], [w * 0.36, 1, 0.9, t], [w * 0.8, 0.99, 0.6, t], [w * 0.93, 0.95, 0.8], [w, m + 0.03, 0.95], [w * 0.98, m, 0.55], [w * 0.97, rr + 0.05, 0.85], [w * 0.8, rr - 0.02, 0.4]], S.grov ? 44 : 40);
  const x1 = w * 0.86; R.push(lathe([[-w * 0.7, rr - 0.06, 0.12], [w * 0.35, rr - 0.08, 0.16], [w * 0.7, rr - 0.05, 0.55], [x1, rr - 0.035, 0.9], [x1 + 0.03, rr, 1], [x1 - 0.02, rr + 0.02, 0.8]].reverse(), 40));
  if (S.n) { // eiker, nav, bremseskive og muttere
    R.push(lathe([[0.02, 0.52, 0.3], [0.03, 0.51, 0.42], [0.03, 0.26, 0.36], [0.05, 0.24, 0.1], [0.05, 0.001, 0.06]], 28)); const y0 = 0.12, y1 = rr - 0.04, xo = x1 - 0.06;
    for (let i = 0; i < S.n; i++) for (const e of S.kn ? [-1, 1] : [0]) { const g = new THREE.BoxGeometry(1, 1, 1, 1, 4, 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const q = p.getY(k) + 0.5, ut = p.getX(k) > 0, br = (S.a + (S.b - S.a) * Math.min(1, q * 1.4) + (q > 0.95 ? 0.05 : 0)) * (ut ? 0.7 : 1.2); p.setXYZ(k, xo - 0.05 + 0.06 * q * q + (ut ? 0.045 : -0.055), y0 + (y1 - y0) * q, p.getZ(k) * br + e * (S.kn || 0) * Math.max(0.12, q)); } const h = flat(g), pp = h.attributes.position, c = new Float32Array(pp.count * 3); for (let k = 0; k < pp.count; k++) c.fill(pp.getX(k) > xo - 0.05 + 0.06 * (((pp.getY(k) - y0) / (y1 - y0)) ** 2) ? 0.95 : 0.25, k * 3, k * 3 + 3); h.setAttribute('color', new THREE.BufferAttribute(c, 3)); h.rotateX((i / S.n) * 6.28318); R.push(h); }
    R.push(tint(flat(new THREE.CylinderGeometry(0.17, 0.2, 0.09, 20).rotateZ(-Math.PI / 2).translate(xo - 0.05, 0, 0)), 0.9), tint(flat(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 14).rotateZ(-Math.PI / 2).translate(xo + 0.005, 0, 0)), 0.35));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.3; R.push(tint(flat(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 6).rotateZ(Math.PI / 2).translate(xo, Math.sin(a) * 0.125, Math.cos(a) * 0.125)), 0.25)); }
  } else { // pressede stålfelger med hull, eller blank hjulkapsel
    const d = x1 - 0.1; R.push(lathe((S.kapsel ? [[d - 0.02, rr - 0.05, 0.6], [d - 0.05, rr - 0.12, 0.5], [d, rr - 0.17, 1], [d + 0.05, rr - 0.3, 1], [d + 0.085, 0.16, 1], [d + 0.1, 0.12, 0.6], [d + 0.13, 0.08, 1], [d + 0.14, 0.001, 1]] : [[d - 0.03, rr - 0.05, 0.6], [d - 0.1, rr - 0.12, 0.7], [d - 0.03, rr - 0.24, 0.95], [d - 0.05, 0.24, 0.8], [d - 0.12, 0.2, 0.5], [d - 0.12, 0.15, 0.5], [d - 0.02, 0.13, 1], [d, 0.001, 1]]), 36));
    if (!S.kapsel) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; R.push(tint(flat(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10).rotateZ(Math.PI / 2).translate(d - 0.055, Math.sin(a) * (rr - 0.175), Math.cos(a) * (rr - 0.175))), 0.03)); }
  }
  return [dekk, mergeGeometries(R.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }))];
}
const FELG = { valfart: 'stål', verge: 'stål', buss: 'stål', nattbuss: 'stål', frelsevogn: 'retro', bobla: 'retro', pave: 'retro', testament: 'fem', apostel: 'fem', kalv: 'fem', noah: 'grov', lam: 'sport', seraf: 'sport' }, sett = {};
export function initHjul() {
  const dm = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, vertexColors: true, roughness: 0.82 }), fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.85, color: 0xc4c6ca });
  for (const k in STYLE) { const [d, f] = hjul(STYLE[k]); sett[k] = [new Batch(d, dm, 64), new Batch(f, fm, 64, false), STYLE[k].w]; for (const b of sett[k].slice(0, 2)) { b.m.userData.mirror = 2; b.m.receiveShadow = true; } }
}
export const felg = (type) => sett[FELG[type]];
export const flushHjul = () => { for (const k in sett) { sett[k][0].flush(); sett[k][1].flush(); } };
