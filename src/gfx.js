import * as THREE from 'three';
import { G, clamp, lerp } from './util.js';

// Uniforms som deles av alle materialer.
export const U = {
  time: { value: 0 }, snow: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
  sunCol: { value: new THREE.Color() }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
  fog: { value: new THREE.Color() }, night: { value: 0 },
};

// Legger snø på flater som peker opp.
export function snowy(mat, amount = 1) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSnow = U.snow;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWN = mat3(modelMatrix) * wn0;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN; uniform float uSnow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.67,.75), uSnow * ${amount.toFixed(2)} * smoothstep(.3,.75,normalize(vWN).y));`);
  };
  mat.customProgramCacheKey = () => 'snow' + amount;
  return mat;
}

// Samler mange enkle former i én geometri, slik at hele byen blir få tegnekall.
const tmpC = new THREE.Color();
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, col, uv = [0, 0, 1, 1]) {
    const k = this.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c, ...d);
    tmpC.set(col);
    for (let j = 0; j < 4; j++) { this.n.push(nx, ny, nz); this.c.push(tmpC.r, tmpC.g, tmpC.b); }
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, col) { this.quad(a, b, c, c, col); this.i.length -= 3; }
  // uv = [meter per flis i bredden, meter per flis i høyden]
  box(x, y, z, w, h, d, col, o = {}) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h, s = o.uv;
    const uw = s ? [0, 0, Math.max(1, Math.round((w / s[0]) * 4)) / 4, Math.max(1, Math.round((h / s[1]) * 4)) / 4] : undefined;
    const ud = s ? [0, 0, Math.max(1, Math.round((d / s[0]) * 4)) / 4, uw[3]] : undefined;
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], col, uw);
    this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], col, uw);
    this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], col, ud);
    this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], col, ud);
    if (!o.noTop) this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e], o.top ?? col);
    if (o.bottom) this.quad([a, y, e], [b, y, e], [b, y, f], [a, y, f], col);
  }
  // Saltak. axis 'x' eller 'z' er møneretningen. wall er fargen på gavlen.
  gable(x, y, z, w, h, d, col, axis = 'x', wall = col, over = 0.5) {
    const P = (l, up, s) => (axis === 'x' ? [x + l, y + up, z + s] : [x + s, y + up, z - l]);
    const L = (axis === 'x' ? w : d) / 2, S = (axis === 'x' ? d : w) / 2, k = h / S, o = over, Lo = L + o, dn = -o * k;
    this.quad(P(-Lo, dn, S + o), P(Lo, dn, S + o), P(Lo, h, 0), P(-Lo, h, 0), col);
    this.quad(P(Lo, dn, -S - o), P(-Lo, dn, -S - o), P(-Lo, h, 0), P(Lo, h, 0), col);
    this.quad(P(Lo, dn - 0.02, S + o), P(-Lo, dn - 0.02, S + o), P(-Lo, h - 0.02, 0), P(Lo, h - 0.02, 0), col);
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
// time, topp, horisont, sol, solstyrke, bakgrunnslys
const KEYS = [
  [0, 0x050a1c, 0x14203f, 0x8fb0ff, 0.7, 1.0], [4.5, 0x0a1430, 0x33406b, 0x8fb0ff, 0.65, 1.0],
  [6.3, 0x3a5fa8, 0xffb08a, 0xffb27a, 1.6, 0.9], [8.5, 0x3f86d8, 0xcfe4f2, 0xfff0d8, 2.8, 1.25],
  [13, 0x2f7bd6, 0xc4def0, 0xfff8ea, 3.2, 1.35], [17.5, 0x3a78cf, 0xf5d5b0, 0xffdca8, 2.8, 1.25],
  [19.6, 0x4a4f9e, 0xff9a62, 0xff9a55, 2.6, 1.1], [20.7, 0x3b2a72, 0xff6f91, 0xff6a5a, 1.7, 0.95],
  [21.8, 0x141a44, 0x8a4a8e, 0x9a8cff, 0.7, 1.15], [23, 0x070d24, 0x1a2549, 0x8fb0ff, 0.7, 1.0], [24, 0x050a1c, 0x14203f, 0x8fb0ff, 0.7, 1.0],
].map(([h, a, b, c, s, m]) => ({ h, top: new THREE.Color(a), hor: new THREE.Color(b), sun: new THREE.Color(c), s, m }));

const SKY_FN = `
  uniform float time, night; uniform vec3 sunDir, sunCol, top, hor;
  float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=0.,s=.5; for(int i=0;i<4;i++){ a+=s*vn(p); p=p*2.03+7.1; s*=.5; } return a; }
  vec3 grad(vec3 d){ float y=max(d.y,0.); return mix(hor, top, pow(smoothstep(0.,.62,y),.62)); }`;

let sky, sun, hemi, pmrem, envScene, envRT, lastEnv = -99;
export function initSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time: U.time, night: U.night, sunDir: U.sunDir, sunCol: U.sunCol, top: U.top, hor: U.hor },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; ${SKY_FN}
      void main(){ vec3 d=normalize(vD); vec3 c=grad(d); float s=max(dot(d,sunDir),0.);
        c+=sunCol*(pow(s,6.)*.18+pow(s,60.)*.35)*(1.-night*.7);
        c+=sunCol*smoothstep(.9992,.9996,s)*mix(9.,3.,night);
        if(d.y>.015){ vec2 q=d.xz/(d.y+.12);
          float cl=smoothstep(.48,.8,fbm(q*.9+time*.006)); float fade=smoothstep(.015,.22,d.y);
          vec3 cc=mix(mix(hor,vec3(1.),.35)+sunCol*.25*pow(s,2.), top*1.6+.02, night*.8);
          c=mix(c,cc,cl*fade*mix(.75,.35,night));
          float st=step(.9965,h2(floor(d.xz/(d.y+.4)*170.))); c+=st*night*(1.-cl)*fade*.8;
          float w=fbm(vec2(q.x*1.4+time*.03, time*.02)); float band=exp(-pow((d.z+.55+w*.55-.3)*5.,2.));
          float ray=.55+.45*vn(vec2(q.x*14.+time*.5,time*.2));
          c+=mix(vec3(.1,1.,.5),vec3(.6,.2,1.),smoothstep(.25,.75,d.y))*band*ray*night*smoothstep(.05,.3,d.y)*.55; }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geo = new THREE.SphereGeometry(10, 32, 20);
  sky = new THREE.Mesh(geo, mat); sky.frustumCulled = false; sky.renderOrder = -10;
  G.scene.add(sky);
  envScene = new THREE.Scene(); const e = new THREE.Mesh(geo, mat); e.frustumCulled = false; envScene.add(e);
  pmrem = new THREE.PMREMGenerator(G.renderer);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 420 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  hemi = new THREE.HemisphereLight(0xffffff, 0x556655, 1);
  G.scene.add(sun, sun.target, hemi);
  G.scene.fog = new THREE.Fog(0xffffff, 120, 1700);
  G.sun = sun;
}

export function updateSky(center) {
  const h = G.hour; let i = 0; while (KEYS[i + 1].h < h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h);
  U.top.value.lerpColors(a.top, b.top, t); U.hor.value.lerpColors(a.hor, b.hor, t); U.sunCol.value.lerpColors(a.sun, b.sun, t);
  const night = clamp(h < 12 ? (6.4 - h) / 1.4 : (h - 20.4) / 1.4, 0, 1); U.night.value = night;
  G.night = night;
  const isDay = h > 5.7 && h < 21.4;
  const ang = ((h - 6) / 15) * Math.PI;
  const d = U.sunDir.value;
  if (isDay) d.set(Math.cos(ang), Math.sin(ang) * 0.85 + 0.06, 0.42); else d.set(-0.45, 0.75, 0.5);
  d.normalize();
  const cloudy = G.weather === 'rain' ? 0.45 : G.weather === 'snow' ? 0.7 : 1;
  if (cloudy < 1) { tmpC.setRGB(0.55, 0.6, 0.68).multiplyScalar(1 - night * 0.85); U.top.value.lerp(tmpC, 1 - cloudy); U.hor.value.lerp(tmpC, (1 - cloudy) * 0.7); }
  sun.color.copy(U.sunCol.value); sun.intensity = lerp(a.s, b.s, t) * cloudy;
  // Snapper skyggekameraet til hele piksler, ellers flimrer skyggene.
  const s = 150 / 2048; sun.target.position.set(Math.round(center.x / s) * s, 0, Math.round(center.z / s) * s);
  sun.position.copy(sun.target.position).addScaledVector(d, 200);
  hemi.color.copy(U.top.value).lerp(tmpC.set(0xffffff), 0.45); hemi.groundColor.copy(U.hor.value).multiplyScalar(0.45);
  hemi.intensity = lerp(a.m, b.m, t) * 1.9;
  U.fog.value.copy(U.hor.value).lerp(U.top.value, 0.18); G.scene.fog.color.copy(U.fog.value);
  G.scene.fog.far = G.weather === 'clear' ? 1900 : 900;
  if (G.inside) { sun.intensity = 0; hemi.color.set(0xfff4e4); hemi.groundColor.set(0x8a7a6a); hemi.intensity = 0.95; }
  if (Math.abs(h - lastEnv) > 0.35 || !envRT) {
    lastEnv = h; const old = envRT; envRT = pmrem.fromScene(envScene, 0, 0.1, 100);
    G.scene.environment = envRT.texture; G.scene.environmentIntensity = 0.55; if (old) old.dispose();
  }
}

export function makeWater() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { time: U.time, night: U.night, sunDir: U.sunDir, sunCol: U.sunCol, top: U.top, hor: U.hor, fogC: U.fog },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform vec3 fogC; ${SKY_FN}
      void main(){ vec3 v=vW-cameraPosition; float D=length(v); v/=D; float t=time;
        vec2 p=vW.xz; float amp=.16/(1.+D*.006);
        vec2 g=vec2(vn(p*.35+t*.5)-.5+vn(p*1.1-t*.7)-.5, vn(p*.35+40.-t*.45)-.5+vn(p*1.1+90.+t*.6)-.5);
        vec3 n=normalize(vec3(g.x*amp*2.,1.,g.y*amp*2.));
        vec3 r=reflect(v,n); r.y=abs(r.y); float f=.04+.96*pow(1.-max(dot(-v,n),0.),5.);
        vec3 deep=mix(vec3(.012,.10,.14),vec3(.004,.012,.03),night)+hor*.05;
        vec3 c=mix(deep,grad(r),clamp(f+.12,0.,1.));
        c+=sunCol*pow(max(dot(r,sunDir),0.),220.)*mix(3.5,1.2,night);
        c=mix(c,fogC,smoothstep(200.,2200.,D)*.85);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.position.y = -0.9; return m;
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
    vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; void main(){ c=col; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*projectionMatrix[1][1]*420./max(-m.z,.5); }',
    fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5); if(d>.5||c.a<=0.) discard; gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.12,d));\n#include <colorspace_fragment>\n}',
  }));
  pts.frustumCulled = false; G.scene.add(pts);
  for (let i = 0; i < N; i++) P.push({ life: 0 });
}
export function puff(x, y, z, o = {}) {
  const p = P[pi]; pi = (pi + 1) % N; const s = o.spread ?? 1;
  p.x = x; p.y = y; p.z = z;
  p.vx = (o.vx || 0) + (Math.random() - 0.5) * s; p.vy = (o.vy || 0) + (Math.random() - 0.5) * s; p.vz = (o.vz || 0) + (Math.random() - 0.5) * s;
  p.g = o.g ?? 0; p.max = p.life = (o.life || 1) * (0.7 + Math.random() * 0.6); p.s0 = o.size || 0.3; p.s1 = o.size1 ?? p.s0;
  tmpC.set(o.color ?? 0xffffff); p.r = tmpC.r * (o.glow || 1); p.gg = tmpC.g * (o.glow || 1); p.b = tmpC.b * (o.glow || 1); p.a = o.alpha ?? 1;
}
export function updateParticles(dt) {
  const a = pts.geometry.attributes, pos = a.position.array, col = a.col.array, sz = a.size.array;
  for (let i = 0; i < N; i++) {
    const p = P[i]; if (p.life <= 0) { col[i * 4 + 3] = 0; sz[i] = 0; continue; }
    p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const k = clamp(p.life / p.max, 0, 1);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    col[i * 4] = p.r; col[i * 4 + 1] = p.gg; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * k; sz[i] = lerp(p.s1, p.s0, k);
  }
  a.position.needsUpdate = a.col.needsUpdate = a.size.needsUpdate = true;
}

// ---------- Nedbør (følger kameraet) ----------
let fall;
export function initWeather() {
  const n = 2600, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 50;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  fall = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: U.time, rain: { value: 0 }, bright: { value: 1 } },
    vertexShader: `uniform float time, rain; void main(){ vec3 q=position; q.y-=time*mix(2.4,26.,rain); q.x+=mix(sin(time*.6+position.z)*1.4,time*2.,rain);
      q=mod(q-cameraPosition,50.)-25.+cameraPosition; vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(mix(60.,75.,rain)/max(-m.z,1.),1.5,14.); }`,
    fragmentShader: 'uniform float rain, bright; void main(){ vec2 c=gl_PointCoord-.5; if(rain>.5){ if(abs(c.x)>.06) discard; gl_FragColor=vec4(vec3(.75,.83,.95)*bright,.35);} else { float d=length(c); if(d>.5) discard; gl_FragColor=vec4(vec3(bright),smoothstep(.5,.1,d)*.85);} }',
  }));
  fall.frustumCulled = false; G.scene.add(fall);
}
export function updateWeather() {
  let w = G.settings.weather;
  if (w === 'auto') { const m = new Date().getMonth(); w = m === 11 || m < 2 ? 'snow' : 'clear'; }
  G.weather = w; U.snow.value = w === 'snow' ? 1 : 0;
  fall.visible = w !== 'clear' && !G.inside; fall.material.uniforms.rain.value = w === 'rain' ? 1 : 0;
  fall.material.uniforms.bright.value = 1 - (G.night || 0) * 0.45;
}
