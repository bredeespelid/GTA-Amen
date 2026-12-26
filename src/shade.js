// Felles lyssetting for alt i spillet: gatelys, snø, våt asfalt, skyskygger, dis og vinduer.
// Hver vanlige material i Three.js får dette automatisk (se patch nederst), også de som lages av andre moduler.
import * as THREE from 'three';
import { G, TAU } from './util.js'; import { engang } from './minne.js';

// ---------- Kvalitetsnivåer ----------
// lv styrer hva shaderne inneholder (0–2). Resten er antall, størrelser og ekstra tegnepass.
//  lav:     ingen skygger, ingen speiling og ingen etterbehandling utover fargene. Gatelys, snø, dis, vinduer og nordlys (enkelt) er med.
//  middels: skygger (1024), speiling i liten oppløsning når det regner eller man er ved vannet, vindusrom, skyskygger.
//  høy:     skygger (2048), bloom, solstråler, ringer i pyttene, speiling i halv oppløsning også i snøslaps, tåkebanker.
//  ultra:   som høy, men skarpere: 4096 skygger med lengre rekkevidde, full oppløsning på skjermen og finere nordlys.
export const QUALITY = {
  low: { lv: 0, pr: 0.8, shadow: 0, range: 0, lod: 17, bloom: false, rays: false, mirror: 0, aurora: 3, fall: 700, tracks: 240, gulls: 8, smoke: 0, cones: false, boats: 2, trams: 1 },
  medium: { lv: 1, pr: 1.25, shadow: 1024, range: 42, lod: 36, bloom: false, rays: false, mirror: 0.3, aurora: 10, fall: 1600, tracks: 500, gulls: 16, smoke: 2, cones: true, boats: 4, trams: 1 },
  high: { lv: 2, pr: 1.75, shadow: 2048, range: 64, lod: 60, bloom: true, ao: 'Medium', rays: true, mirror: 0.5, aurora: 18, fall: 2600, tracks: 900, gulls: 28, smoke: 3, cones: true, boats: 5, trams: 2 },
  ultra: { lv: 2, pr: 2.5, shadow: 4096, range: 95, lod: 95, bloom: true, ao: 'High', rays: true, mirror: 0.8, aurora: 30, fall: 3600, tracks: 1400, gulls: 36, smoke: 3, cones: true, boats: 5, trams: 2 },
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
  lod: { value: 36 }, level: { value: 0 }, wave: { value: 1 }, part: { value: new THREE.Vector4(0, 300, 0, 1) }, partW: { value: new THREE.Vector4(8, 200, 0, 7) },
};

// Overflatene fra Poly Haven (tekstur/). Hvert lag er lyshet (R), helning (G, B) og metning (A). Til de er hentet, er alt flatt som før.
// sz: meter per gjentakelse, br: hvor mye lysheten virker, nr: hvor mye helningen virker, sa: hvor grå fugene blir.
const DN = 512, LAG = { asfalt: [4, 1.5, 1.2, 0], fortau: [3, 1.5, 1.2, 0], sno: [3.7, 1, 1.2, 0], tegl: [1.7, 2.2, 1.2, 0], puss: [3, 0.68, 0.7, 0], gress: [2.4, 2.2, 1.2, 0],
  morktegl: [1.9, 1.9, 1.5, 2.2], gultegl: [2, 1.7, 1.5, 1.6], malttegl: [1.8, 0.9, 1.6, 0], grovpuss: [3.4, 0.6, 1, 0.5], panel: [1.57, 1.3, 2.4, 0.4], betong: [8, 1.1, 1.8, 0.4],
  fliser: [2, 1.5, 1.8, 0], skifer: [2.6, 1.6, 1.8, 0.3], takstein: [3, 1.3, 1.7, 0], stein: [2.2, 1.5, 1.6, 0.8], kvader: [2.6, 1.2, 1.5, 0.8], spiler: [1.5, 1.1, 1.8, 0.3],
  sand: [2.6, 1.3, 1.5, 0], planker: [2.3, 1.7, 1.8, 0.4], fjell: [5, 1.7, 2, 0.5], brostein: [2.1, 2, 2, 0.6], skog: [3, 2, 1.3, 0.4], lerret: [0.5, 0.7, 0.8, 0], glatt: [1, 0, 0, 0] }; // glatt: lakk og metall, uten bilde, men med himmelen som speiler seg
const DETS = Object.keys(LAG), detail = (() => { const n = 4, d = new Uint8Array(n * n * 4 * DETS.length).fill(128); return makeArray(d, n); })();
export const lag = (n) => DETS.indexOf(n) + 1; // tallet som legges på hvert punkt (aL). 0: shaderen gjetter treverk eller puss av fargen
function makeArray(d, n) { const t = new THREE.DataArrayTexture(d, n, n, DETS.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
U.det = { value: detail }; let asked = false;
export async function loadDetail() {
  if (asked || !quality().lv) return; asked = true;
  try { // seks filer med tre bilder under hverandre, og tre med seks rader à fire bilder
    const P = DN * DN, d = new Uint8Array(P * 4 * DETS.length).fill(128), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = DN;
    const F = [...DETS.slice(0, 6), 'hus1', 'hus2', 'ute'], L = await Promise.all(F.map((n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `tekstur/${n}.jpg`; })));
    const put = (img, x, y, k, j) => { g.drawImage(img, x * DN, y * DN, DN, DN, 0, 0, DN, DN); const s = g.getImageData(0, 0, DN, DN).data; for (let i = 0, o = k * P * 4 + j; i < P; i++) d[o + i * 4] = s[i * 4]; };
    for (let f = 0; f < F.length; f++) { if (f < 6) for (let j = 0; j < 3; j++) put(L[f], 0, j, f, j); else for (let r = 0; r < 6; r++) for (let j = 0; j < 4; j++) put(L[f], j, r, (f - 5) * 6 + r, j); if (f > 4) await new Promise((r) => setTimeout(r)); }
    U.det.value.dispose(); U.det.value = engang(makeArray(d, DN));
  } catch { asked = false; }
}

// ---------- Vinduer ----------
// Åpningen i veggen for hver stil: bredde, høyde, midten over midten av ruta, dybde, ruter bortover, tverrpost (0 = ingen), karm, lyshet på karmen.
// Bredde eller høyde under 0 betyr «hele ruta minus dette». fasade.js bruker de samme tallene til vannbrett og omramming.
export const STIL = [[1.3, 2.0, 0.1, 0.17, 2, 0.68, 0.07, 0.86], [2.1, 1.4, 0.2, 0.11, 3, 0, 0.06, 0.82], [1.15, 2.25, 0.06, 0.2, 1, 0, 0.06, 0.06], [1.75, 1.5, 0.15, 0.13, 2, 0, 0.07, 0.8],
  [-0.1, 1.75, 0.15, 0.1, 2, 0, 0.05, 0.08], [2.3, 1.9, 0.1, 0.26, 2, 0, 0.06, 0.1], [-0.08, -0.75, 0.3, 0.06, 2, 0.24, 0.045, 0.12],
  [-0.02, -0.02, 0, 0.08, 2, 0.66, 0.065, 0.92], [-0.02, -0.02, 0, 0.22, 2, 0, 0.06, 0.05], [-0.04, -0.04, 0, 0.14, 2, 0.78, 0.07, 0.8]];
export const DOR = [2.0, 2.2, -0.42, 0.14]; // balkongdør med vindu ved siden av
export const KANT = 1.16, SMUG = 0.6; // underkanten av vinduer og butikkvinduer i gateplan, over sokkelen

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
  #if LV>0 && WIN!=3
  // Åpningen er skåret inn i veggen: blikket følges inn til glasset, og treffer enten ruta, karmen eller sidene i smyget.
  float boxCov(vec2 p, vec2 h, vec2 e){ vec2 c=clamp((min(p+e*.5,h)-max(p-e*.5,-h))/e,0.,1.); return c.x*c.y; }
  float lin(float d, float w, float e){ return clamp((w-abs(d))/e+.5,0.,1.)*min(1.,2.*w/e); }
  void windows(vec2 uv, vec3 wP, vec3 wN, float seed, vec4 F, inout vec3 base, inout vec3 em, inout vec3 nrm){
    vec3 T=vec3(wN.z,0.,-wN.x), V=normalize(wP-cameraPosition), dir=vec3(dot(V,T),V.y,max(-dot(V,wN),.04)); int st=int(F.x+.5);
    #if WIN==2
      vec2 q=vec2(uv.x*4.,uv.y), id=vec2(seed*913.,seed*77.); float s=seed;
    #else
      vec2 q=uv*4., id=floor(q); float s=h1(id+floor(seed*997.));
    #endif
    vec2 f=fract(q), cs=F.yz, e=max(fwidth(q)*cs,vec2(1e-4)), hs=.5*vA.xy, oc=vec2(0.,vA.z); float rd=vA.w; vec4 K=vB;
    bool shop=false, door=false;
    #if WIN!=2
      shop=F.w>7.5&&id.y<.5; float ph=F.w>7.5?F.w-8.:F.w; door=ph<3.5&&id.y>.5&&abs(mod(id.x,4.)-ph)<.5;
      if(shop){ hs=vec2(cs.x*.5-.2,(cs.y-${SMUG.toFixed(2)}-.45)*.5); oc=vec2(0.,(${SMUG.toFixed(2)}-.45)*.5); rd=.16; K=vec4(1.,.8,.07,.05); } else if(door){ hs=vec2(${DOR[0] / 2},${DOR[1] / 2}); oc=vec2(0.,${DOR[2]}); rd=${DOR[3]}; K.x=2.; K.y=0.; }
      else if(id.y<.5&&st<4){ float b=max(oc.y-hs.y,${KANT.toFixed(2)}-cs.y*.5), t=oc.y+hs.y; hs.y=(t-b)*.5; oc.y=(t+b)*.5; }
    #endif
    vec2 p=(f-.5)*cs-oc; float far=smoothstep(.25,.9,max(fwidth(q.x),fwidth(q.y))), near=1.-smoothstep(.02,.2,max(e.x,e.y)/rd*.3);
    #if WIN==2
      if(st==8){ float ys=hs.y-hs.x*1.73; float a=p.y>ys?length(vec2(abs(p.x)+hs.x,p.y-ys))-2.*hs.x:abs(p.x)-hs.x; if(a>.12) discard; }
    #endif
    float cov=boxCov(p,hs,e); if(cov<.004){ em=vec3(0.); return; }
    vec2 g=p+dir.xy*(rd/dir.z)*near, over=abs(g)-hs; vec3 wall=base, col; em=vec3(0.); glass=0.;
    float sh=1.; { vec3 sl=vec3(dot(uSunDir,T),uSunDir.y,dot(uSunDir,wN)); if(sl.z>.02){ vec2 b=hs-abs(g+sl.xy*(rd/sl.z)); sh=smoothstep(-.02,.02,min(b.x,b.y)); } } // skyggen fra kanten av smyget
    if(near>.5&&max(over.x,over.y)>0.){ // sidene i smyget
      bool side=over.x/max(abs(dir.x),1e-4)>over.y/max(abs(dir.y),1e-4); nrm=side?T*-sign(dir.x):vec3(0.,-sign(dir.y),0.); col=wall*(side?.82:dir.y>0.?.5:1.05); sh=.5;
    } else {
      vec2 u=g/hs*.5+.5; vec2 ed=hs-abs(g); float fr=1.-clamp((min(ed.x,ed.y)-K.z)/max(e.x,e.y)+.5,0.,1.), nx=K.x; vec3 fc=vec3(K.w);
      #if WIN==2
        if(st==7){ float v=floor(fract(seed*57.3)*3.); if(v>1.5) K.y=0.; else if(v>.5){ fr=max(fr,lin(g.y,.02,e.y)); } if(hs.x<.45) nx=1.; }
        if(st==9) for(int i=1;i<5;i++) fr=max(fr,lin(u.y-float(i)*.156,.012,e.y/hs.y*.5));
      #else
        if(st==1&&!door&&!shop) fr=max(fr,max(lin(g.x+hs.x*.36,.035,e.x),lin(g.x-hs.x*.36,.035,e.x))); 
        if(st==3&&!door&&!shop){ nx=1.; fr=max(fr,lin(g.x-hs.x*.34,.04,e.x)); }
        if(st>=2&&st!=3) fc=mix(vec3(K.w),vec3(.3,.3,.29),step(.5,fract(seed*13.7))*.6);
        if(st==0&&fract(seed*7.3)<.35) fc=mix(vec3(.05,.12,.08),vec3(.16,.05,.03),step(.5,fract(seed*71.)));
        if(door){ fr=max(fr,step(g.x,0.)*(1.-smoothstep(-hs.y+.68,-hs.y+.7,g.y))); fr=max(fr,step(0.,g.x)*(1.-smoothstep(-hs.y+.24,-hs.y+.26,g.y))); }
      #endif
      if(nx>1.5) fr=max(fr,lin(g.x,.045,e.x)); if(K.y>0.) fr=max(fr,lin(u.y-K.y,.04/hs.y*.5,e.y/hs.y*.5));
      #if WIN==2
        if(st==8){ vec2 dg=vec2(g.x+g.y*.62,g.x-g.y*.62)*4.2; vec2 dl=abs(fract(dg)-.5); fr=max(fr,max(lin(.5-dl.x,.05,max(e.x,e.y)*4.),lin(.5-dl.y,.05,max(e.x,e.y)*4.))*(1.-far)); float a=abs(abs(g.x)-hs.x*.5)-hs.x*.5; }
      #endif
      fr=mix(fr,.32,far); glass=1.-fr; nrm=normalize(wN+T*(fract(s*71.)-.5)*.03);
      #if WIN!=2
      if(shop){ vec3 d2=vec3(dir.x,dir.y,dir.z); vec2 gf=vec2(fract(u.x),clamp(u.y,.001,.999)); em=mix(goods(gf,d2/vec3(hs.x*2.,hs.y*2.,1.),seed+h1(id)),vec3(.6,.55,.45),far)*vec3(1.,.88,.7)*(.32+uLamp*.62)*glass; col=mix(vec3(.02,.025,.03),fc,fr); base=mix(wall,col,cov); em*=cov; glass*=cov; gSh=mix(1.,sh,cov); return; }
        const vec2 sz=vec2(1.); vec2 rf=clamp(g/cs+.5,.001,.999); 
      #else
        const vec2 sz=vec2(.55,.65); vec2 rf=clamp(u,.001,.999);
      #endif
      float k=fract(s*31.7);
      #if WIN==1
        float lt=uLit*.62; // kontorene er halvtomme i jula
      #else
        float lt=uLit;
      #endif
      float on=mix(smoothstep(s-.004,s+.004,lt)*(.42+.75*fract(k*23.)),lt*.7,far); vec3 warm=mix(vec3(1.,.62,.3),vec3(1.,.82,.58),k);
      #if WIN==1
        warm=mix(warm,vec3(.75,.88,1.),step(.72,k)*.8);
      #endif
      warm=mix(warm,vec3(.45,.62,1.)*(.75+.25*sin(uT*7.+k*40.)*sin(uT*2.3+k*9.)),step(k,.05));
      vec3 d2=dir/vec3(sz,1.), c=far>.98||fr>.98?vec3(.8):mix(room(rf,d2,1.15/sz.x*.6,mix(vec3(.95,.86,.7),vec3(.75,.85,.8),fract(k*5.)),fract(k*9.)),vec3(.8),far);
      float cu=.1+.16*fract(k*13.), cx=abs(u.x-.5)*2.; float cur=(1.-far)*step(1.-cx,cu*2.)*step(.35,fract(k*7.)); vec3 cc=mix(vec3(.8,.3,.25),vec3(.9,.85,.7),fract(k*3.))*(.45+.12*sin(u.x*90.));
      #if WIN==1
        cur=0.; if(fract(k*17.)<.45){ cur=(1.-far)*step(1.-.6*fract(k*29.),u.y); cc=vec3(.62,.61,.57)*(.86+.14*step(.3,fract(g.y*16.))); }
      #endif
      c=mix(c,cc,cur);
      #if WIN==2
        if(st==8){ vec2 dg=floor(vec2(g.x+g.y*.62,g.x-g.y*.62)*4.2+.5); float hq=h1(dg+seed*31.); vec3 gl=.5+.5*cos(6.28*(hq*.9+vec3(.02,.36,.68))); gl=mix(gl*gl,vec3(.95,.8,.45),.25+.3*step(.8,fract(hq*9.))); c=mix(gl,vec3(.6,.45,.42),far)*1.15; on=.75; warm=vec3(1.,.86,.72); }
      #endif
      em=warm*c*on*(.12+uLamp*1.02); col=mix(vec3(.012,.016,.02)+c*(.085+.06*cur)*(1.-uLamp*.8),fc,fr);
      #if WIN==2
        if(st==8) col=mix(c*.16+.01,fc,fr);
        // Adventsstjerne eller adventsstake i vinduet
        if(st!=8){ vec2 f2=rf, p2=(f2-vec2(.5,.56))*vec2(.85,1.); float a=atan(p2.x,p2.y)*7./6.2832, st2=abs(fract(a+.5)-.5)*2., r=length(p2); float star=smoothstep(.02,-.02,r-mix(.29,.12,st2))*step(.62,fract(k*11.));
        vec2 e2=vec2(f2.x*7.,f2.y); float x7=(floor(e2.x)+.5)/7., ch=.16+.26*(1.-abs(x7-.5)*2.); float fl=smoothstep(.055,.0,length(vec2((f2.x-x7)*.85,f2.y-ch-.05))), stk=step(abs(f2.x-x7),.012)*step(f2.y,ch); float arch=step(fract(k*11.),.34);
        float show=uLamp*(1.-far*.6); em=mix(em,vec3(1.7,.62,.2)*(1.-st2*.35),star*show); em+=(vec3(2.2,1.3,.5)*fl+vec3(.4,.25,.12)*stk)*arch*show; }
      #endif
      em*=1.-fr;
    }
    base=mix(wall,col,cov); em*=cov; glass*=cov; gSh=mix(1.,sh,cov); if(cov<.5) nrm=wN;
  }
  #else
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
  }
  #endif`;

// ---------- Kobling inn i Three.js-shaderne ----------
const shared = { uT: U.time, uNight: U.night, uCover: U.cover, uHeaven: U.heaven, uSunDir: U.sunDir, uSunCol: U.sunCol, uTop: U.top, uHor: U.hor, uNoise: U.noise, uFog: U.fog, uHaze: U.haze, uDens: U.dens, uOut: U.out, uSnow: U.snow, uWet: U.wet, uLamp: U.lamp, uCloud: U.cloud, uLit: U.lit, uSunI: U.sunI, uMirrorOn: U.mirrorOn, uAmb: U.amb, uLM: U.lightMap, uMirror: U.mirror, uDet: U.det, uMirrorM: U.mirrorM, uWind: U.wind, uLod: U.lod };
export const skyUniforms = shared;
// o: { det: overflate på vegger og tak (aL på punktene), nomap: dropp teksturen når overflaten er på, snow: mengde 0–1, ground: 1 vei | 2 fortau og plen | 3 terreng, sway: svai i vinden, glans: blankt der laget er glatt (eller overalt med glans: 2), lauv: blader på kort med maske, lod: bytter mellom nær (+) og fjern (−) utgave rundt U.lod ganger tallet, win: 1 kontor | 2 hus | 3 butikk | 4 leilighet, rim: lyskant på figurer }
export const fx = (mat, o) => { mat.fxo = { ...mat.fxo, ...o }; return mat; };
export const snowy = (mat, amount = 1) => fx(mat, { snow: amount });

function patch(s) {
  if (!(this.isMeshLambertMaterial || this.isMeshStandardMaterial || this.isMeshBasicMaterial)) return;
  const o = this.fxo || {}, L = quality().lv, basic = this.isMeshBasicMaterial, lit = !basic; Object.assign(s.uniforms, shared); s.uniforms.uSnA = { value: o.snow || 0 }; s.uniforms.uSway = { value: o.sway || 0 }; if (o.lod) s.uniforms.uLodK = { value: Math.abs(o.lod) };
  const def = `#define LV ${L}\n${basic ? '#define BASIC\n' : ''}#define WIN ${o.win === 4 ? 4 : o.win || 0}\n`;
  const det = !!(L && lit && (o.det || o.ground)), lay = det && !o.ground, glag = det && o.ground === 2, cut = L && o.win && o.win !== 3; // lay: laget står på punktene. cut: vinduene regnes ut, uten malt tekstur
  const va = !L && (!o.ground || o.ground === 3); // lav: dis per punkt, ikke per piksel
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vFW; ${va ? 'varying float vAir; uniform float uDens, uHaze;' : ''} ${lit ? 'varying vec3 vFN;' : ''} ${o.sway && L ? 'uniform float uT, uWind, uSway;' : ''} ${o.lauv ? 'attribute float aB;' : ''} ${o.lod ? 'uniform float uLod, uLodK; varying float vLod;' : ''} ${o.win ? 'attribute float aS; flat varying float vS;' : ''} ${lay || glag ? `attribute float aL; flat varying float vL; flat varying vec4 vK; const vec4 LAG[${DETS.length}]=vec4[${DETS.length}](${Object.values(LAG).map((v) => `vec4(${v.map((q) => q.toFixed(3))})`).join()});` : ''} ${cut ? `attribute vec4 aF; flat varying vec4 vF, vA, vB; const vec4 STIL[${STIL.length * 2}]=vec4[${STIL.length * 2}](${STIL.map((v) => `vec4(${v.slice(0, 4).map((q) => q.toFixed(3))}),vec4(${v.slice(4).map((q) => q.toFixed(3))})`).join()});` : ''}`)
    .replace('#include <fog_vertex>', `#include <fog_vertex>\n vFW=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz; ${va ? '{ float D=length(mvPosition.xyz), q=D*uDens; vAir=1.-1./(1.+q*q*1.3+D*uHaze*.22); }' : ''} ${o.win ? 'vS=aS;' : ''} ${glag ? 'vL=aL-1.; vK=LAG[int(max(vL,0.)+.5)];' : ''} ${lay ? 'vL=aL-1.; if(vL<-.5){ vL=4.; vec3 k0=vColor.rgb; if(k0.r>.09&&k0.r<.5&&k0.g<k0.r*.42&&k0.b<k0.r*.5) vL=10.; } vK=LAG[int(vL+.5)];' : ''} ${cut ? 'vF=aF; { int st=int(aF.x+.5)*2; vA=STIL[st]; vB=STIL[st+1]; if(vA.x<0.) vA.x+=aF.y; if(vA.y<0.) vA.y+=aF.z; }' : ''}`);
  if (lit) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
    vec3 wn0=objectNormal;
    #ifdef USE_INSTANCING
      wn0=mat3(instanceMatrix)*wn0;
    #endif
    vFN=mat3(modelMatrix)*wn0;`);
  if (o.sway && L) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      { float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17, a=max(transformed.y-.6,0.); a=a*a*uSway*uWind; transformed.x+=a*(sin(uT*1.3+ph)+.35*sin(uT*3.1+ph*2.+transformed.x)); transformed.z+=a*.7*sin(uT*1.1+ph*1.7); ${o.lauv ? 'float b=aB*uWind; transformed+=b*vec3(.022*sin(uT*4.1+position.x*7.+ph*9.),.03*sin(uT*3.3+position.z*6.+ph*7.),.022*cos(uT*3.7+position.y*8.+ph*5.));' : ''} }
    #endif`);
  if (o.lod) s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n { float D=distance(cameraPosition.xz,(modelMatrix*instanceMatrix[3]).xz)/(uLod*uLodK); vLod=clamp((D-.92)/.08,0.,1.); }');
  let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${def}${va ? 'varying float vAir;' : ''}${HEAD}${o.win ? `flat varying float vS; ${cut ? 'flat varying vec4 vF, vA, vB; float gSh=1.;' : ''} ${ROOM} ${WIN}` : ''}\n vec4 gLM=vec4(0.); float gWet=0., gSnow=0., gRut=0.;${lay || glag ? ' flat varying float vL; flat varying vec4 vK;' : ''}${o.lod ? ' varying float vLod;' : ''}${det ? '\n vec3 dN=vec3(0.);\n uniform highp sampler2DArray uDet;' : ''}`)
    .replace('#include <fog_fragment>', `if(!(dot(gl_FragColor.rgb,vec3(1.))<600.)) gl_FragColor.rgb=vec3(.3); // en ugyldig lysverdi får aldri slippe ut i bildet, der blir den til en lysende flekk
    #ifdef USE_FOG
      if(uOut>.5) gl_FragColor.rgb=${va ? 'mix(gl_FragColor.rgb,uFog,vAir)' : 'air(gl_FragColor.rgb,vFW)'};
    #endif`);
  if (lit) {
    if (o.lauv) f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); // normalene er bøyd ut fra krona, og skal ikke snus på baksiden
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      ${o.lod ? `{ float q=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(${o.lod > 0 ? 'q<vLod' : 'q>=vLod'}) discard; }` : ''}
      vec3 wP=vFW, wN=normalize(vFN); ${L ? 'vec4 n0=texture2D(uNoise,wP.xz*.021);' : `vec4 n0=vec4(.5); ${o.ground ? 'if(uSnow+uWet>.01) n0=texture2D(uNoise,wP.xz*.021);' : ''}`}
      if(uOut>.5){ ${va ? 'if(uLamp>.01)' : ''} gLM=cityLight(wP.xz+(1.-abs(wN.y))*wN.xz*1.4);
        ${o.ground === 1 ? 'gRut=ruts(wP.xz);' : ''}
        ${o.snow ? `if(uSnow>.01){ float up=smoothstep(.34,.72,wN.y+(n0.g-.5)*.35);
          ${o.ground === 1 ? `float s=up*(1.-gRut*.93)*(.45+.55*smoothstep(.28,.6,n0.r+n0.g*.3)); ${L ? 'float cr=texture2D(uNoise,wP.xz*.13).g; s*=.72+.5*cr;' : ''}` : o.ground ? 'float s=up*(.86+.14*n0.g);' : o.lauv ? 'vec3 gn=cross(dFdx(wP),dFdy(wP)); float q0=dot(diffuseColor.rgb,vec3(1.1,1.1,.5)), s=smoothstep(.25,.85,wN.y*.62+min(q0,.45)+(texture2D(uNoise,wP.xz*.71+wP.y*.37).g-.5)*.9)*(gn.y*dot(gn,cameraPosition-wP)>0.?.96:.5);' : 'float s=up;'}
          gSnow=clamp(uSnow*uSnA*s,0.,1.); vec3 sc=vec3(.71,.77,.86)*(.93+.1*n0.r);
          diffuseColor.rgb=mix(diffuseColor.rgb,sc,gSnow); }` : ''}
        ${det ? `float la=0.; { // overflaten: laget velges av fargen, og snøen har sitt eget
          vec3 k0=vColor.rgb; ${o.ground ? `vec2 du=wN.y>.5?wP.xz:vec2(wP.x+wP.z,wP.y); vec3 dT=vec3(1.,0.,0.), dB=vec3(0.,0.,1.); float sz=4.;
          ${o.ground === 3 ? 'if(k0.r>k0.g*1.1){ la=18.; sz=2.6; } else { la=5.; sz=2.4; }' : ''}${o.ground === 2 ? 'if(vL>-.5){ la=vL; sz=vK.x; } else if(k0.g>k0.r*1.12&&k0.g>k0.b*1.12){ la=5.; sz=2.4; } else if(k0.r<k0.b*1.7){ la=1.; sz=3.; }' : ''}` : `bool ax=abs(wN.x)>abs(wN.z), up=abs(wN.y)>.95; float sz=vK.x; la=vL;
          // vegger: langs og oppover. Skråtak: langs mønet og opp mot det, så steinen ligger riktig vei.
          vec3 dT=up?vec3(1.,0.,0.):normalize(vec3(wN.z,0.,-wN.x)), dB=up?vec3(0.,0.,-1.):normalize(cross(wN,dT)); vec2 du=up?wP.xz:vec2(ax?-wP.z*sign(wN.x):wP.x*sign(wN.z),-wP.y/max(length(wN.xz),.2)); if(!ax&&!up&&abs(wN.x)>.02) du.x=dot(wP,dT);`}
          vec4 t4=texture(uDet,vec3(du/sz,la)); vec3 t0=t4.rgb-.5, t1=${o.snow ? 'texture(uDet,vec3(wP.xz/3.7+.12*n0.rg,2.)).rgb-.5' : 't0'}; float near=1./(1.+distance(wP,cameraPosition)*.02), sw=min(gSnow*1.3,1.);
          float br=${glag ? 'vL>-.5?vK.y:la==5.?2.2:1.5' : o.ground ? 'la==5.?2.2:1.5' : 'vK.y'}; ${lay ? 'if(vK.w>0.){ float Y=dot(diffuseColor.rgb,vec3(.3,.55,.15)), sa=(t4.a-.5)*vK.w; diffuseColor.rgb=mix(diffuseColor.rgb,max(mix(vec3(Y),diffuseColor.rgb,1.+sa),0.),1.-sw); } if(!up){ float gr=texture2D(uNoise,vec2(dot(wP,dT)*.13,wP.y*.021)).r, g2=texture2D(uNoise,du*.031+.7).g; diffuseColor.rgb*=.8+.2*gr+.14*g2; }' : ''} diffuseColor.rgb*=1.+mix(t0.r*br,clamp(t1.r,-.2,.12)*.4,sw)*(.45+.55*near); vec2 nn=mix(t0.gb*${glag ? '(vL>-.5?vK.z:1.2)' : o.ground ? '1.2' : 'vK.z'},t1.gb*1.3,sw)*near; dN=dT*nn.x+dB*nn.y; }` : ''}
        ${det && o.ground > 1 ? 'if(la==5.){ float Y=dot(diffuseColor.rgb,vec3(.3,.6,.1)), d2=texture2D(uNoise,wP.xz*.0083).g; diffuseColor.rgb=mix(mix(vec3(Y),diffuseColor.rgb,.62)*mix(vec3(1.02,.92,.62),vec3(1.3,1.02,.62),smoothstep(.35,.75,n0.r*.6+d2*.4)),diffuseColor.rgb,min(gSnow*1.3,1.)); }' : ''}
        ${o.ground && (L || o.ground < 3) ? `if(uSnow+uWet>.01){ float pn=${L ? 'texture2D(uNoise,wP.xz*.037+.3).r' : 'n0.r'}, pud=smoothstep(.56,.68,pn${o.ground === 3 ? '-.1' : ''}); gWet=wN.y*max(uWet*(.55+.45*pud),uSnow*gRut*.62); diffuseColor.rgb*=1.-gWet*(.42+.2*pud*uWet); gWet*=1.-gSnow; }` : 'diffuseColor.rgb*=1.-uWet*.12;'}
      }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if(uOut>.5){
        
        #if LV==0
          float lh=max(wP.y-(wN.y>.6?.6:2.2),0.); reflectedLight.indirectDiffuse*=1.-gLM.a*${va ? '0.' : '.5'}; vec3 lamp=gLM.rgb*gLM.rgb*2.6*uLamp*(.72+.28*wN.y)/(1.+lh*(.3+lh*.16)); reflectedLight.indirectDiffuse+=diffuseColor.rgb*lamp;
        #else
        float occ=gLM.a, hg=exp(-max(wP.y-.4,0.)*.34);
        ${cut ? 'reflectedLight.directDiffuse*=gSh;' : ''} reflectedLight.indirectDiffuse*=1.-occ*mix(.42,.62*hg,step(wN.y,.5)); reflectedLight.directDiffuse*=1.-occ*.18*hg;
        reflectedLight.directDiffuse*=1.-uCloud*smoothstep(.45,.62,texture2D(uNoise,wP.xz*.00085+uT*vec2(.0011,.0007)).r);
        vec3 lamp=gLM.rgb*gLM.rgb*2.6;
        lamp*=uLamp*exp(-max(wP.y-(wN.y>.6?.6:2.2),0.)*.42)*(.72+.28*wN.y); vec3 dS=wP-vec3(0.,9.,-486.); lamp+=vec3(1.,.62,.3)*exp(-dot(dS,dS)*.0035)*.85*uLamp; // flomlys på stavkirken
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*lamp;
        #endif
        ${o.lauv ? 'reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*uSunI*(.1+.75*pow(max(dot(normalize(wP-cameraPosition),uSunDir),0.),3.))*(1.-gSnow)*(1.-gLM.a*.5);' : ''} // lyset skinner gjennom bladene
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
      ${o.glans && L ? `if(${lay && o.glans < 2 ? `vL>${DETS.indexOf('glatt') - 0.5}&&` : ''}uOut>.5){ vec3 V=normalize(wP-cameraPosition), gn=normalize(wN), r=reflect(V,gn); float fr=.05+.6*pow(1.-max(dot(-V,gn),0.),4.); r.y=max(r.y,.02-.2*r.y); vec3 l2=gLM.rgb*gLM.rgb*uLamp; vec3 rc=skyG(r)*(r.y>.0?1.:.5)*(1.-.35*gLM.a)+l2*.5+uSunCol*uSunI*(pow(max(dot(reflect(V,gn),uSunDir),0.),70.)*2.2); outgoingLight+=rc*fr*(1.-gSnow); }` : ''}
      ${o.win ? `if(glass>.01&&uOut>.5){ vec3 V=normalize(wP-cameraPosition), r=reflect(V,wN); float fr=${o.win === 1 ? '.3' : '.12'}+.75*pow(1.-max(dot(-V,wN),0.),3.); r.y=abs(r.y); 
        #if LV==0
          vec3 rc=mix(uHor,uTop,min(r.y*1.6,1.))*.9;
        #else
          vec3 rc=skyG(r)*.85+uSunCol*uSunI*pow(max(dot(r,uSunDir),0.),260.)*3.; float cl=smoothstep(.45,.7,texture2D(uNoise,r.xz/(r.y+.35)*.09+uT*.002).r); rc=mix(rc,rc*1.25+.05*(1.-uNight),cl*.5);
        #endif
        outgoingLight=mix(outgoingLight,rc,fr*glass*(1.-.65*uLamp*step(.05,dot(totalEmissiveRadiance,vec3(1.))))); }` : ''}
      #include <opaque_fragment>`);
    if (lay && o.nomap) f = f.replace('#include <map_fragment>', 'diffuseColor.rgb*=.86;'); // kledningen har egen overflate
    if (det) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+mat3(viewMatrix)*dN);');
    if (cut) f = f.replace('#include <map_fragment>', o.win === 1 ? 'diffuseColor.rgb*=vec3(.56,.62,.68);' : o.win === 4 ? 'diffuseColor.rgb*=vec3(.86,.82,.75);' : '').replace('#include <emissivemap_fragment>', '{ vec3 em=vec3(0.), nn=vec3(0.); windows(vMapUv,wP,wN,vS,vF,diffuseColor.rgb,em,nn); totalEmissiveRadiance=em; if(dot(nn,nn)>.1) normal=normalize(mat3(viewMatrix)*nn); }');
    else if (o.win) f = f.replace('#include <emissivemap_fragment>', `{ vec3 em=vec3(0.); vec4 mk=texture2D(emissiveMap,vEmissiveMapUv); windows(vMapUv,wP,wN,vS,mk.r,diffuseColor.rgb,em); totalEmissiveRadiance=em; }`);
  }
  s.fragmentShader = f;
}
const key = function () { return this.isMeshLambertMaterial || this.isMeshStandardMaterial || this.isMeshBasicMaterial ? `gta${quality().lv}${JSON.stringify(this.fxo || 0, (k, v) => (k === 'snow' || k === 'sway' ? !!v : k === 'lod' ? Math.sign(v) : v))}` : ''; };
THREE.Material.prototype.onBeforeCompile = patch; THREE.Material.prototype.customProgramCacheKey = key;
// ShaderMaterial arver ShaderMaterial.prototype → Material.prototype og hoppes over i patch().
export { TAU };
