import * as THREE from 'three';
import { G, clamp, lerp, damp, smooth } from './util.js';

import { U, SKY_U, SKY_FN, HASH, skyUniforms, snowy, fx, quality, makeNoise } from './shade.js';

export { U, snowy, fx, quality };

// Samler mange enkle former i én geometri, slik at hele byen blir få tegnekall.
const tmpC = new THREE.Color();
export class Geo {
  constructor(seeded, layered) { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.s = seeded ? [] : null; this.seed = 0; // seed: eget tall per flate, brukes av vinduene
    this.l = layered ? [] : null; this.lay = 0; this.roof = null; this.f = seeded && layered !== undefined ? [] : null; this.win = null; } // lay: overflaten (lag() i shade.js). win: [stil, balkong og butikk for hver side] for fasader
  quad(a, b, c, d, col, uv = [0, 0, 1, 1]) {
    const k = this.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c, ...d);
    tmpC.set(col);
    for (let j = 0; j < 4; j++) { this.n.push(nx, ny, nz); this.c.push(tmpC.r, tmpC.g, tmpC.b); }
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    if (this.s) this.s.push(this.seed, this.seed, this.seed, this.seed);
    if (this.l) this.l.push(this.lay, this.lay, this.lay, this.lay);
    if (this.f) for (let j = 0; j < 4; j++) this.f.push(...(this.fw || [0, 1, 1, 7]));
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, col) { this.quad(a, b, c, c, col); this.i.length -= 3; }
  // uv = [meter per flis i bredden, meter per flis i høyden]
  box(x, y, z, w, h, d, col, o = {}) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h, s = o.uv;
    const uw = s ? [0, 0, Math.max(1, Math.round((w / s[0]) * 4)) / 4, Math.max(1, Math.round((h / s[1]) * 4)) / 4] : undefined;
    const ud = s ? [0, 0, Math.max(1, Math.round((d / s[0]) * 4)) / 4, uw[3]] : undefined;
    const W = this.f && s && this.win, F = (l, q, i) => { if (W) this.fw = [W[0], l / (q[2] * 4), h / (q[3] * 4), W[i]]; }; F(w, uw, 1);
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], col, uw); F(w, uw, 2);
    this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], col, uw); F(d, ud, 3);
    this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], col, ud); F(d, ud, 4);
    this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], col, ud);
    if (!o.noTop) { const k = this.lay; if (o.topLay !== undefined) this.lay = o.topLay; this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e], o.top ?? col); this.lay = k; }
    if (o.bottom) this.quad([a, y, e], [b, y, e], [b, y, f], [a, y, f], col);
  }
  // Saltak. axis 'x' eller 'z' er møneretningen. wall er fargen på gavlen.
  gable(x, y, z, w, h, d, col, axis = 'x', wall = col, over = 0.5) {
    const P = (l, up, s) => (axis === 'x' ? [x + l, y + up, z + s] : [x + s, y + up, z - l]);
    const L = (axis === 'x' ? w : d) / 2, S = (axis === 'x' ? d : w) / 2, k = h / S, o = over, Lo = L + o, dn = -o * k, keep = this.lay; if (this.roof !== null) this.lay = this.roof;
    this.quad(P(-Lo, dn, S + o), P(Lo, dn, S + o), P(Lo, h, 0), P(-Lo, h, 0), col);
    this.quad(P(Lo, dn, -S - o), P(-Lo, dn, -S - o), P(-Lo, h, 0), P(Lo, h, 0), col);
    this.lay = keep; this.quad(P(Lo, dn - 0.02, S + o), P(-Lo, dn - 0.02, S + o), P(-Lo, h - 0.02, 0), P(Lo, h - 0.02, 0), col);
    this.quad(P(-Lo, dn - 0.02, -S - o), P(Lo, dn - 0.02, -S - o), P(Lo, h - 0.02, 0), P(-Lo, h - 0.02, 0), col);
    this.tri(P(L, 0, S), P(L, 0, -S), P(L, h, 0), wall);
    this.tri(P(-L, 0, -S), P(-L, 0, S), P(-L, h, 0), wall);
  }
  cyl(x, y, z, r0, r1, h, seg, col, rot = 0) {
    for (let k = 0; k < seg; k++) {
      const a = rot + (k / seg) * Math.PI * 2, b = rot + ((k + 1) / seg) * Math.PI * 2;
      const A = [x + Math.sin(a) * r0, y, z + Math.cos(a) * r0], B = [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0];
      const C = [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], D = [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1];
      if (r1 < 0.001) this.tri(A, B, C, col); else { this.quad(A, B, C, D, col); this.tri(D, C, [x, y + h, z], col); }
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.s) g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 1));
    if (this.l) g.setAttribute('aL', new THREE.Float32BufferAttribute(this.l, 1));
    if (this.f) g.setAttribute('aF', new THREE.Float32BufferAttribute(this.f, 4));
    g.setIndex(this.i);
    return g;
  }
  mesh(mat, shadow = true) { const m = new THREE.Mesh(this.build(), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}

// Instansiert tegning som fylles på nytt hver bilde (folk, hjul, prosjektiler).
export class Batch {
  constructor(geo, mat, max, shadow = true) {
    this.m = new THREE.InstancedMesh(geo, mat, max);
    this.m.frustumCulled = false; this.m.castShadow = shadow; this.m.receiveShadow = shadow;
    this.max = max; this.n = 0; this.m.count = 0;
    this.m.setColorAt(0, tmpC.set(0xffffff));
    G.scene.add(this.m);
  }
  add(matrix, color) { if (this.n < this.max) { this.m.setMatrixAt(this.n, matrix); this.m.setColorAt(this.n, color); this.n++; } }
  flush() { this.m.count = this.n; this.m.visible = this.n > 0; for (const [a, k] of [[this.m.instanceMatrix, 16], [this.m.instanceColor, 3]]) { a.clearUpdateRanges(); if (this.n) { a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } } this.n = 0; }
}

export function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function signTex(text, sub, bg, fg, w = 512, h = 128) {
  return canvasTex(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    let s = h * (sub ? 0.52 : 0.72);
    c.font = `${s}px Anton`; const tw = c.measureText(text).width;
    if (tw > w * 0.92) { s *= (w * 0.92) / tw; c.font = `${s}px Anton`; }
    c.fillText(text, w / 2, h * (sub ? 0.38 : 0.54));
    if (sub) {
      let q = h * 0.23; c.font = `700 ${q}px "Barlow Condensed"`; const sw = c.measureText(sub).width;
      if (sw > w * 0.92) c.font = `700 ${(q * w * 0.92) / sw}px "Barlow Condensed"`;
      c.fillText(sub, w / 2, h * 0.79);
    }
  });
}

// ---------- Himmel, sol og døgnrytme ----------
// time, topp, horisont, sol, solstyrke, bakgrunnslys, eksponering, metning, fargetone i skygger og i høylys
const KEYS = [
  [0, 0x040a22, 0x14264f, 0x9db8ff, 0.75, 0.62, 1.12, 1.06, 0x5f78c8, 0xfff0dc], [4.6, 0x0a1638, 0x2c3f72, 0x9db8ff, 0.7, 0.64, 1.1, 1.05, 0x6078c0, 0xfff0dc],
  [5.8, 0x24407e, 0xd98a86, 0xff9a70, 0.9, 0.75, 1.06, 1.08, 0x7080c0, 0xffe4cc], [6.9, 0x3a70bd, 0xffc49a, 0xffb478, 2.3, 0.8, 1, 1.08, 0x8494c8, 0xffeed8],
  [9, 0x2f77c8, 0xbfdcf0, 0xffe9c8, 2.6, 0.9, 0.95, 1.08, 0x90a4cc, 0xfff8ec], [13, 0x2f74c0, 0xb8d8ec, 0xfff3dc, 2.75, 0.95, 0.92, 1.08, 0x94a6cc, 0xfffaf0],
  [17, 0x2f70bc, 0xdcdccc, 0xffdfae, 2.7, 0.88, 0.95, 1.09, 0x8c98c8, 0xfff4e2], [18.8, 0x3a6ab2, 0xf6c896, 0xffbe70, 3.1, 0.8, 0.98, 1.08, 0x7f8cc8, 0xfff0d8],
  [19.9, 0x33559f, 0xf0a478, 0xffa05a, 3.3, 0.9, 1.1, 1.06, 0x7484c8, 0xffeedc], [20.8, 0x263a80, 0xc8708e, 0xff7a5c, 1.3, 0.78, 1.06, 1.06, 0x6474c0, 0xffecdc],
  [21.6, 0x122056, 0x5a5aa6, 0x9a9cff, 0.45, 0.72, 1.12, 1.08, 0x5a6cc4, 0xffecd8], [22.6, 0x060f30, 0x1c3164, 0x9db8ff, 0.7, 0.64, 1.12, 1.06, 0x5a74c8, 0xfff0dc], [24, 0x040a22, 0x14264f, 0x9db8ff, 0.75, 0.62, 1.12, 1.06, 0x5f78c8, 0xfff0dc],
].map(([h, a, b, c, s, m, e, sat, lo, hi]) => ({ h, top: new THREE.Color(a), hor: new THREE.Color(b), sun: new THREE.Color(c), s, m, e, sat, lo: new THREE.Color(lo), hi: new THREE.Color(hi) }));
export const grade = { exposure: 1, sat: 1, lo: new THREE.Color(1, 1, 1), hi: new THREE.Color(1, 1, 1) }; // leses av post.js

// Nordlyset er mange tynne lag oppå hverandre. Antall lag følger kvaliteten.
const AURORA = `
  vec3 aurora(vec3 d, float dither){ vec3 a=vec3(0.); float acc=0.; for(int i=0;i<STEPS;i++){ float k=(float(i)+dither)/float(STEPS); vec2 q=d.xz/(d.y+.16)*(.62+k*.62);
      vec2 w=vec2(texture2D(uNoise,q*.05+uT*.0016).r-.5,texture2D(uNoise,q*.05+.4-uT*.0013).g-.5)*2.6; float n=texture2D(uNoise,q*vec2(.045,.075)+w*.09+vec2(uT*.0009,0.)).r;
      float r=pow(1.-min(abs(n-.52)*7.,1.),2.2); r*=.45+.75*texture2D(uNoise,q*vec2(.5,.32)+w*.2+uT*.004).g; acc=mix(acc,r,.55);
      a+=mix(vec3(.08,1.,.48),mix(vec3(.12,.55,1.),vec3(.85,.18,.95),smoothstep(.45,1.,k)),smoothstep(.15,.75,k))*acc*exp(-k*1.9); }
    return a*(5.2/float(STEPS))*smoothstep(.04,.24,d.y); }`;
let sky, sun, hemi, pmrem, envScene, envRT, lastEnv = -99;
export const moonDir = new THREE.Vector3(-0.62, 0.52, 0.45).normalize();
export function initSky() {
  makeNoise();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, defines: { STEPS: 10, LV: 1 }, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uHeaven; ${SKY_U} ${SKY_FN} ${HASH} ${AURORA}
      
      #if STEPS>5
        #define NSTAR 2
        #define SKN(q,a,b) (texture2D(uNoise,q*.035+a).r*.62+texture2D(uNoise,b).g*.38)
      #else
        #define NSTAR 1
        #define SKN(q,a,b) (texture2D(uNoise,q*.035+a).r*.8+.1)
      #endif
      void main(){ vec3 d=normalize(vD); vec3 c=skyG(d); float s=max(dot(d,uSunDir),0.), clear=max(1.-smoothstep(.5,.9,uCover),uHeaven);
        float disc=smoothstep(.99935,.9996,s); vec3 mo=normalize(cross(uSunDir,vec3(0.,1.,0.))); vec2 mp=vec2(dot(d,mo),dot(d,cross(mo,uSunDir)))*34.;
        c+=mix(uSunCol*9.,vec3(1.25,1.3,1.4)*(.62+.5*texture2D(uNoise,mp*.16+.2).r),step(.5,uNight))*mix(disc,smoothstep(.99955,.99965,s),step(.5,uNight))*clear;
        c+=uSunCol*pow(s,900.)*uNight*.5*clear;
        if(uNight>.02&&d.y>.02){
          float a=0.; vec2 sp=d.xz/(1.+d.y)*95.; for(int i=0;i<NSTAR;i++){ vec2 g=floor(sp), f=fract(sp)-.5; float h=h1(g); vec2 o=(vec2(fract(h*91.),fract(h*37.))-.5)*.7; a+=step(.9,h)*smoothstep(.11,.0,length(f-o))*max(.45+.55*sin(uT*(1.+h*4.)+h*90.),0.)*(.4+2.2*fract(h*517.)); sp=sp*1.9+13.; }
          c+=a*uNight*clear*smoothstep(.02,.25,d.y)*vec3(.85,.92,1.);
          #if STEPS>0
            if(uNight>.2) c+=aurora(d,NSTAR>1?h1(gl_FragCoord.xy):.5)*uNight*uNight*mix(1.-uCover*.93,1.35,uHeaven)*1.15;
          #endif
        }
        if(d.y>.01){ vec2 q=d.xz/(d.y+.13); float n=SKN(q,uT*.0011,q*.11-uT*.0007), lo=mix(mix(.62,.26,uCover),.8,uHeaven), cl=smoothstep(lo,lo+.2,n);
          float n2=SKN((q+uSunDir.xz*.9),uT*.0011,(q+uSunDir.xz*.35)*.11-uT*.0007), sh=clamp((n-n2)*2.6+.5-cl*.12,0.,1.);
          vec3 dark=mix(uTop,uHor,.5)*mix(.82,1.1,uNight), lt=mix(uHor*.6+vec3(.42)*(1.-uNight),uSunCol*(1.-uNight*.8),.55)*mix(1.12,.5,uNight); vec3 cc=mix(dark,lt,sh)+uSunCol*pow(s,8.)*(1.-cl)*.9*(1.-uNight);
          cc=mix(cc,uHor*.8+vec3(.1)*(1.-uNight),uCover*.75-.2*uCover*sh); c=mix(c,cc,cl*smoothstep(.01,.2,d.y)*mix(.85,.6,uNight*(1.-uCover))); }
        gl_FragColor=vec4(max(c,0.),1.); }`,
  });
  const geo = new THREE.SphereGeometry(10, 32, 20);
  sky = new THREE.Mesh(geo, mat); sky.frustumCulled = false; sky.renderOrder = 10; sky.userData.mirror = true; // tegnes etter byen, så skjulte piksler slipper nordlyset
  G.scene.add(sky);
  const plain = mat.clone(); plain.uniforms = skyUniforms; plain.defines.STEPS = 0; envScene = new THREE.Scene(); const e = new THREE.Mesh(geo, plain); e.frustumCulled = false; envScene.add(e);
  pmrem = new THREE.PMREMGenerator(G.renderer);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 420; sun.shadow.bias = -0.0005;
  hemi = new THREE.HemisphereLight(0xffffff, 0x556655, 1);
  G.scene.add(sun, sun.target, hemi);
  G.scene.fog = new THREE.Fog(0xffffff, 120, 1700); // bare for å slå på dis i materialene, selve formelen står i shade.js
  G.sun = sun; G.sky = sky;
}
// Kalles når kvaliteten endres.
export function skyQuality(q) {
  for (const m of [sky.material]) if (m.defines.STEPS !== q.aurora) { m.defines.STEPS = q.aurora; m.needsUpdate = true; }
  sun.castShadow = q.shadow > 0; if (q.shadow && sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}

const vr = new THREE.Vector3(), vu = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), fw = new THREE.Vector3(); let span = 0;
export function updateSky(center) {
  const h = G.hour; let i = 0; while (KEYS[i + 1].h < h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h);
  U.top.value.lerpColors(a.top, b.top, t); U.hor.value.lerpColors(a.hor, b.hor, t); U.sunCol.value.lerpColors(a.sun, b.sun, t);
  const night = clamp(h < 12 ? (6.4 - h) / 1.4 : (h - 20.4) / 1.4, 0, 1); U.night.value = night;
  G.night = night; U.lamp.value = clamp(h < 12 ? (7 - h) / 0.8 : (h - 19.3) / 1.3, 0, 1);
  // Hvor mange vinduer som lyser: mest om kvelden, noen få midt på natta
  U.lit.value = h < 5 ? 0.24 : h < 8 ? lerp(0.24, 0.5, (h - 5) / 3) : h < 9.5 ? lerp(0.5, 0.1, (h - 8) / 1.5) : h < 16 ? 0.1 : h < 20 ? lerp(0.1, 0.66, (h - 16) / 4) : h < 22.5 ? 0.66 : lerp(0.66, 0.3, (h - 22.5) / 1.5);
  // Sola flyttes i små hopp, så skyggene står helt i ro mellom hoppene.
  const isDay = h > 5.7 && h < 21.4, ang = ((Math.round(h * 80) / 80 - 6) / 15) * Math.PI, d = U.sunDir.value;
  if (isDay) d.set(Math.cos(ang), Math.sin(ang) * 0.8 + 0.05, 0.42).normalize(); else d.copy(moonDir);
  const swap = smooth(Math.min(Math.abs(h - 5.7), Math.abs(h - 21.4)) / 0.4); // lyset tones ned mens sol og måne bytter plass
  const cv = U.cover.value, cloudy = 1 - smooth((cv - 0.35) / 0.6) * lerp(0.82, 0.5, U.snow.value);
  if (cloudy < 1) { const k = smooth((cv - 0.35) / 0.6) * 0.82; tmpC.setRGB(0.42, 0.48, 0.58).multiplyScalar(lerp(1, 0.09, night)); U.top.value.lerp(tmpC, k * 0.8); tmpC.setRGB(0.6, 0.7, 0.84).multiplyScalar(lerp(1, 0.13, night)); U.hor.value.lerp(tmpC, k * (0.72 - 0.4 * clamp((h - 17.5) / 2, 0, 1) * (1 - night))); }
  const power = lerp(a.s, b.s, t) * cloudy * swap; sun.color.copy(U.sunCol.value); sun.intensity = power; U.sunI.value = power * 0.35;
  grade.exposure = lerp(a.e, b.e, t); grade.sat = lerp(a.sat, b.sat, t) * (1 - 0.12 * (1 - cloudy)); grade.lo.lerpColors(a.lo, b.lo, t); grade.hi.lerpColors(a.hi, b.hi, t);
  { const k = U.snow.value * cv * (1 - night) * clamp((19 - h) / 2, 0, 1); grade.hi.lerp(tmpC.set(0xeaf2ff), k * 0.85); U.sunCol.value.lerp(tmpC.set(0xfff4ec), k * 0.7); sun.color.copy(U.sunCol.value); } // snøvær om dagen er blåhvitt, ikke kremgult
  hemi.color.copy(U.top.value).lerp(tmpC.set(0xffffff), lerp(0.42, 0.12, night)); hemi.groundColor.copy(U.hor.value).multiplyScalar(0.42).lerp(tmpC.setRGB(0.5, 0.55, 0.65).multiplyScalar(1 - night * 0.8), U.snow.value * 0.4);
  hemi.intensity = lerp(a.m, b.m, t) * lerp(1.75, 3.1, night) * lerp(1, 1.22, 1 - cloudy); U.amb.value.copy(hemi.color).multiplyScalar(hemi.intensity * 0.32);
  U.fog.value.copy(U.hor.value).lerp(U.top.value, 0.16 + 0.22 * clamp(1 - Math.abs(h - 20) / 2, 0, 1)); G.scene.fog.color.copy(U.fog.value);
  const w = G.weather; U.dens.value = damp(U.dens.value || 0.0006, w === 'clear' ? 0.00062 : w === 'rain' ? 0.0017 : 0.0016, 0.8, G.dt || 9); U.haze.value = lerp(0.0009, 0.0042, Math.max(clamp(1 - Math.abs(h - 6.6) / 1.8, 0, 1), clamp(1 - Math.abs(h - 20.6) / 2.2, 0, 1) * 0.6, w === 'rain' ? 0.6 : 0));
  U.cloud.value = w === 'clear' ? 0.6 * (1 - night) : 0; U.out.value = G.inside ? 0 : 1;
  if (G.inside) { sun.intensity = 0; hemi.color.set(0xfff4e4); hemi.groundColor.set(0x8a7a6a); hemi.intensity = 0.95; grade.exposure = 0.95; grade.sat = 1.06; grade.lo.set(0x9a94b8); grade.hi.set(0xfff4e2); } else shadowBox(center, d);
  if (Math.abs(h - lastEnv) > 0.35 || !envRT) {
    lastEnv = h; const old = envRT; envRT = pmrem.fromScene(envScene, 0, 0.1, 100);
    G.scene.environment = envRT.texture; G.scene.environmentIntensity = 0.6; if (old) old.dispose();
  }
}
// Skyggekameraet dekker det man ser på, og flyttes hele piksler av gangen i lysets eget rutenett. Da flimrer ingenting.
function shadowBox(center, d) {
  const q = quality(); if (!q.shadow) return; const cam = G.camera.position, high = Math.max(cam.y - 14, 0), S = q.range * (high > 60 ? 2.6 : high > 18 ? 1.7 : 1), c = sun.shadow.camera;
  if (S !== span) { span = S; Object.assign(c, { left: -S, right: S, top: S, bottom: -S }); c.updateProjectionMatrix(); sun.shadow.normalBias = (S * 2.4) / q.shadow; }
  G.camera.getWorldDirection(fw); fw.y = 0; fw.normalize(); const px = (S * 2) / q.shadow; vr.crossVectors(Y, d).normalize(); vu.crossVectors(d, vr);
  const x = center.x + fw.x * S * 0.5, z = center.z + fw.z * S * 0.5, u = Math.round((x * vr.x + z * vr.z) / px) * px, v = Math.round((x * vu.x + z * vu.z) / px) * px, w = x * d.x + z * d.z;
  sun.target.position.set(vr.x * u + vu.x * v + d.x * w, vr.y * u + vu.y * v + d.y * w, vr.z * u + vu.z * v + d.z * w); sun.position.copy(sun.target.position).addScaledVector(d, 200);
}

// ---------- Partikler ----------
const N = 1400; let pts, pi = 0; const P = [];
export function initParticles() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage));
  pts = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; varying float vP; void main(){ c=col; vP=size<0.?1.+mod(position.y*3.4+float(gl_VertexID)*2.4,6.2831):0.; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=abs(size)*projectionMatrix[1][1]*420./max(-m.z,.5); }',
    fragmentShader: 'varying vec4 c; varying float vP; void main(){ if(vP>0.){ if(c.a<=0.) discard; float a=vP-1.; vec2 u=gl_PointCoord-.5; u=vec2(cos(a)*u.x-sin(a)*u.y,sin(a)*u.x+cos(a)*u.y); float f=cos(a*2.+1.); u.y/=max(abs(f),.18); if(abs(u.x)>.32||abs(u.y)>.21) discard; gl_FragColor=vec4(c.rgb*(.62+.38*abs(f)),min(1.,c.a*3.));\n#include <colorspace_fragment>\n return; } float d=length(gl_PointCoord-.5); if(d>.5||c.a<=0.) discard; gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.12,d));\n#include <colorspace_fragment>\n}',
  }));
  pts.frustumCulled = false; G.scene.add(pts);
  for (let i = 0; i < N; i++) P.push({ life: 0 });
}
export function puff(x, y, z, o = {}) {
  const p = P[pi]; pi = (pi + 1) % N; const s = o.spread ?? 1;
  p.x = x; p.y = y; p.z = z;
  p.vx = (o.vx || 0) + (Math.random() - 0.5) * s; p.vy = (o.vy || 0) + (Math.random() - 0.5) * s; p.vz = (o.vz || 0) + (Math.random() - 0.5) * s;
  p.g = o.g ?? 0; p.max = p.life = (o.life || 1) * (0.7 + Math.random() * 0.6); p.s0 = o.size || 0.3; p.s1 = o.size1 ?? p.s0;
  tmpC.set(o.color ?? 0xffffff); p.r = tmpC.r * (o.glow || 1); p.gg = tmpC.g * (o.glow || 1); p.b = tmpC.b * (o.glow || 1); p.a = o.alpha ?? 1; p.papir = o.papir ? -1 : 1;
}
export function updateParticles(dt) {
  const a = pts.geometry.attributes, pos = a.position.array, col = a.col.array, sz = a.size.array;
  for (let i = 0; i < N; i++) {
    const p = P[i]; if (p.life <= 0) { col[i * 4 + 3] = 0; sz[i] = 0; continue; }
    p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const k = clamp(p.life / p.max, 0, 1);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    col[i * 4] = p.r; col[i * 4 + 1] = p.gg; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * k; sz[i] = lerp(p.s1, p.s0, k) * (p.papir || 1);
  }
  a.position.needsUpdate = a.col.needsUpdate = a.size.needsUpdate = true;
}

// ---------- Nedbør (følger kameraet) ----------
let flakes, drops;
export function initWeather() {
  const n = 3600, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 44;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const uni = { uT: U.time, uLamp: U.lamp, uNight: U.night, uAmb: U.amb, amount: { value: 0 } };
  // Snøen virvler, og noen fnugg er store og uskarpe helt foran kameraet.
  flakes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uni,
    vertexShader: `uniform float uT; varying float vA; void main(){ float k=fract(position.x*7.31+position.z*3.7); vec3 q=position; q.y-=uT*mix(1.3,2.8,k); q.x+=sin(uT*.7+position.z*2.)*1.1+uT*.9; q.z+=cos(uT*.5+position.x*2.)*.9;
      q=mod(q-cameraPosition,44.)-22.+cameraPosition; vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; float s=mix(26.,70.,k*k)*projectionMatrix[1][1]*.62/max(-m.z,.4); gl_PointSize=clamp(s,1.6,26.); vA=(s>10.?.42:.9)*smoothstep(22.,14.,length(q-cameraPosition)); }`,
    fragmentShader: 'uniform float amount, uLamp; uniform vec3 uAmb; varying float vA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; vec3 c=mix(vec3(.92,.95,1.),vec3(.62,.66,.78),uLamp); gl_FragColor=vec4(c,smoothstep(.5,.12,d)*vA*amount); }' }));
  flakes.frustumCulled = false; flakes.renderOrder = 12; G.scene.add(flakes);
  // Regnet er korte streker som henger etter kameraets fart.
  const m = 1500, r = new THREE.InstancedBufferGeometry(), o = new Float32Array(m * 3); for (let i = 0; i < m * 3; i++) o[i] = Math.random() * 30; r.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); r.setIndex([0, 1, 2, 0, 2, 3]); r.setAttribute('o', new THREE.InstancedBufferAttribute(o, 3));
  drops = new THREE.Mesh(r, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uni,
    vertexShader: `attribute vec3 o; uniform float uT; varying float vA; void main(){ vec3 v=vec3(-1.6,-24.,.5), q=o+v*uT*(.85+.3*fract(o.x*3.7)); q=mod(q-cameraPosition,30.)-15.+cameraPosition; vec3 d=normalize(v), s=normalize(cross(d,q-cameraPosition)); float D=length(q-cameraPosition);
      q+=s*position.x*(.006+D*.0009)-d*position.y*(.55+.35*fract(o.z*5.)); vA=(1.-position.y)*smoothstep(15.,8.,D)*smoothstep(.8,2.5,D); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: 'uniform float amount, uLamp; varying float vA; void main(){ gl_FragColor=vec4(mix(vec3(.85,.92,1.),vec3(.7,.72,.8),uLamp),vA*.38*amount); }' }));
  drops.frustumCulled = false; drops.renderOrder = 12; G.scene.add(drops);
}
let settled = false;
export function updateWeather() {
  let w = G.settings.weather;
  if (w === 'auto') { const m = new Date().getMonth(); w = m === 11 || m < 2 ? 'snow' : 'clear'; }
  const first = !settled, dt = G.dt || 0; settled = true; if (w !== G.weather) { G.weather = w; if (G.warm > 0 || G.mode !== 'play') settled = false; }
  // Snøen legger seg gradvis, gatene tørker sakte, og skyene kommer sigende. Ved oppstart er alt på plass med en gang.
  const to = (u, v, k) => { u.value = first || !settled || G.warm > 0 ? v : damp(u.value, v, k, dt); if (Math.abs(u.value - v) < 0.004) u.value = v; };
  to(U.snow, w === 'snow' ? 1 : 0, w === 'snow' ? 0.09 : 0.16); to(U.wet, w === 'rain' ? 1 : 0, w === 'rain' ? 0.35 : 0.05); to(U.cover, w === 'clear' ? 0.3 : w === 'rain' ? 1 : 0.78, 0.3); to(U.wind, w === 'clear' ? 1 : 1.7, 0.4); to(U.wave, w === 'clear' ? 0.8 : 1.35, 0.3);
  const n = quality().fall; flakes.visible = w === 'snow' && !G.inside; drops.visible = w === 'rain' && !G.inside; flakes.geometry.setDrawRange(0, n); drops.geometry.instanceCount = Math.round(n * 0.42); flakes.material.uniforms.amount.value = 1;
}
