// Felles lyssetting for alt i spillet: gatelys, snø, våt asfalt, skyskygger, dis og vinduer.
// Hver vanlige material i Three.js får dette automatisk (se patch nederst), også de som lages av andre moduler.
import * as THREE from 'three';
import { G, TAU } from './util.js';

// ---------- Kvalitetsnivåer ----------
// lv styrer hva shaderne inneholder (0–2). Resten er antall, størrelser og ekstra tegnepass.
//  lav:     ingen skygger, ingen speiling og ingen etterbehandling utover fargene. Gatelys, snø, dis, vinduer og nordlys (enkelt) er med.
//  middels: skygger (1024), speiling i liten oppløsning når det regner eller man er ved vannet, vindusrom, skyskygger.
//  høy:     skygger (2048), bloom, solstråler, ringer i pyttene, speiling i halv oppløsning også i snøslaps, tåkebanker.
//  ultra:   som høy, men skarpere: 4096 skygger med lengre rekkevidde, full oppløsning på skjermen og finere nordlys.
export const QUALITY = {
  low: { lv: 0, pr: 0.8, shadow: 0, range: 0, bloom: false, rays: false, mirror: 0, aurora: 3, fall: 700, tracks: 240, gulls: 8, smoke: 0, cones: false, boats: 2, trams: 1 },
  medium: { lv: 1, pr: 1.25, shadow: 1024, range: 42, bloom: false, rays: false, mirror: 0.3, aurora: 10, fall: 1600, tracks: 500, gulls: 16, smoke: 2, cones: true, boats: 4, trams: 1 },
  high: { lv: 2, pr: 1.75, shadow: 2048, range: 64, bloom: true, ao: 'Medium', rays: true, mirror: 0.5, aurora: 18, fall: 2600, tracks: 900, gulls: 28, smoke: 3, cones: true, boats: 5, trams: 2 },
  ultra: { lv: 2, pr: 2.5, shadow: 4096, range: 95, bloom: true, ao: 'High', rays: true, mirror: 0.8, aurora: 30, fall: 3600, tracks: 1400, gulls: 36, smoke: 3, cones: true, boats: 5, trams: 2 },
};
export const quality = () => QUALITY[G.settings.quality] || QUALITY.high;

// ---------- Uniforms som deles av alle materialer ----------
const C = () => new THREE.Color(), black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
export const LM = { x: -340, z: -320, w: 680, d: 720 }; // området lyskartet dekker
export const U = {
  time: { value: 0 }, snow: { value: 0 }, wet: { value: 0 }, out: { value: 1 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: C() }, top: { value: C() }, hor: { value: C() },
  fog: { value: C() }, night: { value: 0 }, noise: { value: null }, lightMap: { value: black }, lamp: { value: 0 }, haze: { value: 0 }, dens: { value: 0 }, cloud: { value: 0 }, cover: { value: 0.5 }, heaven: { value: 0 }, lit: { value: 0 }, amb: { value: C() }, sunI: { value: 0 },
  mirror: { value: black }, mirrorM: { value: new THREE.Matrix4() }, mirrorOn: { value: 0 }, wind: { value: 1 },
  // Vannet. level: meter over vanlig vannstand. part: midtlinja x,z og retning. partW: halv bredde, lengde, åpning 0–1, høyden på veggene.
  level: { value: 0 }, wave: { value: 1 }, part: { value: new THREE.Vector4(0, 300, 0, 1) }, partW: { value: new THREE.Vector4(8, 200, 0, 7) },
};

// Overflatene fra Poly Haven (tekstur/). Hvert lag er lyshet (R) og helning (G, B). Til de er hentet, er alt flatt som før.
const DN = 512, DETS = ['asfalt', 'fortau', 'sno', 'tegl', 'puss', 'gress'], detail = (() => { const n = 4, d = new Uint8Array(n * n * 4 * DETS.length).fill(128); return makeArray(d, n); })();
function makeArray(d, n) { const t = new THREE.DataArrayTexture(d, n, n, DETS.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
U.det = { value: detail }; let asked = false;
export async function loadDetail() {
  if (asked || !quality().lv) return; asked = true;
  try {
    const d = new Uint8Array(DN * DN * 4 * DETS.length), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = DN; c.height = DN * 3; const L = await Promise.all(DETS.map((n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `tekstur/${n}.jpg`; })));
    L.forEach((img, k) => { g.drawImage(img, 0, 0); const s = g.getImageData(0, 0, DN, DN * 3).data, P = DN * DN; for (let i = 0; i < P; i++) for (let j = 0; j < 3; j++) d[(k * P + i) * 4 + j] = s[(i + j * P) * 4]; }); U.det.value = makeArray(d, DN);
  } catch { asked = false; }
}

// Støy som kan gjentas: R og G er skyer i to mønstre, B er helningen til små bølger, A er hvit støy.
export function makeNoise() {
  const N = 256, r = new Float32Array(N * N), g = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const fill = (out, start, oct) => { let a = 1; for (let o = 0, f = start; o < oct; o++, f *= 2, a *= 0.52) { const L = Float32Array.from({ length: f * f }, rnd), k = f / N; for (let y = 0; y < N; y++) { const v = y * k, j = v | 0, fy = v - j, wy = fy * fy * (3 - 2 * fy), j1 = (j + 1) % f; for (let x = 0; x < N; x++) { const u = x * k, i = u | 0, fx = u - i, wx = fx * fx * (3 - 2 * fx), i1 = (i + 1) % f, p = L[j * f + i], q = L[j * f + i1], m = L[j1 * f + i], n = L[j1 * f + i1]; out[y * N + x] += a * (p + (q - p) * wx + (m - p) * wy + (p - q - m + n) * wx * wy); } } } let lo = 1e9, hi = -1e9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo); };
  fill(r, 4, 6); fill(g, 8, 4);
  for (let i = 0; i < N * N; i++) { d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = 127 + 900 * (g[(i + 1) % (N * N)] - g[i]); d[i * 4 + 3] = rnd() * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.noise.value = t; return t;
}

// ---------- GLSL som brukes flere steder ----------
export const SKY_U = 'uniform float uT, uNight, uCover; uniform vec3 uSunDir, uSunCol, uTop, uHor; uniform sampler2D uNoise;';
export const SKY_FN = `
  vec3 skyG(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.62,y),.55)); float s=max(dot(d,uSunDir),0.); return c+uSunCol*(pow(s,5.)*.16+pow(s,40.)*.25)*(1.-uNight*.75)*(1.-uCover*.6); }`;
// Dis: jevn dis med avstanden, og et lavt lag som ligger over fjorden.
export const FOG_FN = `
  uniform vec3 uFog; uniform float uHaze, uDens;
  #if defined(LV) && LV==0
  vec3 air(vec3 c, vec3 w){ float D=distance(w,cameraPosition), q=D*uDens; return mix(c,uFog,1.-1./(1.+q*q*1.3+D*uHaze*.22)); } // samme dis uten eksponenter
  #else
  vec3 air(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float D=length(v); v/=D; float f=1.-exp(-pow(D*uDens,1.35));
    float H=7., a=exp(-max(cameraPosition.y,0.)/H), k=v.y*D/H, h=uHaze*a*D*(abs(k)<.01?1.:(1.-exp(-k))/k); f=1.-(1.-f)*exp(-max(h,0.));
    float s=pow(max(dot(v,uSunDir),0.),8.); return mix(c,uFog+uSunCol*s*.35*(1.-uNight*.7),clamp(f,0.,1.)); }
  #endif
`;
export const HASH = 'float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*1.7+p.y*13.); }';

const HEAD = `varying vec3 vFW; uniform float uSnA, uOut, uSnow, uWet, uLamp, uCloud, uLit, uSunI, uMirrorOn; uniform vec3 uAmb; uniform sampler2D uLM, uMirror; uniform mat4 uMirrorM; ${SKY_U} ${SKY_FN} ${FOG_FN} ${HASH}
  #ifndef BASIC
  varying vec3 vFN;
  #endif
  vec4 cityLight(vec2 p){ return texture2D(uLM,(p-vec2(${LM.x}.,${LM.z}.))/vec2(${LM.w}.,${LM.d}.)); }
  // Hjulspor i snøen: to spor i hvert kjørefelt, i begge retninger.
  float rut(float u){ return smoothstep(.62,.22,abs(abs(abs(u)-3.4)-.82)); }
  float ruts(vec2 p){ vec2 q=mod(p+36.,72.)-36.; float a=abs(q.x)<7.?rut(q.x):0., b=(abs(q.y)<7.&&abs(p.y)<300.)?rut(q.y):0.; return max(a,b); }`;
// Vinduer med rom bak. f er plassen i vinduet (0–1), dir er blikket inn i rommet.
const ROOM = `
  vec3 room(vec2 f, vec3 dir, float dep, vec3 wall, float s){ vec3 v=1./(dir+vec3(1e-4)); float tx=((dir.x>0.?1.:0.)-f.x)*v.x, ty=((dir.y>0.?1.:0.)-f.y)*v.y, tz=dep*v.z, t=min(tx,min(ty,tz)); vec3 h=vec3(f,0.)+dir*t; vec3 c=wall;
    if(t==tz){ float b=step(h.y,.22+.2*step(.5,fract(h.x*2.+s*7.)))*step(.12,fract(h.x*2.+s*7.)); c=mix(c,vec3(.32,.2,.13)*(1.+s),b); c=mix(c,vec3(.9,.75,.5)*fract(s*17.),step(abs(h.x-.3-s*.4),.11)*step(abs(h.y-.62),.1)); }
    else if(t==tx) c*=.72; else c=dir.y>0.?vec3(1.05,1.,.9):vec3(.4,.27,.18);
    return c*mix(1.3,.55,clamp(h.z/dep,0.,1.)); }
  vec3 goods(vec2 f, vec3 dir, float s){ float dep=1.3; vec3 v=1./(dir+vec3(1e-4)); float tx=((dir.x>0.?1.:0.)-f.x)*v.x, ty=((dir.y>0.?1.:0.)-f.y)*v.y, tz=dep*v.z, t=min(tx,min(ty,tz)); vec3 h=vec3(f,0.)+dir*t; vec2 g=t==tz?h.xy:vec2(h.z,h.y); vec3 c;
    if(t==ty) c=dir.y>0.?mix(vec3(.8),vec3(2.2,2.1,1.9),step(abs(fract(h.z*2.)-.5),.12)):vec3(.55,.52,.48);
    else { float row=floor(g.y*5.), y=fract(g.y*5.); vec2 id=vec2(floor(g.x*13.+row*3.7),row+floor(s*40.)); float q=h1(id); c=.55+.45*cos(6.28*(q+vec3(0.,.33,.67))); c=mix(vec3(.16,.15,.14),c*c+.12,step(y,.55+.3*h1(id+7.))*step(.1,y)*step(row,3.5)); c=mix(c,vec3(1.,.85,.5),step(y,.09)); }
    return c*mix(1.2,.7,clamp(h.z/dep,0.,1.)); }`;
const WIN = `
  float glass=0.;
  void windows(vec2 uv, vec3 wP, vec3 wN, float seed, float mask, inout vec3 base, inout vec3 em){
    glass=mask; vec3 V=normalize(wP-cameraPosition), dir=vec3(dot(V,vec3(wN.z,0.,-wN.x)),V.y,max(-dot(V,wN),.02));
    #if WIN==3
      vec2 q=uv*2.; vec2 id=floor(uv.xx*2.), f=fract(q); f.y=uv.y; vec3 c;
      #if LV>0
        c=goods(f,dir,seed+h1(id));
      #else
        c=mix(vec3(.9,.75,.5),vec3(1.),f.y)*(.6+.4*step(.3,h1(floor(vec2(f.x*9.,f.y*5.))+id)));
      #endif
      base*=.1; em=c*vec3(1.,.86,.64)*(.5+uLamp*.62)*mask; return;
    #else
      #if WIN==2
        vec2 q=vec2(uv.x*4.,uv.y), id=vec2(seed*913.,seed*77.); float s=seed; const vec2 sz=vec2(.55,.65);
      #else
        vec2 q=uv*4., id=floor(q); float s=h1(id+floor(seed*997.)); const vec2 sz=vec2(1.);
      #endif
      vec2 f=fract(q); float far=smoothstep(.25,.9,max(fwidth(q.x),fwidth(q.y))), k=fract(s*31.7);
      #if WIN==1
        float lt=uLit*.62; // kontorene er halvtomme i jula
      #else
        float lt=uLit;
      #endif
      float on=mix(smoothstep(s-.004,s+.004,lt)*(.42+.75*fract(k*23.)),lt*.7,far); vec3 warm=mix(vec3(1.,.62,.3),vec3(1.,.82,.58),k);
      #if WIN==1
        warm=mix(warm,vec3(.75,.88,1.),step(.72,k)*.8);
      #endif
      warm=mix(warm,vec3(.45,.62,1.)*(.75+.25*sin(uT*7.+k*40.)*sin(uT*2.3+k*9.)),step(k,.05)); vec3 c=vec3(.85);
      #if LV>0
        vec3 d2=dir/vec3(sz,1.); c=mix(room(f,d2,1.15/sz.x*.6,mix(vec3(.95,.86,.7),vec3(.75,.85,.8),fract(k*5.)),fract(k*9.)),vec3(.8),far);
        float cu=.1+.16*fract(k*13.); c=mix(c,mix(vec3(.8,.3,.25),vec3(.9,.85,.7),fract(k*3.))*.55,(1.-far)*step(min(f.x,1.-f.x),cu)*step(.35,fract(k*7.)));
      #endif
      em=warm*c*on*(.12+uLamp*1.02)*mask; base=mix(base,base*(.35+.3*c),mask*(1.-far)*(1.-uLamp));
      #if WIN==2
        // Adventsstjerne eller adventsstake i vinduet
        vec2 p=(f-vec2(.5,.56))*vec2(.85,1.); float a=atan(p.x,p.y)*7./6.2832, st=abs(fract(a+.5)-.5)*2., r=length(p); float star=smoothstep(.02,-.02,r-mix(.29,.12,st))*step(.62,fract(k*11.));
        vec2 e=vec2(f.x*7.,f.y); float cx=(floor(e.x)+.5)/7., ch=.16+.26*(1.-abs(cx-.5)*2.); float fl=smoothstep(.055,.0,length(vec2((f.x-cx)*.85,f.y-ch-.05))), stk=step(abs(f.x-cx),.012)*step(f.y,ch); float arch=step(fract(k*11.),.34);
        float show=uLamp*(1.-far*.6); em=mix(em,vec3(1.7,.62,.2)*(1.-st*.35),star*show*mask); em+=(vec3(2.2,1.3,.5)*fl+vec3(.4,.25,.12)*stk)*arch*show*mask;
      #endif
    #endif
  }`;

// ---------- Kobling inn i Three.js-shaderne ----------
const shared = { uT: U.time, uNight: U.night, uCover: U.cover, uHeaven: U.heaven, uSunDir: U.sunDir, uSunCol: U.sunCol, uTop: U.top, uHor: U.hor, uNoise: U.noise, uFog: U.fog, uHaze: U.haze, uDens: U.dens, uOut: U.out, uSnow: U.snow, uWet: U.wet, uLamp: U.lamp, uCloud: U.cloud, uLit: U.lit, uSunI: U.sunI, uMirrorOn: U.mirrorOn, uAmb: U.amb, uLM: U.lightMap, uMirror: U.mirror, uDet: U.det, uMirrorM: U.mirrorM, uWind: U.wind };
export const skyUniforms = shared;
// o: { det: overflate på vegger (puss og tegl), snow: mengde 0–1, ground: 1 vei | 2 fortau og plen | 3 terreng, sway: svai i vinden, win: 1 kontor | 2 hus | 3 butikk | 4 leilighet, rim: lyskant på figurer }
export const fx = (mat, o) => { mat.fxo = { ...mat.fxo, ...o }; return mat; };
export const snowy = (mat, amount = 1) => fx(mat, { snow: amount });

function patch(s) {
  if (!(this.isMeshLambertMaterial || this.isMeshStandardMaterial || this.isMeshBasicMaterial)) return;
  const o = this.fxo || {}, L = quality().lv, basic = this.isMeshBasicMaterial, lit = !basic; Object.assign(s.uniforms, shared); s.uniforms.uSnA = { value: o.snow || 0 }; s.uniforms.uSway = { value: o.sway || 0 };
  const def = `#define LV ${L}\n${basic ? '#define BASIC\n' : ''}#define WIN ${o.win === 4 ? 4 : o.win || 0}\n`;
  const det = !!(L && lit && (o.det || o.ground === 1 || o.ground === 2));
  const va = !L && (!o.ground || o.ground === 3); // lav: dis per punkt, ikke per piksel
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vFW; ${va ? 'varying float vAir; uniform float uDens, uHaze;' : ''} ${lit ? 'varying vec3 vFN;' : ''} ${o.sway && L ? 'uniform float uT, uWind, uSway;' : ''} ${o.win ? 'attribute float aS; flat varying float vS;' : ''}`)
    .replace('#include <fog_vertex>', `#include <fog_vertex>\n vFW=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz; ${va ? '{ float D=length(mvPosition.xyz), q=D*uDens; vAir=1.-1./(1.+q*q*1.3+D*uHaze*.22); }' : ''} ${o.win ? 'vS=aS;' : ''}`);
  if (lit) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
    vec3 wn0=objectNormal;
    #ifdef USE_INSTANCING
      wn0=mat3(instanceMatrix)*wn0;
    #endif
    vFN=mat3(modelMatrix)*wn0;`);
  if (o.sway && L) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      { float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17, a=max(transformed.y-.6,0.); a=a*a*uSway*uWind; transformed.x+=a*(sin(uT*1.3+ph)+.35*sin(uT*3.1+ph*2.+transformed.x)); transformed.z+=a*.7*sin(uT*1.1+ph*1.7); }
    #endif`);
  let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${def}${va ? 'varying float vAir;' : ''}${HEAD}${o.win ? `flat varying float vS; ${ROOM} ${WIN}` : ''}\n vec4 gLM=vec4(0.); float gWet=0., gSnow=0., gRut=0.;${det ? '\n vec3 dN=vec3(0.);\n uniform highp sampler2DArray uDet;' : ''}`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
      if(uOut>.5) gl_FragColor.rgb=${va ? 'mix(gl_FragColor.rgb,uFog,vAir)' : 'air(gl_FragColor.rgb,vFW)'};
    #endif`);
  if (lit) {
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 wP=vFW, wN=normalize(vFN); ${L ? 'vec4 n0=texture2D(uNoise,wP.xz*.021);' : `vec4 n0=vec4(.5); ${o.ground ? 'if(uSnow+uWet>.01) n0=texture2D(uNoise,wP.xz*.021);' : ''}`}
      if(uOut>.5){ ${va ? 'if(uLamp>.01)' : ''} gLM=cityLight(wP.xz+(1.-abs(wN.y))*wN.xz*1.4);
        ${o.ground === 1 ? 'gRut=ruts(wP.xz);' : ''}
        ${o.snow ? `if(uSnow>.01){ float up=smoothstep(.34,.72,wN.y+(n0.g-.5)*.35);
          ${o.ground === 1 ? `float s=up*(1.-gRut*.93)*(.45+.55*smoothstep(.28,.6,n0.r+n0.g*.3)); ${L ? 'float cr=texture2D(uNoise,wP.xz*.13).g; s*=.72+.5*cr;' : ''}` : o.ground ? 'float s=up*(.86+.14*n0.g);' : 'float s=up;'}
          gSnow=clamp(uSnow*uSnA*s,0.,1.); vec3 sc=vec3(.71,.77,.86)*(.93+.1*n0.r);
          diffuseColor.rgb=mix(diffuseColor.rgb,sc,gSnow); }` : ''}
        ${det ? `{ // overflaten: laget velges av fargen, og snøen har sitt eget
          vec3 k0=vColor.rgb; ${o.ground ? `vec2 du=wN.y>.5?wP.xz:vec2(wP.x+wP.z,wP.y); vec3 dT=vec3(1.,0.,0.), dB=vec3(0.,0.,1.); float la=0., sz=4.;
          ${o.ground === 2 ? 'if(k0.g>k0.r*1.12&&k0.g>k0.b*1.12){ la=5.; sz=2.4; } else if(k0.r<k0.b*1.7){ la=1.; sz=3.; }' : ''}` : `bool ax=abs(wN.x)>abs(wN.z), up=abs(wN.y)>.7; vec2 du=up?wP.xz:ax?vec2(wP.z,wP.y):wP.xy; vec3 dT=!up&&ax?vec3(0.,0.,1.):vec3(1.,0.,0.), dB=up?vec3(0.,0.,1.):vec3(0.,1.,0.); float la=4., sz=3.; if(!up&&k0.r>.09&&k0.r<.5&&k0.g<k0.r*.42&&k0.b<k0.r*.5){ la=3.; sz=1.7; }`}
          vec3 t0=texture(uDet,vec3(du/sz,la)).rgb-.5, t1=${o.snow ? 'texture(uDet,vec3(wP.xz/3.7+.12*n0.rg,2.)).rgb-.5' : 't0'}; float near=1./(1.+distance(wP,cameraPosition)*.02), sw=min(gSnow*1.3,1.);
          float br=la==3.?1.5:la==4.?.45:la==5.?1.5:1.; diffuseColor.rgb*=1.+mix(t0.r*br*1.5,clamp(t1.r,-.2,.12)*.4,sw)*(.45+.55*near); vec2 nn=mix(t0.gb*(la==4.?.7:1.2),t1.gb*1.3,sw)*near; dN=dT*nn.x+dB*nn.y; }` : ''}
        ${o.ground && (L || o.ground < 3) ? `if(uSnow+uWet>.01){ float pn=${L ? 'texture2D(uNoise,wP.xz*.037+.3).r' : 'n0.r'}, pud=smoothstep(.56,.68,pn${o.ground === 3 ? '-.1' : ''}); gWet=wN.y*max(uWet*(.55+.45*pud),uSnow*gRut*.62); diffuseColor.rgb*=1.-gWet*(.42+.2*pud*uWet); gWet*=1.-gSnow; }` : 'diffuseColor.rgb*=1.-uWet*.12;'}
      }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if(uOut>.5){
        
        #if LV==0
          float lh=max(wP.y-(wN.y>.6?.6:2.2),0.); reflectedLight.indirectDiffuse*=1.-gLM.a*${va ? '0.' : '.5'}; vec3 lamp=gLM.rgb*gLM.rgb*2.6*uLamp*(.72+.28*wN.y)/(1.+lh*(.3+lh*.16)); reflectedLight.indirectDiffuse+=diffuseColor.rgb*lamp;
        #else
        float occ=gLM.a, hg=exp(-max(wP.y-.4,0.)*.34);
        reflectedLight.indirectDiffuse*=1.-occ*mix(.42,.62*hg,step(wN.y,.5)); reflectedLight.directDiffuse*=1.-occ*.18*hg;
        reflectedLight.directDiffuse*=1.-uCloud*smoothstep(.45,.62,texture2D(uNoise,wP.xz*.00085+uT*vec2(.0011,.0007)).r);
        vec3 lamp=gLM.rgb*gLM.rgb*2.6;
        lamp*=uLamp*exp(-max(wP.y-(wN.y>.6?.6:2.2),0.)*.42)*(.72+.28*wN.y); vec3 dS=wP-vec3(0.,9.,-486.); lamp+=vec3(1.,.62,.3)*exp(-dot(dS,dS)*.0035)*.85*uLamp; // flomlys på stavkirken
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*lamp;
        #endif
        ${o.rim ? 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.15,.125,.11)*uNight;' : ''} // folk skal synes om natta
        ${o.rim && L ? `vec3 rv=normalize(cameraPosition-wP); float rd=dot(rv,wN), rm=${o.rim === 2 ? 'pow(max(1.-abs(rd),0.),2.6)*aRim' : 'pow(1.-max(rd,0.),2.6)'}; reflectedLight.indirectDiffuse+=(uSunCol*uSunI*.16*(.35+.65*max(dot(-rv,uSunDir),0.))+lamp*.35+uHor*.08)*rm*(${o.rim === 2 ? '.1' : '.35'}+diffuseColor.rgb);` : ''}
      }`)
      .replace('#include <opaque_fragment>', `
      ${o.ground && (L || o.ground < 3) ? `if(gWet>.015&&uOut>.5){ vec3 V=normalize(wP-cameraPosition); float D=distance(wP,cameraPosition); 
        #if LV>0
          vec2 b=texture2D(uNoise,wP.xz*.45+uT*.013*uWet).rg-.5;
        #else
          vec2 b=n0.rg-.5;
        #endif
        vec3 n=normalize(vec3(b.x*.05,1.,b.y*.05));
        #if LV>1
          if(uWet>.3&&D<26.) for(int i=0;i<2;i++){ vec2 g=wP.xz*(1.3+.5*float(i))+float(i)*3.7, c=floor(g), q=fract(g)-.5; float h=h1(c+float(i)*17.), a=fract(uT*.95+h), r=length(q-(vec2(h,fract(h*7.))-.5)*.4), w=sin((r-a*.42)*42.)*smoothstep(.075,0.,abs(r-a*.42))*(1.-a)*smoothstep(24.,8.,D); n.xz+=normalize(q+1e-4)*w*.08*uWet; }
        #endif
        vec3 r=reflect(V,normalize(n)); r.y=abs(r.y)+.01; float fr=.05+.95*pow(1.-max(dot(-V,n),0.),3.2); 
        #if LV==0
          vec3 rc=mix(uHor,uTop,min(r.y*1.6,1.))*(.6-.3*gLM.a);
        #else
          vec3 rc=skyG(r)*(.6-.3*gLM.a);
        #endif
       
        // Uten speiling: lyktene trekkes ut mot deg som striper på asfalten.
        vec2 lp=wP.xz+r.xz/max(r.y,.09)*3.; vec3 l2=cityLight(lp).rgb; rc=mix(rc,l2*l2*1.7,min(1.,uLamp*(.25+l2.r)));
        #if LV>0
          if(uMirrorOn>.5&&uMirrorOn<1.5){ vec4 m=uMirrorM*vec4(wP,1.); vec2 u=m.xy/m.w+n.xz*vec2(.35,.9); float bl=1.+(1.-gWet)*3.2; vec3 c=texture2D(uMirror,u,bl).rgb;
          #if LV>1
            c=c*.4+texture2D(uMirror,u+vec2(0.,.014),bl).rgb*.25+texture2D(uMirror,u-vec2(0.,.014),bl).rgb*.2+texture2D(uMirror,u+vec2(0.,.034),bl+.6).rgb*.15;
          #endif
          rc=c; }
        #endif
        outgoingLight=mix(outgoingLight,rc*(1.05+.5*uLamp),clamp(fr*gWet*1.05,0.,.92)); }` : ''}
      ${o.win ? `if(glass>.01&&uOut>.5){ vec3 V=normalize(wP-cameraPosition), r=reflect(V,wN); float fr=${o.win === 1 ? '.3' : '.12'}+.75*pow(1.-max(dot(-V,wN),0.),3.); r.y=abs(r.y); 
        #if LV==0
          vec3 rc=mix(uHor,uTop,min(r.y*1.6,1.))*.9;
        #else
          vec3 rc=skyG(r)*.85+uSunCol*uSunI*pow(max(dot(r,uSunDir),0.),260.)*3.; float cl=smoothstep(.45,.7,texture2D(uNoise,r.xz/(r.y+.35)*.09+uT*.002).r); rc=mix(rc,rc*1.25+.05*(1.-uNight),cl*.5);
        #endif
        outgoingLight=mix(outgoingLight,rc,fr*glass*(1.-.65*uLamp*step(.05,dot(totalEmissiveRadiance,vec3(1.))))); }` : ''}
      #include <opaque_fragment>`);
    if (det) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+mat3(viewMatrix)*dN);');
    if (o.win) f = f.replace('#include <emissivemap_fragment>', `{ vec3 em=vec3(0.); vec4 mk=texture2D(emissiveMap,vEmissiveMapUv); windows(vMapUv,wP,wN,vS,mk.r,diffuseColor.rgb,em); totalEmissiveRadiance=em; }`);
  }
  s.fragmentShader = f;
}
const key = function () { return this.isMeshLambertMaterial || this.isMeshStandardMaterial || this.isMeshBasicMaterial ? `gta${quality().lv}${JSON.stringify(this.fxo || 0, (k, v) => (k === 'snow' || k === 'sway' ? !!v : v))}` : ''; };
THREE.Material.prototype.onBeforeCompile = patch; THREE.Material.prototype.customProgramCacheKey = key;
// ShaderMaterial arver ShaderMaterial.prototype → Material.prototype og hoppes over i patch().
export { TAU };
