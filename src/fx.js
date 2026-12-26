// Lys og luft som legges oppå byen: glorier, lyskjegler, piperøyk, spor i snøen, tåkebanker og lysstråler i rommene.
// Hver ting er ett tegnekall. Hvor mye som tegnes, står i QUALITY i shade.js.
import * as THREE from 'three';
import { G, rand, clamp, TAU } from './util.js';
import { U, SKY_U, SKY_FN, FOG_FN, skyUniforms, quality } from './shade.js';
import { puff } from './gfx.js';
import { halos, chimneys, groundH, WATER, INSIDE_X } from './world.js';
import { fires } from './winter.js';
import { updateWater, water, waterQuality } from './water.js';
import { initLife, updateLife, lifeQuality } from './life.js';
import { rooms } from './interior.js';

G.fjord = water; // krok for mirakler: vannstand og delt vann, se water.js
const col = new THREE.Color(), ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const add = (m, order = 8, mirror = 0) => { m.frustumCulled = false; m.renderOrder = order; if (mirror) m.userData.mirror = mirror; G.scene.add(m); return m; };
const inst = (geo, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const k in attrs) { const [size, arr] = attrs[k]; g.setAttribute(k, new THREE.InstancedBufferAttribute(arr || new Float32Array(n * size), size).setUsage(arr ? THREE.StaticDrawUsage : THREE.DynamicDrawUsage)); } g.instanceCount = n; return g; };
const push = (a, n) => { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };

// ---------- Glorier ----------
const PX = { value: 300 }; // halve høyden på bildet i piksler
const HALO_V = `attribute vec4 at; attribute vec4 co; uniform float uT, uLamp, uHaze, uWet, uSnow, uPx; varying vec3 vC; varying float vK; void main(){ vec4 m=viewMatrix*vec4(at.xyz,1.); float D=-m.z; gl_Position=projectionMatrix*m; float s=at.w*(1.+uHaze*60.+.35*uWet+.25*uSnow); gl_PointSize=clamp(s*projectionMatrix[1][1]*uPx/max(D,.5),0.,CAP);
  float tw=co.w>0.?1.-co.w+co.w*2.*(.5+.5*sin(uT*(2.+fract(at.x*3.1+at.z*7.3)*4.)+at.x*9.+at.y*5.)):1.; vC=co.rgb*tw; vK=uLamp*smoothstep(700.,380.,D)*smoothstep(.4,3.,D); if(gl_PointSize<1.5){ vK*=gl_PointSize/1.5; gl_PointSize=1.5; } if(vK<.01) gl_Position=vec4(2.,2.,2.,1.); }`;
const HALO_F = 'varying vec3 vC; varying float vK; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float a=1.-d; gl_FragColor=vec4(vC*(a*a*a*.5+smoothstep(.2,.0,d)*.55)*vK,1.); }';
let haloM, dyn, dynN = 0; const DYN = 260;
export const light = (x, y, z, s, c, k = 1) => { if (dynN >= DYN) return; const a = dyn.geometry.attributes; a.at.array.set([x, y, z, s], dynN * 4); col.set(c); a.co.array.set([col.r * k, col.g * k, col.b * k, 0], dynN * 4); dynN++; };
function initHalos() {
  const n = halos.length, at = new Float32Array(n * 4), co = new Float32Array(n * 4); halos.forEach(([x, y, z, s, c, tw], i) => { at.set([x, y, z, s], i * 4); col.set(c); co.set([col.r, col.g, col.b, tw], i * 4); });
  const mk = (a, b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', a); g.setAttribute('at', a); g.setAttribute('co', b); return new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { ...skyUniforms, uPx: PX }, defines: { CAP: '220.' }, vertexShader: HALO_V, fragmentShader: HALO_F })); };
  haloM = add(mk(new THREE.BufferAttribute(at, 4), new THREE.BufferAttribute(co, 4)), 9, 1); dyn = add(mk(new THREE.BufferAttribute(new Float32Array(DYN * 4), 4).setUsage(THREE.DynamicDrawUsage), new THREE.BufferAttribute(new Float32Array(DYN * 4), 4).setUsage(THREE.DynamicDrawUsage)), 9, 1);
}
export function haloSize(h) { PX.value = h / 2; const cap = quality().lv ? '220.' : '56.'; for (const m of [haloM, dyn]) if (m.material.defines.CAP !== cap) { m.material.defines.CAP = cap; m.material.needsUpdate = true; } }

// ---------- Billys: kjegler i lufta og lys på veien ----------
let cones, beams; const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), MAXC = 48;
function initBeams() {
  const c = new THREE.CylinderGeometry(1.55, 0.1, 9, 14, 1, true); c.rotateX(Math.PI / 2); c.translate(0, -0.12, 4.5);
  cones = add(new THREE.InstancedMesh(c, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: skyUniforms, vertexShader: 'varying float vL; varying vec3 vN, vV; void main(){ vL=position.z/9.; vec4 m=viewMatrix*instanceMatrix*vec4(position,1.); vN=mat3(viewMatrix)*mat3(instanceMatrix)*normal; vV=m.xyz; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'varying float vL; varying vec3 vN, vV; uniform float uLamp, uHaze, uWet, uSnow; void main(){ float f=abs(dot(normalize(vN),normalize(vV))), a=pow(max(1.-vL,0.),2.2)*f*f*smoothstep(.6,3.,-vV.z); gl_FragColor=vec4(vec3(1.,.86,.62)*a*uLamp*(.10+uHaze*14.+.10*max(uWet,uSnow*.8)),1.); }' }), MAXC * 2), 8, 2);
  const p = new THREE.PlaneGeometry(9, 15, 1, 6); p.rotateX(-Math.PI / 2); p.translate(0, 0, 8.4);
  beams = add(new THREE.InstancedMesh(p, new THREE.ShaderMaterial({ ...ADD, polygonOffset: true, polygonOffsetFactor: -4, uniforms: skyUniforms, vertexShader: 'varying vec2 vP; varying float vR; void main(){ vP=vec2(position.x,position.z-.9); vR=instanceMatrix[1].y; vec4 w=instanceMatrix*vec4(position.x,0.,position.z,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec2 vP; uniform float uLamp; void main(){ float z=vP.y/15.; float w=.7+z*3.6; float a=0.; for(int i=0;i<2;i++){ float x=vP.x+(float(i)*2.-1.)*(.62+z*.4); a+=exp(-x*x/(w*.55)); } a*=smoothstep(0.,.1,z)*pow(max(1.-z,0.),1.6); gl_FragColor=vec4(vec3(1.,.84,.6)*a*uLamp*.34,1.); }' }), MAXC), 3);
}
function updateBeams() {
  let n = 0; const k = U.lamp.value, L = quality(); if (k > 0.05 && !G.inside) for (const c of G.cars) {
    if (c.gone || (!c.driver && !c.rail)) continue; const T = c.T, s = Math.sin(c.h), q = Math.cos(c.h), dx = c.x - G.camera.position.x, dz = c.z - G.camera.position.z, D = dx * dx + dz * dz; if (D > 48400) continue; const K = c.g.scale.x, f = (T.L / 2) * K, y = c.y + (T.lampY || Math.max(0.5, T.hood - 0.22)) * K, w = (T.W / 2 - 0.3) * K;
    if (!c.rear) { for (const e of [-1, 1]) light(c.x + s * (f + 0.05) + q * w * e, y, c.z + q * (f + 0.05) - s * w * e, 1.7, 0xffe2b0, 0.8); if (n < MAXC && D < 14400) { E.set(c.pitch + 0.05, c.h, 0); Q.setFromEuler(E); const mot = clamp((-(dx * s + dz * q) / Math.sqrt(D + 0.1) - 0.45) / 0.4, 0, 1); S.setScalar(mot > 0.98 ? 1e-4 : 1); S.x *= 1 - mot * 0.7; S.y *= 1 - mot * 0.7; /* sett forfra ville kjeglene ligget som et slør over bilen */ for (const e of [-1, 1]) { P.set(c.x + s * f + q * w * e, y, c.z + q * f - s * w * e); cones.setMatrixAt(n * 2 + (e > 0 ? 1 : 0), M.compose(P, Q, S)); } S.set(1, 1, 1); const g0 = groundH(c.x + s * 14, c.z + q * 14), g1 = groundH(c.x + s * 3, c.z + q * 3); E.set(-Math.atan2(g0 - g1, 11), c.h, 0); Q.setFromEuler(E); beams.setMatrixAt(n, M.compose(P.set(c.x + s * (f - 1), Math.max(g1, 0) + 0.06, c.z + q * (f - 1)), Q, S)); n++; } }
    if (!c.front) { const b = c.brk > 0.1 || c.hand ? 1.5 : 0.55; for (const e of [-1, 1]) light(c.x - s * f + q * w * e, c.y + (T.lampY || T.belt - 0.2) * K, c.z - q * f - s * w * e, 1.2, 0xff2a20, b); } }
  cones.count = L.cones ? n * 2 : 0; beams.count = n; cones.visible = cones.count > 0; beams.visible = n > 0; push(cones.instanceMatrix, cones.count); push(beams.instanceMatrix, n);
}

// ---------- Piperøyk ----------
let smoke;
function initSmoke() {
  const per = 7, n = chimneys.length * per * 3, o = new Float32Array(n * 4); let i = 0; for (let l = 0; l < 3; l++) for (const [x, y, z] of chimneys) for (let k = 0; k < per; k++) o.set([x, y, z, (k + l / 3) / per], i++ * 4); // annenhver kvalitet tar et lag til
  const g = inst(new THREE.PlaneGeometry(1, 1), n, { o: [4, o] }); smoke = add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: skyUniforms,
    vertexShader: `attribute vec4 o; uniform float uT, uWind; varying vec2 vQ; varying float vA; varying vec3 vW; void main(){ float a=fract(uT*.085+o.w+fract(o.x*.137+o.z*.071)); vec3 p=o.xyz+vec3(uWind*(a*a*5.5+sin(uT*.4+a*6.+o.x)*a*.8),a*6.5+.1,uWind*a*a*2.2); float s=.5+a*3.4, r=a*2.+o.w*9.; vec4 m=viewMatrix*vec4(p,1.); vec2 q=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy; m.xy+=q*s; vQ=uv; vA=smoothstep(0.,.08,a)*pow(max(1.-a,0.),1.5)*.42*smoothstep(260.,140.,-m.z)*step(.35,fract(o.x*.317+o.z*.731)); vW=p; gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vQ; varying float vA; varying vec3 vW; uniform float uSunI, uLamp; uniform vec3 uAmb; ${SKY_U} ${SKY_FN} ${FOG_FN} void main(){ float d=length(vQ-.5)*2.; float n=texture2D(uNoise,vQ*.35+vW.xz*.01).g; float a=smoothstep(1.,.15,d+n*.5-.2)*vA; if(a<.004) discard; vec3 c=(uAmb*1.15+uSunCol*uSunI*.55)*vec3(.88,.9,.95)+vec3(.05,.03,.02)*uLamp; gl_FragColor=vec4(air(c,vW),a); }` })), 7); smoke.userData.layer = chimneys.length * per;
}

// ---------- Spor i snøen og sanda ----------
let tracks, tp = 0, lastTrack = -99; const TR = 1400, lay = (x, z, h, w, l, type) => { const y = groundH(x, z), e = 0.35, pit = Math.atan2(groundH(x - Math.sin(h) * e, z - Math.cos(h) * e) - groundH(x + Math.sin(h) * e, z + Math.cos(h) * e), 2 * e); if (y < WATER + 0.1) return; const n = quality().tracks; tp = (tp + 1) % n; E.set(Math.abs(pit) < 0.6 ? pit : 0, h, 0); Q.setFromEuler(E); tracks.setMatrixAt(tp, M.compose(P.set(x, y + 0.034 + (tp % 7) * 0.0006, z), Q, S.set(w, 1, l))); S.set(1, 1, 1); tracks.instanceMatrix.addUpdateRange(tp * 16, 16); tracks.instanceMatrix.needsUpdate = true; const a = tracks.geometry.attributes.born; a.array[tp * 2] = lastTrack = G.t; a.array[tp * 2 + 1] = type; a.addUpdateRange(tp * 2, 2); a.needsUpdate = true; };
function initTracks() {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.setAttribute('born', new THREE.InstancedBufferAttribute(new Float32Array(TR * 2).fill(-999), 2).setUsage(THREE.DynamicDrawUsage));
  tracks = add(new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: skyUniforms, vertexShader: 'attribute vec2 born; uniform float uT; varying vec2 vQ; varying float vA, vK; void main(){ vQ=uv; vK=born.y; vA=1.-smoothstep(28.,60.,uT-born.x); vec4 m=viewMatrix*instanceMatrix*vec4(position,1.); vA*=smoothstep(75.,45.,-m.z); gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*m; }',
    fragmentShader: 'varying vec2 vQ; varying float vA, vK; uniform float uSnow; uniform vec3 uAmb; void main(){ vec2 q=vQ-.5; float a; if(vK<.5||vK>1.5){ float h=length(q*vec2(2.6,2.6)-vec2(0.,.22)), t=length(q*vec2(2.1,1.7)+vec2(0.,.22)); a=max(smoothstep(.5,.36,h),smoothstep(.55,.4,t)); } else { a=smoothstep(.5,.34,abs(q.x))*(.72+.28*step(.5,fract(vQ.y*5.+abs(q.x)*1.6))); } bool sand=vK>1.5; vec3 c=sand?vec3(.34,.25,.14)*(uAmb*1.6+.02):vec3(.30,.37,.50)*(uAmb*1.5+.015); gl_FragColor=vec4(c,a*vA*(sand?.5:.62*uSnow)); }' }), TR), 2); tracks.count = TR;
}
function updateTracks(dt) {
  const c = G.camera.position, snow = U.snow.value > 0.4; if (G.inside) return; const beach = (z) => z > 298 && z < 325;
  for (const p of G.people) { if (p.car || p.hidden || !p.grounded || p.y < -1.2) continue; const sand = beach(p.z); if (!snow && !sand) continue; const dx = p.x - (p.trx ?? 1e5), dz = p.z - p.trz, d = dx * dx + dz * dz; if (d < 0.36) continue; if (Math.abs(p.x - c.x) > 32 || Math.abs(p.z - c.z) > 32) { p.trx = p.x; p.trz = p.z; continue; } p.trx = p.x; p.trz = p.z; if (d > 9) continue; const h = Math.atan2(dx, dz), s = (p.trs = -(p.trs || 1)) * 0.11; lay(p.x + Math.cos(h) * s, p.z - Math.sin(h) * s, h, 0.17, 0.34, snow ? 0 : 2); }
  for (const q of G.cars) { if (!q.grounded || q.rail) continue; const v = Math.abs(q.f || 0); if (v < 0.6 || Math.abs(q.x - c.x) > 48 || Math.abs(q.z - c.z) > 48) { q.trx = q.x; q.trz = q.z; continue; }
    const s = Math.sin(q.h), k = Math.cos(q.h), pl = q.driver === 'player'; if (pl && v > 9 && (U.wet.value > 0.3 || snow) && Math.random() < dt * v * 1.3) for (const e of [-1, 1]) puff(q.x - s * q.T.wb + k * e * 0.8, q.y + 0.15, q.z - k * q.T.wb - s * e * 0.8, { color: snow ? 0xe8f0ff : 0xb8c4d4, alpha: snow ? 0.32 : 0.2, spread: 1.6, vy: 1 + v * 0.05, vx: q.vx * 0.35, vz: q.vz * 0.35, g: 3, life: 0.7, size: 0.35, size1: 1.3 });
    if (!snow && !beach(q.z)) continue; const dx = q.x - (q.trx ?? q.x), dz = q.z - (q.trz ?? q.z), d = Math.hypot(dx, dz); if (d < 1.1 && q.trx !== undefined) continue; q.trx = q.x; q.trz = q.z; if (d > 4 || d < 0.2) continue; const h = Math.atan2(dx, dz); for (const e of [-1, 1]) lay(q.x - s * q.T.wb + k * e * (q.T.W / 2 - 0.16) - dx / 2, q.z - k * q.T.wb - s * e * (q.T.W / 2 - 0.16) - dz / 2, h, 0.24, d * 1.04, snow ? 1 : 2); }
}

// ---------- Tåkebanker over fjorden (høy og ultra) ----------
let banks;
function initBanks() {
  const n = 34, o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = 360 + ((i * 97) % 300); o.set([Math.sin(a) * r, 2.5 + ((i * 31) % 9), Math.cos(a) * r - 40, (i * 0.37) % 1], i * 4); }
  banks = add(new THREE.Mesh(inst(new THREE.PlaneGeometry(1, 1), n, { o: [4, o] }), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: skyUniforms, vertexShader: 'attribute vec4 o; uniform float uT; varying vec2 vQ; varying float vD, vS; varying vec3 vW; void main(){ float a=uT*.0035+o.w*.6; vec3 c=vec3(o.x*cos(a)-o.z*sin(a),o.y,o.x*sin(a)+o.z*cos(a)); vec3 v=c-cameraPosition; v.y=0.; vD=length(v); vec3 r=normalize(vec3(v.z,0.,-v.x)); vW=c+r*position.x*(150.+o.w*120.)+vec3(0.,position.y*(15.+o.w*14.),0.); vQ=uv; vS=o.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: 'varying vec2 vQ; varying float vD, vS; varying vec3 vW; uniform float uHaze, uCloud, uSunI; uniform vec3 uFog, uAmb; ' + `${SKY_U}` + ' void main(){ vec2 q=vQ*2.-1.; float n=texture2D(uNoise,vQ*vec2(.5,.16)+vS*3.+uT*.003).r*.6+texture2D(uNoise,vQ*vec2(1.3,.4)-uT*.004+vS).g*.4; float a=smoothstep(.36,.72,n)*(1.-smoothstep(.35,1.,abs(q.x)))*(1.-smoothstep(.1,1.,abs(q.y)))*smoothstep(30.,170.,vD)*smoothstep(1400.,700.,vD); a*=clamp(uHaze*110.,.12,.55); if(a<.004) discard; float s=max(dot(normalize(vW-cameraPosition),uSunDir),0.); gl_FragColor=vec4(uFog*1.02+uAmb*.12+uSunCol*uSunI*pow(s,6.)*.5,a); }' })), 7);
}

// ---------- Lysstråler inn gjennom vinduene ----------
// Bygges én gang per rom ut fra vinduslista fra roomkit.js. Kirkens glassmalerier gir farger på strålene og på gulvet.
const shafts = {}; let shaftMat, dust, shown = null;
function initShafts() {
  shaftMat = new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { ...skyUniforms, power: { value: 1 }, tone: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'attribute vec3 color; attribute vec3 q; varying vec3 vC, vQ, vW; void main(){ vC=color; vQ=q; vW=position; vec4 w=modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec3 vC, vQ, vW; uniform float power, uT; uniform vec3 tone; uniform sampler2D uNoise; void main(){ float a; if(vQ.z>.5) a=smoothstep(0.,.12,vQ.x)*smoothstep(1.,.88,vQ.x)*smoothstep(0.,.06,vQ.y)*smoothstep(1.,.94,vQ.y)*2.2; else { float n=texture2D(uNoise,vec2(vQ.y*.5+vW.z*.03,vQ.x*.12+uT*.004)).g; a=smoothstep(0.,.1,vQ.y)*smoothstep(1.,.9,vQ.y)*pow(max(1.-vQ.x,0.),1.15)*(.35+1.1*n)*.42; } gl_FragColor=vec4(vC*tone*a*power*.16*(vQ.z>.5?1.:smoothstep(.5,7.,distance(vW,cameraPosition))),1.); }' });
  const n = 220, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  dust = add(new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { ...skyUniforms, box: { value: new THREE.Vector4() }, power: shaftMat.uniforms.power, tone: shaftMat.uniforms.tone }, vertexShader: 'uniform vec4 box; uniform float uT; varying float vA; void main(){ vec3 q=position; q.x=fract(q.x+uT*.003+sin(uT*.1+q.y*9.)*.01); q.y=fract(q.y-uT*.004); vec3 w=vec3(box.x+(q.x-.5)*box.y,q.y*box.z*.8+.2,(q.z-.5)*box.w); vec4 m=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(16./max(-m.z,1.),1.,4.); vA=.5+.5*sin(uT*.8+q.x*60.); }', fragmentShader: 'uniform float power; uniform vec3 tone; varying float vA; void main(){ if(length(gl_PointCoord-.5)>.5) discard; gl_FragColor=vec4(tone*vA*power*.2,1.); }' })), 11); dust.visible = false;
}
function buildShafts(r) {
  const out = {}; for (const side of [1, 3]) { const p = [], c = [], q = [], ix = [], quad = (P, C3, Q3) => { const k = p.length / 3; P.forEach((v, i) => { p.push(...v); c.push(...C3[i]); q.push(...Q3[i]); }); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }, dir = side === 1 ? 1 : -1;
    for (const w of r.winList || []) { if (w.f !== side) continue; const x0 = r.x - dir * (r.W / 2 - 0.1), d = [dir * 1, -0.62, 0.28], bands = (Array.isArray(w.c) ? w.c : [0xfff2dc]).map((v) => { col.set(v); return [col.r, col.g, col.b]; }), n = bands.length, len = (y) => Math.min(y / 0.62, r.W - 0.4);
      for (let b = 0; b < n; b++) { const y0 = w.y + (w.h * b) / n, y1 = w.y + (w.h * (b + 1)) / n, C4 = Array(4).fill(bands[b]), l0 = len(y0), l1 = len(y1);
        for (let k = 0; k < 6; k++) { const z = w.u + ((k + 0.5) / 6 - 0.5) * w.w, V = (y, l) => [x0 + d[0] * l, y + d[1] * l, z + d[2] * l], e0 = l0 / r.W, e1 = l1 / r.W; quad([V(y0, 0), V(y0, l0), V(y1, l1), V(y1, 0)], C4, [[0, b / n, 0], [e0, b / n, 0], [e1, (b + 1) / n, 0], [0, (b + 1) / n, 0]]); }
        if (l1 * 0.62 >= y1 - 0.01) { const F = (z, l) => [x0 + d[0] * l, 0.05, z + d[2] * l], z0 = w.u - w.w / 2, z1 = w.u + w.w / 2; quad([F(z0, l0), F(z0, l1), F(z1, l1), F(z1, l0)], C4, [[0, b / n, 1], [0, (b + 1) / n, 1], [1, (b + 1) / n, 1], [1, b / n, 1]]); } } }
    if (!p.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); out[side] = add(new THREE.Mesh(g, shaftMat), 10); out[side].visible = false; }
  return out;
}
function updateShafts() {
  if (shown && shown !== G.inside?.id) { for (const m of Object.values(shafts[shown] || {})) m.visible = false; dust.visible = false; shown = null; }
  if (!G.inside) return; const id = G.inside.id, r = rooms[id]; if (!shafts[id]) shafts[id] = buildShafts(r); shown = id; const s = U.sunDir.value, side = s.x < 0 ? 1 : 3, night = U.night.value, pw = (night > 0.5 ? 0.75 : 0.35 + U.sunI.value * 0.3) * (1 - U.cover.value * 0.45);
  for (const k of [1, 3]) if (shafts[id][k]) shafts[id][k].visible = k === side; shaftMat.uniforms.power.value = pw * (id === 'church' || id === 'stavkirke' ? 1.35 : 0.6); shaftMat.uniforms.tone.value.copy(U.sunCol.value).lerp(col.set(0xffffff), 0.35);
  dust.visible = !!shafts[id][side]; dust.material.uniforms.box.value.set(r.x, r.W, r.H, r.D);
}

// ---------- Pust og bål ----------
let breath = 0;
function updateBreath(dt) {
  if (G.inside) return; breath -= dt; const c = G.camera.position; if (breath <= 0 && U.snow.value + U.night.value > 0.4) { breath = 0.16; for (const p of G.people) if (!p.car && !p.hidden && Math.abs(p.x - c.x) < 13 && Math.abs(p.z - c.z) < 13 && Math.sin(G.t * 1.9 + p.seed * 7) > 0.55) { const s = Math.sin(p.h), k = Math.cos(p.h), nd = Math.min(1, Math.hypot(p.x - c.x, p.z - c.z) / 5); puff(p.x + s * 0.24, p.y + 1.55 * (p.look.size || 1), p.z + k * 0.24, { color: U.lamp.value > 0.5 ? 0xa8adbd : 0xe4ebf5, alpha: 0.03 + 0.12 * nd * nd, vx: s * 0.55 + p.vx * 0.8, vz: k * 0.55 + p.vz * 0.8, vy: 0.22, spread: 0.12, life: 0.85, size: 0.07, size1: 0.34 }); } }
  for (const [x, z] of fires) if (Math.abs(x - c.x) < 60 && Math.abs(z - c.z) < 60 && Math.random() < dt * 14) puff(x + rand(-0.2, 0.2), 0.85, z + rand(-0.2, 0.2), Math.random() < 0.25 ? { color: 0xffb040, vy: 2.6, spread: 0.7, life: 1.3, size: 0.05, glow: 3 } : { color: 0xff7a20, vy: 1.3, spread: 0.25, life: 0.55, size: 0.42, size1: 0.05, glow: 1.6, alpha: 0.7 });
}

export function initFx() { initHalos(); initBeams(); initSmoke(); initTracks(); initBanks(); initShafts(); initLife(); }
export function fxQuality(q, h) { waterQuality(q); smoke.geometry.instanceCount = smoke.userData.layer * q.smoke; tracks.count = q.tracks; banks.userData.on = q.lv > 1; haloSize(h); lifeQuality(q); }
export function updateFx(dt) { // kalles hvert bilde, også på forsiden
  const out = !G.inside && G.camera.position.x < INSIDE_X - 300; dynN = 0; updateWater(); updateLife(dt, light); updateBeams(); updateTracks(dt); updateBreath(dt); updateShafts();
  dyn.geometry.setDrawRange(0, dynN); push(dyn.geometry.attributes.at, dynN); push(dyn.geometry.attributes.co, dynN); dyn.visible = dynN > 0 && out; haloM.visible = out && U.lamp.value > 0.02; smoke.visible = out && smoke.geometry.instanceCount > 0; tracks.visible = out && G.t - lastTrack < 60; banks.visible = out && banks.userData.on;
}
