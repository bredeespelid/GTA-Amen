// Realistiske mennesker nær kameraet: én sammenhengende kropp med skjelett, foto-hud, hår, ansiktsuttrykk og klær.
// Formene ligger i figurer/ (laget av tools/figurer/bygg.py, se docs/FIGURER.md) og hentes når de trengs. Til de er
// lastet, langt unna og på lav grafikk tegnes folk av figure.js, så spillet virker likt om noe ikke lar seg hente.
import * as THREE from 'three';
import { G, clamp } from './util.js';
import { quality } from './shade.js';
import { reach } from './figure.js';
import { B, NB, sy } from './sy.js';
import { myktHaar, STIL, FESTE } from './haar.js';
import { syBak, harTråd, glem } from './traad.js'; import { engang } from './minne.js';

const REF = new URL('../figurer/', import.meta.url).href, IDENT = new THREE.Matrix4();
// Beina i skjelettet, i samme rekkefølge som i bygg.py. L er figurens venstre side (pluss x).
const ARM = ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger0', 'Finger01', 'Finger1', 'Finger11', 'Finger3', 'Finger31'], LEG = ['Thigh', 'Calf', 'Foot', 'Toe0'];
export { B };
const PAR = [-1, 0, 1, 2, 3, 4, 5, 5, ...[0, 1].flatMap((s) => { const a = B.arm[s]; return [3, a, a + 1, a + 2, a + 3, a + 4, a + 3, a + 6, a + 3, a + 8]; }), ...[0, 1].flatMap((s) => { const a = B.leg[s]; return [0, a, a + 1, a + 2]; })];

// ---------- Hvem ser ut som hva ----------
// hår: samme navn som look.hs. hud og haar er fargene i teksturen, så figuren på avstand får samme farger.
const HODER = {
  m1: { hs: 'curly', hud: 0xd9a584, haar: 0x2a1c14 }, m2: { hs: 'short', hud: 0xe0ad8c, haar: 0xb89a68 }, m3: { hs: 'short', hud: 0xd3a08a, haar: 0x33201a }, m4: { hs: 'short', hud: 0x5c3a28, haar: 0x15100e }, m5: { hs: 'short', hud: 0x9a6a48, haar: 0x2a1c14 }, m6: { hs: 'bald', hud: 0xdc9c80, haar: 0x6a5a50 }, m7: { hs: 'short', hud: 0xc98a74, haar: 0x9a948e, old: 1 }, m8: { hs: 'short', hud: 0xc98d72, haar: 0x5a544e, beard: 0xb0a89e, old: 1 }, m9: { hs: 'curly', hud: 0x8a5a3c, haar: 0x1c1410, beard: 0x1c1410 }, m10: { hs: 'short', hud: 0xcf9a5e, haar: 0x15100e }, verge: { hs: 'bald', hud: 0xd49878, haar: 0x4a3224, old: 1 },
  f1: { her: 1, hs: 'pony', hud: 0xe0ac8a, haar: 0xc49a5e }, f2: { her: 1, hs: 'pony', hud: 0xd9a488, haar: 0x33231c }, f3: { her: 1, hs: 'bob', hud: 0xd6a482, haar: 0x5a4634 }, f4: { her: 1, hs: 'bob', hud: 0xd9a27e, haar: 0x1c1214 }, f5: { her: 1, hs: 'bun', hud: 0xe2b092, haar: 0xb8925e }, f6: { her: 1, hs: 'long', hud: 0xd6a080, haar: 0x7a4a2c }, f7: { her: 1, hs: 'short', hud: 0x9a6a42, haar: 0x15100e }, f8: { her: 1, hs: 'curly', hud: 0xd09a66, haar: 0x1c1410 }, f9: { her: 1, hs: 'bun', hud: 0xd9a282, haar: 0x3a2418 },
};
const avst = (a, b) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255)) / 255, NARHET = { pony: 'bun', bun: 'pony', braids: 'pony', curly: 'short', long: 'pony', bob: 'short', bald: 'short', short: 'curly' };
const herav = (k) => k.her ?? (k.long || ['long', 'bob', 'bun', 'braids'].includes(k.hs));
function velgHode(k, seed) {
  if (k.hode) return k.hode; if (k.dummy) return 'm6'; const her = !!herav(k), hs = k.hs || (k.long ? 'long' : 'short'); let best = 1e9, ut = her ? 'f1' : 'm3', i = 0;
  for (const id in HODER) { const h = HODER[id]; if (!!h.her !== her) continue; const s = avst(k.skin ?? 0xe3ab82, h.hud) * 2.2 + (k.hair === null || k.hair === undefined ? 0 : avst(k.hair, h.haar) * 1.1) + (h.hs === hs ? 0 : NARHET[hs] === h.hs ? 0.35 : 0.7) + (!!k.beard === !!h.beard ? 0 : 0.6) + (Math.sin(seed * 7.1 + i++ * 2.3) + 1) * 0.13; if (s < best) { best = s; ut = id; } }
  return ut;
}
// Klær: hvilken kropp som passer til antrekket. x er plagg som lages her (skjørt, stola, lue …), se plagg.js.
function velgKropp(k, seed) {
  if (k.kropp) return k.kropp; const her = !!herav(k), r = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1, av = (...a) => a[Math.floor(r * a.length)], bar = k.sleeve !== undefined && k.sleeve === k.skin;
  if (k.robe) return 'mkjole'; const dress = k.suit || k.tie !== undefined;
  if (!her) { if (k.vest) return 'mvest'; if (dress) return 'mdress'; if (k.hood) return 'mhette'; if (k.jacket !== undefined) return k.stoff === 'dongeri' ? 'mdongeri' : k.hode ? 'mjakke' : av('mjakke', 'mdongeri', 'mtweed', 'mvams'); if (bar) return 'mtskjorte'; if (k.band !== undefined || k.hode) return 'mgenser'; return av('mgenser', 'mskjorte', 'mhette', 'mgenser'); }
  if (k.vest) return 'fbluse'; if (dress) return k.skirt !== undefined ? 'fdrakt' : 'fdress'; if (k.hood) return 'fhette'; if (k.jacket !== undefined) return k.skirt !== undefined ? 'fdrakt' : k.hode ? 'fjakke' : av('fjakke', 'fblazer', 'fcardigan'); if (bar) return k.skirt !== undefined && !k.long2 ? 'fsommer' : 'ftskjorte'; if (k.skirt !== undefined) return k.long2 ? 'fgenser' : k.band !== undefined ? 'fskjort' : av('fskjort', 'fbluse', 'fkjole'); if (k.band !== undefined || k.hode) return 'fgenser'; return av('fgenser', 'fskjorte', 'fcardigan');
}

// ---------- Henting ----------
const lager = new Map(); let feil = 0, paa = 0, gang = 0; const MAKS = 4, ko = [];
const neste = () => { while (paa < MAKS && ko.length) { paa++; ko.shift()().finally(() => { paa--; neste(); }); } };
const iko = (fn, foran) => new Promise((ok, nei) => { ko[foran ? 'unshift' : 'push'](() => fn().then(ok, nei)); neste(); });
// Hver del er én fil med nettet og bildene etter hverandre: lengde, JSON med [start, lengde], så delene.
async function hent(fil, foran) {
  const b = await iko(async () => { const q = await fetch(REF + fil + '.bin'); if (!q.ok) throw new Error(fil + ' ' + q.status); return q.blob(); }, foran), n = new DataView(await b.slice(0, 4).arrayBuffer()).getUint32(0, true), h = JSON.parse(await b.slice(4, 4 + n).text()), ut = {}; for (const k in h) ut[k] = b.slice(4 + n + h[k][0], 4 + n + h[k][0] + h[k][1], k === 'geo' ? '' : 'image/webp'); return ut;
}
async function nett(blob) {
  const b = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { '<i2': Int16Array, '<u2': Uint16Array, '|i1': Int8Array, '|u1': Uint8Array };
  for (const k in h.tab) { const [o, len, t] = h.tab[k]; h[k] = new T[t](b, 4 + n + o, len); } return h;
}
// Bildene finnes i tre størrelser: 2 hele, 1 passer for telefon, 0 er halvparten av det igjen, til folk så langt unna at man ikke ser forskjell.
const NAR = 12, trinn = (nær) => (quality().lv > 1 ? 2 : nær ? 1 : 0);
async function rute(b, tr) {
  const o = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  try { let im = await createImageBitmap(b, o); const k = tr > 1 ? 1 : (im.height > 700 ? 2 : 1) * (tr ? 1 : 2); if (k > 1) { const w = im.width / k, h = im.height / k; im.close?.(); im = await createImageBitmap(b, { ...o, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); } return [im, true]; } catch { return [await new Promise((ok, nei) => { const e = new Image(); e.onload = () => ok(e); e.onerror = nei; e.src = URL.createObjectURL(b); }), false]; }
}
const sett = (t, [im, snu]) => { t.image = im; t.flipY = !snu; t.anisotropy = quality().lv < 2 ? 2 : 6; t.needsUpdate = true; if (im.close) engang(t); return t; };
async function bilde(b, farge, tr) {
  const t = new THREE.Texture(); t.kilde = b; t.colorSpace = farge ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return sett(t, await rute(b, tr));
}
// Bytter størrelse på bildene til én del om gangen, etter hvor nær den er.
let bytter = false;
async function bytt(q, tr) {
  bytter = true; q.tr = tr; try { const T = [q.v.a, q.v.nt, q.v.m].filter((t) => t.kilde), L = await Promise.all(T.map((t) => rute(t.kilde, tr))); T.forEach((t, i) => { if (q.borte) { L[i][0].close?.(); return; } t.dispose(); sett(t, L[i]); G.renderer.initTexture(t); }); } catch { /* beholder det vi har */ } bytter = false;
}
function velgStr() {
  if (bytter) return; const nå = tid(); let ned = null; for (const q of lager.values()) { if (!q.v) continue; const siden = nå - (q.nær ?? -99), tr = trinn(siden < 40); if (tr > q.tr) { bytt(q, tr); return; } if (tr < q.tr) ned = q; } if (ned) bytt(ned, trinn(false));
}
let hvitT; const hvit = () => hvitT || ((hvitT = new THREE.DataTexture(new Uint8Array([128, 128, 40, 255]), 1, 1)), (hvitT.needsUpdate = true), hvitT);
async function last(id, foran, tr) {
  const d = await hent(id, foran), hode = id[0] === 'h', [h, a, n, m] = await Promise.all([nett(d.geo), bilde(d.farge, true, tr), bilde(d.normal, false, tr), d.ekstra ? bilde(d.ekstra, false, tr) : hvit()]); Object.assign(h, { id, a, nt: n, m });
  if (hode) { const N = h.n, K = h.morf.length / 3 / N, d = new Uint16Array(N * K * 4), f = THREE.DataUtils.toHalfFloat; for (let i = 0; i < N * K; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = h.morf[i * 3 + c] ? f(h.morf[i * 3 + c] / 1e5) : 0; h.mt = new THREE.DataTexture(d, N, K, THREE.RGBAFormat, THREE.HalfFloatType); h.mt.needsUpdate = true; h.morf = null; for (const t of [a, n, m]) G.renderer.initTexture(t); }
  return h;
}
// Gir delen om den er klar. Hvis ikke, begynner hentingen, og figuren tegnes på gamlemåten så lenge.
function del(id, foran) { let q = lager.get(id); if (!q) { lager.set(id, (q = { v: null, tr: trinn(foran), nær: foran ? tid() : -99 })); gang++; last(id, foran, q.tr).then((v) => (q.v = v)).catch((e) => { if (!feil++) console.warn('Figurer: ' + e.message); q.feil = true; }).finally(() => { gang--; q.sist = tid(); }); } q.sist = tid(); return q.v; }
// Hoder og klær ingen har brukt på en stund, ryddes bort. De hentes igjen fra telefonens eget lager når de trengs.
const SPAR = 14;
export function ryddDeler(nå) {
  if (lager.size <= SPAR) return; const bruk = new Set(); for (const a of alle) { bruk.add('h-' + a.hid); bruk.add('k-' + a.kid); }
  const L = [...lager].filter(([id, q]) => q.v && !bruk.has(id) && nå - q.sist > 60).sort((a, b) => a[1].sist - b[1].sist); for (const [id, q] of L) { if (lager.size <= SPAR) break; for (const t of [q.v.a, q.v.nt, q.v.m, q.v.mt]) if (t && t !== hvitT) t.dispose(); q.borte = true; lager.delete(id); glem(id); }
}

// ---------- Materiale ----------
const VS = `attribute vec4 aD; varying vec3 vR; varying vec2 vU; flat varying vec3 vD; varying float vA; uniform sampler2D uMorf; uniform float uMw[12]; uniform float uFat; uniform vec4 uDet; uniform int uHn;`; // uDet: 1 enkelt eller 2 fullt nærbilde, hårfestet til Jonas, det myke hårlaget er framme, skjevt smil
// Fyldig eller slank kropp: huden og klærne flyttes langs normalen, mest rundt magen.
const FORM = `{ float a=aD.x, y=position.y; if(a>7.5){ float w=a<8.5||a>15.5?.13+.16*exp(-pow((y-1.06)/.17,2.))*(.55+.45*normal.z):a<9.5?.1:a<10.5?.13*smoothstep(.1,.8,y):0.; w*=smoothstep(1.56,1.40,y); transformed+=vec3(normal.x,normal.y*.3,normal.z)*uFat*w; } }`;
const FS = /* glsl */ `varying vec3 vR; varying vec2 vU; flat varying vec3 vD; varying float vA; uniform sampler2D uHa, uHn2, uHt, uKa, uKn, uKm; uniform vec3 uTo[4], uX[12], uHud, uHaar, uHansk, uTights, uB1, uB2; uniform vec4 uTa, uLys; uniform vec3 uDukke; uniform vec4 uDet; uniform float uStrikk, uKne, uSlips, uErme, uTi, uHa2, uSkinn;
  float aSkin=0., aHair=0., aRgh=.8, aRim=.8; vec3 aNm=vec3(0.,0.,1.); 
  float lf(float l, float m, vec3 t){ return pow(clamp(l/m,.02,2.4),mix(1.,.42,smoothstep(.12,.6,dot(t,vec3(.3,.6,.1))))); } // lyse klær får mildere folder enn mørke, som i virkeligheten
  float aEye=0.;
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.99,78.23)),dot(i+vec2(1.,0.),vec2(12.99,78.23)),dot(i+vec2(0.,1.),vec2(12.99,78.23)),dot(i+1.,vec2(12.99,78.23))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
  // Ansiktsmalen er lik for alle: nese, kinn og ører ligger på faste steder i teksturen.
  void hudNaer(inout vec3 c){ vec2 f=vec2(abs(vU.x-.5),1.-vU.y);
    float nese=exp(-dot((f-vec2(0.,.338))/vec2(.030,.022),(f-vec2(0.,.338))/vec2(.030,.022))), kinn=exp(-dot((f-vec2(.105,.345))/vec2(.045,.040),(f-vec2(.105,.345))/vec2(.045,.040))), ore=exp(-dot((f-vec2(.248,.35))/vec2(.03,.06),(f-vec2(.248,.35))/vec2(.03,.06))), lokk=exp(-dot((f-vec2(.072,.283))/vec2(.034,.012),(f-vec2(.072,.283))/vec2(.034,.012)));
    float fl=vn(vU*90.)*.6+vn(vU*210.)*.4; c*=mix(vec3(1.),vec3(1.10,.86,.84),clamp(nese*.55+kinn*.6+ore*.8,0.,1.)*(.7+.6*fl)); c*=.955+.09*fl; c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(1.55,.86,.60),.6*lokk); c*=1.-.08*lokk;
    float fw=max(length(dFdx(vU)),length(dFdy(vU))), k=smoothstep(.0016,.0004,fw); vec2 q=vU*950.; float e=.35, a=vn(q); aNm.xy+=vec2(a-vn(q+vec2(e,0.)),a-vn(q+vec2(0.,e)))*.55*k; aRgh=clamp(aRgh-.05-.10*nese+(a-.5)*.16*k,.3,.8); }
  vec3 haarF(){ return mix(uHaar/dot(uHaar,vec3(.3,.6,.1)),vec3(1.),.22); }
  // Gult skjær fra det lyse håret i teksturen dempes mot hud eller hår.
  void gult(inout vec3 c, float hud){ vec2 f=vec2(abs(vU.x-.5),1.-vU.y); float y=smoothstep(.52,.34,c.b/max(c.g,.01)); vec3 L=vec3(.3,.6,.1); float m=smoothstep(.115,.150,f.x); if(hud>.5) c=mix(c,dot(c,L)*mix(vec3(1.52,.80,.55),haarF(),m),y*mix(.8,.6,m)*(1.-smoothstep(.36,.40,f.y))); else c=mix(c,min(dot(c,L),.32)*haarF(),y*.65); }
  // Jonas: hår og hud går over i hverandre etter en linje i teksturen, ikke etter trekantene i nettet.
  const vec2 HF[9]=vec2[9](${FESTE.map((q) => `vec2(${q.map((x) => x.toFixed(4))})`)});
  float feste(vec2 f){ float m=9., s=1.; for(int i=0;i<8;i++){ vec2 a=HF[i], b=HF[i+1]-a, q=f-a; float d=length(q-b*clamp(dot(q,b)/dot(b,b),0.,1.)); if(d<m){ m=d; s=b.x*q.y-b.y*q.x<0.?1.:-1.; } } return m*s; }
  float jonas(inout vec3 c, float P){ vec2 f=vec2(abs(vU.x-.5),1.-vU.y); vec3 L=vec3(.3,.6,.1); float d=feste(f), l=dot(c,L), gul=smoothstep(.55,.34,c.b/max(c.g,.01));
    float n=vn(vec2(f.x*420.-f.y*160.,f.y*150.+f.x*90.)), n2=vn(vU*330.);
    float bak=smoothstep(.215,.245,f.x)*smoothstep(.27,.30,f.y), h=mix(smoothstep(-.007,.012,d+(n-.5)*.018+(n2-.5)*.008)*(1.-smoothstep(.315,.345,f.y+(n-.5)*.02)),P>3.5?1.:gul,bak);
    // Det flate, gule feltet innenfor linjen får strå og samme farge som håret.
    float flat_=(1.-smoothstep(.030,.075,d))*(1.-bak); vec3 hc=mix(c,min(l,.32-.15*flat_)*haarF(),max(gul*.65,flat_*.95)); hc*=mix(1.,.30+.75*n+.35*n2,flat_);
    float bryn=(1.-smoothstep(.13,.15,f.x))*(1.-smoothstep(.325,.35,f.y)), sideskjegg=smoothstep(.29,.33,f.y)*smoothstep(.155,.175,f.x)*(1.-smoothstep(.37,.42,f.y))*(1.-bak);
    vec3 hu=c*uHud; hu=mix(hu,l*vec3(1.62,.80,.52),max(gul*.8*bryn,.75*smoothstep(-.035,-.012,d)*(1.-smoothstep(.31,.36,f.y))*(1.-bak))); hu=mix(hu,min(l,.26)*(.55+.7*n)*haarF(),gul*.75*sideskjegg); 
    // Huden like utenfor hårfestet får tynne røtter i hårets farge. Brynene får også litt av den.
    float rot=smoothstep(-.026,.002,d+(n-.5)*.020)*(1.-smoothstep(.30,.34,f.y))*(1.-bak); hu=mix(hu,min(l,.34)*(.55+.55*n)*haarF(),rot*.85);
    vec2 bv=(f-vec2(.072,.250))/vec2(.062,.022); hu=mix(hu,l*haarF(),.55*exp(-dot(bv,bv)*dot(bv,bv))*smoothstep(.36,.16,l));
    // Skjegget: litt dypere og rødere, så det hører sammen med håret.
    float sk=gul*smoothstep(.35,.39,f.y)*(1.-smoothstep(.54,.58,f.y))*(1.-smoothstep(.20,.215,f.x)); hu=mix(hu,l*haarF(),sk*.4);
    c=mix(hu,hc,h); return max(max(h,rot*.9),sk*.75); }
  void oyeNaer(inout vec3 c){ vec2 d=vec2(vU.x-.262,1.-vU.y-.930); float r=length(d); aEye=1.; float iris=smoothstep(.0205,.0185,r); vec3 m=vec3(dot(c,vec3(.3,.6,.1))); c=mix(c*vec3(1.02,.98,.96),mix(m,c,1.35)*1.55,iris*smoothstep(.005,.008,r)); c*=1.-.55*smoothstep(.0165,.0200,r)*smoothstep(.0245,.0205,r); c*=mix(1.,.62,smoothstep(.022,.045,r)); aRgh=.07; }
  float hs1(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
  // Norsk bærestykke: ringer med mønster rundt halsen, og lus nedover.
  vec4 strikk(vec3 p){ vec3 q=p-vec3(0.,uStrikk>1.5?1.445:1.515,uStrikk>1.5?-.055:-.012); float r=length(q*vec3(1.,.86,1.)), an=atan(q.x,q.z), n=120., c=an/6.2832*n, m=0.; vec3 k=uB1;
    float fx=fract(c*2.), ro=(r-.105)/.0085+abs(fx-.5)*.55, ri=floor(ro), h=floor(ro*2.)*.5, ci=floor(c), x=floor(c*2.)*.5, s=abs(mod(x+.25,8.)-4.), t=abs(mod(x+.25,4.)-2.); // masker som små V-er, to per rute
    if(ri<0.) m=0.; else if(ri<1.) m=1.; else if(ri<2.) m=step(mod(ci,2.),.5); else if(ri<3.){ m=1.; k=uB2; } else if(ri<4.) m=0.; else if(ri<9.){ float d=h-4.+.25; m=max(step(abs(s-d),.62),step(abs(s-(5.-d)),.62)); m=max(m,step(abs(s-.0)+abs(d-2.5),.9)); } else if(ri<10.) m=0.; else if(ri<11.){ m=1.; k=uB2; } else if(ri<12.) m=step(mod(ci,2.),.5); else if(ri<15.) m=step(t,(15.-h)*.55);
    else { float yy=p.y/.0062+abs(fract(an/6.2832*252.)-.5)*.6, xx=floor(an/6.2832*126.); yy=floor(yy); m=step(mod(xx+3.*mod(floor(yy/6.),2.),6.),.5)*step(mod(yy,6.),1.5)*step(p.y,1.42)*step(.93,p.y)*(vD.x<8.5?1.:0.)*.9; }
    float fw=max(fwidth(an)*n/6.2832,fwidth(r)/.0085); if(fw>4.) fw=1.; m=mix(clamp(m,0.,1.),ri<15.?.45*step(0.,ri):.03,smoothstep(.7,2.,fw)); return vec4(k,m); }
  // Fire prøver per bildepunkt gir myke kanter, og maskene får litt skygge på nært hold.
  vec4 strikkAA(vec3 p, vec3 bunn){ vec3 dx=dFdx(p)*.25, dy=dFdy(p)*.25, s=vec3(0.); vec4 a=strikk(p+dx+dy), b=strikk(p-dx+dy), c=strikk(p+dx-dy), d=strikk(p-dx-dy); s=mix(bunn,a.rgb,a.a)+mix(bunn,b.rgb,b.a)+mix(bunn,c.rgb,c.a)+mix(bunn,d.rgb,d.a);
    float n=atan(p.x,p.z+(uStrikk>1.5?.055:0.))/6.2832*240., v=fract(p.y/.0044+abs(fract(n)-.5)*1.1), f=fwidth(n); return vec4(s*.25*(1.-.22*smoothstep(.55,1.,v)*smoothstep(.7,.25,f)),1.); }`;
const MAP = `{ vec2 dx=dFdx(vU), dy=dFdy(vU); float P=vD.x; vec3 c; float al=1.;
  if(P<7.5){ if(P>.5&&P<1.5){ vec4 h=textureGrad(uHt,vU,dx,dy); al=h.g; c=uHaar*h.r*2.; aHair=1.; aRgh=.6; aRim=.25; 
      #ifndef MYKT
      if(uDet.z>.5){ if(h.g<.74) discard; al=1.; } // bare den tette kjernen; kantene tegnes i det myke laget
      #endif
      if(uDet.x>.5){ float k=clamp(max(h.r,.30*(1.-al)+.12)*1.9,0.,1.6); c=mix(uHaar,vec3(dot(uHaar,vec3(.3,.6,.1))),.14)*mix(.30,1.45,k*k*(1.6-.6*min(k,1.))*.8); } }
    else if(P>5.5){ c=mix(uHaar,vec3(dot(uHaar,vec3(.3,.6,.1))),.1)*vD.y*1.15; al=vA*smoothstep(8.,2.2,length(vViewPosition)); aHair=1.; aRgh=.6; aRim=.2; }
    else if(P>4.5){ c=vec3(.03,.025,.03); aRgh=.25; }
    else { c=textureGrad(uHa,vU,dx,dy).rgb; vec3 n=textureGrad(uHn2,vU,dx,dy).rgb; aNm=vec3(n.rg*2.-1.,1.); aRgh=mix(.72,.36,n.b); if(uDet.y>.5&&(P<.5||P>2.5)&&vU.y>.40){ float h=jonas(c,P); vec3 hc=c; float r0=aRgh; if(uDet.x>1.5) hudNaer(c); c=mix(c,hc,h); aRgh=mix(aRgh,.6,h); aNm.xy=mix(aNm.xy,vec2(n.rg*2.-1.),h); aSkin=1.-h; aHair=h; aRim=mix(.8,.3,h); }
      else if(P<.5||P>2.5&&P<3.5){ aSkin=1.; float h=0.; vec3 hc=c; c*=uHud;
        if(uDet.x>.5){ if(uDet.y<.5) h=(1.-smoothstep(.05,.10,dot(c,vec3(.3,.6,.1))))*(1.-smoothstep(3.,4.,c.r/max(c.g,.001)))*step(.135,abs(vU.x-.5)); // Lydia: hår som er malt på trekanter med hud
          else gult(c,1.); if(uDet.x>1.5) hudNaer(c); c=mix(c,hc,h); aSkin=1.-h; aHair=h; aRim=mix(.8,.35,h); aRgh=mix(aRgh,.6,h); } } else if(P>3.5){ aHair=1.; aRgh=.6; aRim=.35; if(uDet.x>.5) gult(c,0.); } else { aRgh=.12; aNm=vec3(0.,0.,1.); c*=.9; if(uDet.x>.5) oyeNaer(c); } } }
  else if(P<15.5){ c=textureGrad(uKa,vU,dx,dy).rgb; vec3 n=textureGrad(uKn,vU,dx,dy).rgb, m=textureGrad(uKm,vU,dx,dy).rgb; aNm=vec3(n.rg*2.-1.,1.); float sk=min(m.r,m.b), l=dot(c,vec3(.25,.65,.1)); vec4 w=clamp(vec4(m.r-sk,m.g,m.b-sk,sk),0.,1.); float sum=w.x+w.y+w.z+w.w, hud=1.-smoothstep(.3,.62,sum); w*=(1.-hud)/max(sum,.05); if(w.x+w.y>.5&&uErme<.5){ float q=w.x+w.y; w.y=q*smoothstep(.35,.65,w.y/q); w.x=q-w.y; }
    aRgh=mix(.92,.5,n.b*(1.-hud)); vec4 ly=uLys; if(uErme>.5&&P>8.5&&P<9.5){ if(w.x>w.y) ly.y=ly.x; w.y+=w.x; w.x=0.; }
    if(uStrikk>1.5&&vR.y>1.43&&length(vR.xz-vec2(0.,-.055))<.1){ w.y+=w.x; w.x=0.; }
    vec3 t0=uTo[0]; if(uStrikk>.5&&P<9.5){ t0=strikkAA(vR,t0).rgb; }
    if(uSlips>.5&&P<8.5&&vR.z>.03&&vR.y>1.262&&vR.y<1.515&&abs(vR.x)<min(.017+(1.5-vR.y)*.075,(vR.y-1.262)*.6)) t0=uB1;
    vec3 t2=uTo[2]; if(uKne>.5&&P>9.5&&P<10.5) t2=mix(vec3(.72,.70,.65),t2,smoothstep(.475,.485,vR.y));
    vec3 ut=c; ut=mix(ut,t0*lf(l,ly.x,t0),w.x*uTa.x); ut=mix(ut,uTo[1]*lf(l,ly.y,uTo[1]),w.y*uTa.y); ut=mix(ut,t2*lf(l,ly.z,t2),w.z*uTa.z); ut=mix(ut,uTo[3]*clamp(l/uLys.w,.35,1.12),w.w*uTa.w);
    aSkin=hud; vec3 h=c*uHud*uHansk; if(P>11.5&&uHa2>.5){ h=uHansk*(.6+.8*l); aSkin=0.; aRgh=.95; } if(P>9.5&&P<10.5&&uTi>.5){ h=uTights*clamp(l/.4,.4,1.6); aSkin=0.; aRgh=.8; } ut=min(ut,vec3(.8)); c=mix(ut,h,hud); if(uSkinn>.5) aRgh=mix(aRgh,.38,w.x); if(P<8.5&&vR.y>1.3) aSkin*=1.; }
  else { int k=int(P-15.5); c=uX[k]*vD.y; aRgh=vD.z; float fw=max(length(dx),length(dy)); if(aRgh>.75){ vec2 q=vU*vec2(260.,260.); c*=1.+.10*sin(q.x)*sin(q.y)*smoothstep(.006,.0015,fw)*1.; } }
  if(uDukke.x>0.&&(P<7.5||aSkin>.5)){ c=uDukke; aSkin=aHair=0.; aRgh=.42; aNm=vec3(0.,0.,1.); al=1.; } // utstillingsdukke
  diffuseColor.rgb*=c; diffuseColor.a=al; }`;
const NORM = `if(abs(aNm.x)+abs(aNm.y)>.002){ vec3 q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition); vec2 s0=dFdx(vU), s1=dFdy(vU); vec3 a=cross(q1,normal), b=cross(normal,q0), T=a*s0.x+b*s1.x, Bt=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(Bt,Bt)), k=d==0.?0.:inversesqrt(d)*faceDirection; normal=normalize(T*(aNm.x*k)+Bt*(aNm.y*k)+normal*aNm.z); }`;
// Huden slipper lyset litt rundt kanten av skyggen, og blir varm der. Hår får en myk glans på tvers av hodet.
const LYS = `
  #if NUM_DIR_LIGHTS>0
    { vec3 L=directionalLights[0].direction, C=directionalLights[0].color; float nl=dot(normal,L); if(aSkin>.01) reflectedLight.directDiffuse+=aSkin*C*vec3(.42,.13,.07)*max(0.,(nl+.45)/1.45-max(nl,0.))*BRDF_Lambert(diffuseColor.rgb); }
  #endif
  if(uDet.x>.5){ vec3 V=normalize(vViewPosition); vec3 opp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
    #if NUM_DIR_LIGHTS>0
      vec3 L=directionalLights[0].direction, C=directionalLights[0].color; float nl=dot(normal,L), sk=clamp(reflectedLight.directDiffuse.g/max(1e-4,C.g*max(nl,.04)*diffuseColor.g*RECIPROCAL_PI),0.,1.);
      if(aHair>.02){ vec3 T=normalize(-opp+normal*dot(opp,normal)+1e-4), H=normalize(L+V); float j=vn(vU*vec2(420.,420.))-.5; float a=dot(normalize(T+normal*(.10+j*.35)),H), b=dot(normalize(T+normal*(-.16+j*.5)),H); reflectedLight.directSpecular+=aHair*C*sk*smoothstep(-.3,.4,nl)*(vec3(.045)*pow(max(0.,1.-a*a),60.)+(diffuseColor.rgb*1.1+.01)*pow(max(0.,1.-b*b),16.)*.55); }
    #endif
    // Lysglimt i øyet, fra himmelen over kameraet. Overlokket kaster skygge på øyeeplet.
    if(aEye>.5){ vec3 Rv=reflect(-V,normal); float gl=smoothstep(.984,.993,dot(Rv,normalize(vec3(.30,.42,.86)))); reflectedLight.directSpecular+=vec3(1.)*gl*(.35+1.6*reflectedLight.indirectDiffuse.g+.6*sk); float lk=smoothstep(.05,.55,dot(normal,opp)); reflectedLight.directDiffuse*=1.-.6*lk; reflectedLight.indirectDiffuse*=1.-.5*lk; } }
  if(aHair>.5||uDet.y>.5&&aHair>.02){ vec3 V=normalize(vViewPosition); float e=pow(1.-abs(dot(normal,V)),2.); reflectedLight.indirectSpecular+=aHair*(diffuseColor.rgb*.5+.006)*e*reflectedLight.indirectDiffuse; if(uDet.x>.5){ float g=dot(reflectedLight.indirectSpecular,vec3(.33)); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,g*normalize(diffuseColor.rgb+.02)*1.7,.75*aHair)*(1.-.4*aHair); } }`;
class Hud extends THREE.MeshStandardMaterial {
  constructor(u) { super({ color: 0xffffff, side: THREE.DoubleSide, alphaTest: 0.45 }); this.alphaToCoverage = true; this.u = u; this.fxo = { rim: 2 }; }
  onBeforeCompile(s) {
    THREE.Material.prototype.onBeforeCompile.call(this, s); Object.assign(s.uniforms, this.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vFN=mat3(modelMatrix)*objectNormal;')
      .replace('#include <begin_vertex>', `vec3 transformed=position; vR=position; vU=uv; vD=aD.xyz; vA=aD.z; if(gl_VertexID<uHn) for(int i=0;i<12;i++) if(uMw[i]!=0.) transformed+=texelFetch(uMorf,ivec2(gl_VertexID,i),0).xyz*uMw[i]*(i==1?1.+uDet.w*clamp(position.x*45.,-1.,1.):1.); ${FORM}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FS).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=aRgh;').replace('#include <normal_fragment_maps>', NORM).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + LYS);
  }
  customProgramCacheKey() { return 'folk' + quality().lv + (this.transparent ? 'm' : ''); }
}
// Det myke hårlaget: samme materiale, men med ekte gjennomsiktighet.
class Mykt extends Hud { constructor(u) { super(u); this.defines = { ...this.defines, MYKT: 1 }; this.alphaToCoverage = false; this.alphaTest = 0.02; this.transparent = true; this.depthWrite = false; } }
class Skygge extends THREE.MeshDepthMaterial {
  constructor(u) { super({ side: THREE.DoubleSide }); this.u = u; }
  onBeforeCompile(s) { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; varying vec2 vUa; flat varying float vDa; uniform float uFat;').replace('#include <begin_vertex>', `vec3 transformed=position; vUa=uv; vDa=aD.x; ${FORM}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vUa; flat varying float vDa; uniform sampler2D uHt;').replace('#include <map_fragment>', 'if(vDa>.5&&vDa<1.5&&texture2D(uHt,vUa).g<.5) discard;'); }
  customProgramCacheKey() { return 'folkskygge'; }
}

// ---------- Sette sammen hode, kropp og løse plagg ----------
const former = new Map();
function form(H, K, X, key) { return former.get(key) || lagForm(sy(H, K, X), key); }
function lagForm(q, key) {
  const A = (a, n) => new THREE.BufferAttribute(a, n), at = { position: A(q.P, 3), normal: A(q.N, 3), uv: A(q.U, 2), skinIndex: A(q.S, 4), skinWeight: A(q.W, 4), aD: A(q.D, 4) };
  const g = q.I.map((I) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(A(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); return g; });
  const f = { g, nH: q.nH, L: q.L, brukt: G.t, key, tri: q.I.map((I) => I.length / 3), stell: stell(q.L) }; former.set(key, f); return f;
}
// Folk på gata får klærne sydd i en egen tråd. Skuespillerne i en scene skal være klare med en gang.
const manuell = /[?&]manual/.test(location.search), syr = new Map(), her = new Set(), bakgrunn = !manuell || /[?&]traad/.test(location.search);
function klarForm(p, H, K, X, key, hid, kid) {
  if (former.has(key) || p.kind === 'actor' || !bakgrunn || her.has(key) || !harTråd()) return true;
  const t = syr.get(key); if (t === undefined) { syr.set(key, tid()); syBak(hid, H, kid, K, X).then((q) => { if (!q) her.add(key); else if (!former.has(key)) lagForm(q, key); }).catch(() => her.add(key)).finally(() => syr.delete(key)); }
  else if (tid() - t > 4) { syr.delete(key); her.add(key); } return false; // svarer ikke tråden, gjøres det her
}

// ---------- Hvilestilling ----------
const V3 = (a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), NED = new THREE.Vector3(0, -1, 0);
// Dreiningen som gjør at armer og bein peker rett ned når alle vinklene er null, slik figure.js regner.
function stell(L) {
  const rett = (a, b) => Q().setFromUnitVectors(V3(L[b]).sub(V3(L[a])).normalize(), NED), s = [];
  for (const i of [0, 1]) {
    const a = B.arm[i], u = i ? -1 : 1, over = rett(a + 1, a + 2), h = V3(L[a + 3]), f = V3(L[a + 6]).add(V3(L[a + 8])).multiplyScalar(0.5).sub(h).normalize(), t = V3(L[a + 6]).sub(V3(L[a + 8])); t.addScaledVector(f, -t.dot(f)).normalize();
    const R = new THREE.Matrix4().makeBasis(t, f, new THREE.Vector3().crossVectors(t, f)), y = new THREE.Vector3(u * 0.05, -1, 0.02).normalize(), x = new THREE.Vector3(-u * 0.42, 0, 0.9); x.addScaledVector(y, -x.dot(y)).normalize(); const M = new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)), hand = Q().setFromRotationMatrix(M).multiply(Q().setFromRotationMatrix(R).invert()), under = rett(a + 2, a + 3);
    // Halve vridningen tas i underarmen, resten i håndleddet.
    const vri = hand.clone().multiply(under.clone().invert()), an = 2 * Math.atan2(vri.y, vri.w), v = Math.atan2(Math.sin(an), Math.cos(an)); under.premultiply(Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v * 0.55)); over.premultiply(Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v * 0.15));
    const l = B.leg[i]; const bas = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(f, t), f, t)); s.push({ bas, nrm: new THREE.Vector3().crossVectors(f, t), over, under, hand, ax: t.clone(), pek: f.clone(), laar: rett(l, l + 1), legg: rett(l + 1, l + 2) });
  }
  return s;
}

// ---------- Klare før de vises ----------
// I testene går klokka uten at noe rekker å lastes, og der ventes det ikke.
const VENT = { vent: true }, tid = () => performance.now() / 1000;
// Begynner å hente delene til et utseende. Svarer true når alt er klart (eller ikke skal hentes).
export function figurKlar(look, seed = 1) {
  if (avatarer.av || feil > 6) return true;
  return ['h-' + velgHode(look, seed), 'k-' + velgKropp(look, seed)].map((id) => !!del(id, true) || !!lager.get(id).feil).every(Boolean) && (klar || !varmer);
}
// Den som ikke har vært i bildet ennå, vises først når den nye figuren er klar. Da slipper man å se to utgaver etter hverandre.
const vent = (p, a) => { if (manuell) return null; a.vt ??= tid(); return tid() - a.vt < 60 ? VENT : null; };

// ---------- Figurene som er i bruk ----------
let grense = 0, antall = 0; const alle = new Set(), dist = [], gruppe = new THREE.Group();
export const avatarer = { get aktive() { return antall; }, get lastet() { return [...lager.values()].filter((q) => q.v).length; }, get venter() { return ko.length + paa + gang + syr.size + (varmer && !klar ? 1 : 0); }, alle, former, av: false };
const lin = (h) => new THREE.Color(h ?? 0x808080);
// Alle folk er realistiske, på alle avstander. Detaljene avtar: [helt nett, lettere nett] i meter, så det letteste.
const NIVÅ = { low: [0, 7], medium: [8, 20], high: [13, 32], ultra: [18, 45] };
function nokkel(k) { let s = ''; for (const q in k) if (q !== 'name') s += q + ':' + k[q] + ';'; return s; }
export function avatarFor(p, d) {
  const q = G.settings.quality; if (avatarer.av || feil > 6) return null; const helt = !!p.look.hode || p.kind === 'actor' || d < 15;
  let a = p.av; if (!a) p.av = a = { p, k: null, nr: avnr++ }; const k = p.look, sg = a.look === k && G.t - (a.sjekk || -9) < 0.25 && G.t >= a.sjekk ? a.k : ((a.sjekk = G.t), (a.look = k), nokkel(k));
  if (sg !== a.k || a.q !== q) { // nye klær eller ny person: finn deler. Den forrige figuren blir stående til de nye klærne er hentet.
    const hid = velgHode(k, p.seed), kid = velgKropp(k, p.seed), H = del('h-' + hid, helt), K = del('k-' + kid, helt); if (lager.get('h-' + hid).feil || lager.get('k-' + kid).feil) return null;
    if (!H || !K) return a.m && klar ? bruk(a, d) : vent(p, a); const X = plaggliste(k, K, kid), key = hid + '|' + kid + '|' + X.key; if (laget >= (p.kind === 'actor' ? 4 : 2) || !klarForm(p, H, K, X, key, hid, kid)) return a.m && klar ? bruk(a, d) : vent(p, a); laget++; kle(a, k, H, K, hid, kid, X, key); a.k = sg; a.q = q; a.for = k;
  }
  if (a.m && !klar) varm(a); return a.m && klar ? bruk(a, d) : a.m && !manuell && tid() - (a.vt ??= tid()) < 60 ? VENT : null;
}
// Shaderen lages i bakgrunnen første gang, så bildet ikke stopper opp. Den gamle figuren står der så lenge.
let klar = false, varmer = false; function varm(a) { if (varmer) return false; varmer = true; const r = G.renderer, t = r.getRenderTarget(), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), ok = () => { klar = true; rt.dispose(); }; r.setRenderTarget(rt); try { if (r.extensions.has('KHR_parallel_shader_compile')) r.compileAsync(a.m, G.camera, G.scene).then(ok, ok); else { r.compile(a.m, G.camera, G.scene); ok(); } } catch { ok(); } r.setRenderTarget(t); return false; }
let laget = 0;
function bruk(a, d) { a.sett = G.t; a.tegnet = true; a.f.brukt = G.t; antallNaa++; const N = NIVÅ[G.settings.quality] || NIVÅ.medium; a.m.geometry = a.f.g[d < N[0] ? 0 : d < N[1] ? 1 : 2]; a.d = d; if (d < NAR || a.p.kind === 'actor' || G.stage) { const n = tid(); for (const q of a.deler) if (q) q.nær = n; } const nar = d < Math.max(N[0], 5) && !a.p.look.dummy; a.nar = nar; a.myk = !!a.h && !!STIL[a.hid] && d < 9; if (a.u) a.u.uDet.value.z = a.myk ? 1 : 0; return a; }
let antallNaa = 0;
// Hodet som er valgt til en forbipasserende, brukes også på avstand, så ingen skifter hårfarge når man kommer nærmere.
export function fjern(p) { const k = p.look; if (k.hode || k.dummy || avatarer.av) return k; if (p.fk !== k) { p.fk = k; const h = HODER[velgHode(k, p.seed)]; p.fl = !h ? k : { ...k, skin: h.hud, hair: k.hair === null ? null : h.haar, hs: h.hs, beard: h.beard, sleeve: k.sleeve === k.skin && k.sleeve !== undefined ? h.hud : k.sleeve, tights: k.tights === k.skin && k.tights !== undefined ? h.hud : k.tights }; } return p.fl; }
function kle(a, k, H, K, hid, kid, X, key) {
  const f = form(H, K, X, key); let u = a.u;
  if (!u) { u = a.u = {}; for (const n of ['uMorf', 'uHa', 'uHn2', 'uHt', 'uKa', 'uKn', 'uKm', 'uFat', 'uHn', 'uStrikk', 'uKne', 'uSlips', 'uErme', 'uTi', 'uHa2', 'uSkinn', 'uHud', 'uHaar', 'uHansk', 'uTights', 'uB1', 'uB2', 'uTa', 'uLys', 'uTo', 'uX', 'uDukke', 'uDet']) u[n] = { value: 0 }; u.uMw = { value: new Float32Array(12) }; }
  const S = (n, v) => (u[n].value = v), v3 = (c) => new THREE.Vector3(c.r, c.g, c.b), rgb = (h) => v3(lin(h)), del3 = (x, y) => new THREE.Vector3(x[0] / y[0], x[1] / y[1], x[2] / y[2]);
  S('uDukke', k.dummy ? rgb(k.skin).multiplyScalar(0.9) : new THREE.Vector3(-1, 0, 0)); S('uMorf', H.mt); S('uHa', H.a); S('uHt', H.m); S('uKa', K.a); S('uKn', K.nt); S('uKm', K.m); S('uHn2', H.nt); S('uHn', f.nH); S('uFat', clamp((k.wide || 1) - 1 - (H.kvinne && !K.kvinne ? 0.12 : 0), -0.22, 0.35));
  S('uStrikk', k.band !== undefined && k.jacket === undefined && !k.robe && !k.vest ? (K.kvinne ? 2 : 1) : 0); S('uB1', rgb(kid === 'mdress' && k.tie !== undefined ? k.tie : k.band ?? 0)); S('uB2', rgb(k.band2 ?? k.band ?? 0)); S('uSlips', kid === 'mdress' && k.tie !== undefined ? 1 : 0); S('uKne', k.knee ? 1 : 0);
  const ytter = k.jacket ?? k.shirt, vest = k.vest, inn = vest ? k.sleeve ?? 0xffffff : (k.robe && !k.ruff) || k.jacket === undefined ? 0xf1f3f6 : k.shirt; S('uErme', vest ? 1 : 0); const dus = (h) => rgb(h).multiplyScalar(0.8); S('uTo', [dus(ytter), rgb(inn), rgb(k.robe ? k.shirt : kid === 'fkjole' || (k.skirt !== undefined && ['fskjort', 'fdrakt', 'fbluse', 'fsommer'].includes(kid)) ? k.skirt ?? k.shirt : X.L.some(([n]) => n === 'skjort') ? k.tights ?? k.skin : k.pants), dus(k.shoes ?? 0x2a2622)]); S('uTa', new THREE.Vector4(1, 1, 1, 1)); S('uLys', new THREE.Vector4(...K.lys));
  S('uHud', new THREE.Vector3(1.07, 0.985, 0.93)); S('uHansk', k.gloves !== undefined ? rgb(k.gloves) : del3(H.hud, K.hud)); S('uHa2', k.gloves !== undefined ? 1 : 0); S('uTi', k.tights !== undefined && k.tights !== k.skin ? 1 : 0); S('uTights', rgb(k.tights ?? 0)); S('uHaar', new THREE.Vector3(...H.haar)); S('uX', X.farger.map((c) => (c === 'haar' ? new THREE.Vector3(...H.haar).multiplyScalar(1.3) : rgb(c)))); while (u.uX.value.length < 12) u.uX.value.push(new THREE.Vector3(1, 1, 1)); S('uSkinn', ytter === 0x1c1a1c ? 1 : 0);
  if (!a.m) {
    const sk = new THREE.Skeleton(Array.from({ length: NB }, () => new THREE.Bone()), Array.from({ length: NB }, () => new THREE.Matrix4())); sk.computeBoneTexture(); sk.update = () => {}; const m = (a.m = new THREE.SkinnedMesh(f.g[0], new Hud(u))); m.bindMode = 'detached'; m.bind(sk, IDENT); m.customDepthMaterial = new Skygge(u); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); gruppe.add(m); alle.add(a);
  }
  S('uDet', new THREE.Vector4(STIL[hid] ? (quality().lv ? 2 : 1) : 0, hid === 'jonas' ? 1 : 0, 0, 0)); if (STIL[hid]) { if (!a.h) { a.h = new THREE.SkinnedMesh(undefined, new Mykt({ ...u, uHn: { value: 0 } })); a.h.bindMode = 'detached'; a.h.bind(a.m.skeleton, IDENT); a.h.matrixAutoUpdate = false; a.h.renderOrder = 3; a.h.boundingSphere = a.m.boundingSphere; a.h.receiveShadow = true; gruppe.add(a.h); } const lv = quality().lv; if (f.myk && f.mykLv !== lv) { f.myk.dispose(); f.myk = null; } f.mykLv = lv; a.h.geometry = f.myk ||= myktHaar(hid, f.g[0], f.nH, lv); } else if (a.h) a.h.visible = false;
  a.f = f; a.hid = hid; a.kid = kid; a.deler = [lager.get('h-' + hid), lager.get('k-' + kid)]; a.kvinne = K.kvinne;
}
// Hvilke løse plagg antrekket trenger. Nøkkelen skiller formene, fargene ligger i materialet.
function plaggliste(k, K, kid) {
  const L = [], c = [], add = (n, ...f) => { L.push([n, c.length]); c.push(...f); };
  if (k.robe) add('kappe', k.shirt); if (k.skirt !== undefined && !k.robe && (k.long2 || !['fskjort', 'fdrakt', 'fbluse', 'fkjole', 'fsommer'].includes(kid))) add(k.long2 ? 'langskjort' : 'skjort', k.skirt);
  if (k.apron) add('forkle', k.apron); if (k.stole) add('stola', k.stole); if (k.ruff) add('krage', 0xf4f2ec); if (k.scarf) add('skjerf', k.scarf); if (k.silver) add('solv', 0xc8ced6); if (k.collar) add('snipp', k.collar); if (k.bag) add('sekk', k.bag);
  if (k.lue) add('lue', k.lue, k.lue2 ?? 0xf2efe6); if (k.hat) add('hatt', k.hat); if (k.hjelm) add('hjelm', k.hjelm); if (k.kaps !== undefined) add('kaps', k.kaps, k.kaps2 ?? k.kaps); if (k.mitra) add('mitra', k.mitra, 0xd8a520); if (k.krans) add('krans', 0x4f8a4a, 0xff8fb8, 0xfff2d8, 0xffc53d); if (k.shades) add('solbriller', 0x0a0a0c); else if (k.glasses) add('briller', 0x1c181c);
  if (k.hs === 'braids') add('fletter', 'haar', 0xc02a38); return { L, farger: c, key: L.map((q) => q.join('')).join(',') };
}

// ---------- Stilling ----------
const q0 = Q(), q1 = Q(), q2 = Q(), q3 = Q(), qb = Q(), qh = Q(), e = new THREE.Euler(), v0 = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), ONE = Q(), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0), ZA = new THREE.Vector3(0, 0, 1), R = Array.from({ length: NB }, Q), PO = Array.from({ length: NB }, () => new THREE.Vector3()), BM = new THREE.Matrix4(), en = new THREE.Vector3(1, 1, 1);
const L1 = 0.398, L2 = 0.395, FOTH = 0.1, dyp = (l, k, f) => L1 * Math.cos(l) + L2 * Math.cos(l + k) + FOTH * Math.cos(clamp(l + k + f, -1, 1)) + Math.max(0, Math.sin(l + k + f)) * 0.085 + Math.max(0, -Math.sin(l + k + f)) * 0.05;
const eul = (q, x, y, z) => q.setFromEuler(e.set(x, y, z));
// Fingrene: hvor mye de krummes i ulike gjøremål [pekefinger, resten, tommel]
const GREP = { phone: [1.0, 1.15, 0.5], peke: [0.05, 1.35, 0.6], baere: [0.7, 0.8, 0.4], tromme: [1.2, 1.3, 0.7], dirigent: [0.6, 1.1, 0.5], gitar: [0.8, 0.9, 0.4], lomme: [0.5, 0.6, 0.2], kast: [0.5, 0.6, 0.3], clap: [0, 0.04, 0], wave: [0, 0.05, 0], shout: [0.05, 0.1, 0], orgel: [0.45, 0.5, 0.2], varme: [0.1, 0.15, 0], kors: [0.3, 0.35, 0.1], lese: [0.35, 0.4, 0.3], sing: [0.12, 0.2, 0.1], rekk: [0.1, 0.16, 0.05] };
const ANSIKT = { // blunk, smil, sur, kjeve, o, bred, opp, ned, ytre, vid, knip, lepper
  jonas: [0, 1.1, 0, 0, 0, 0, 0.14, 0, 0, 0, 0.45, 0.3], lydia: [0, 0.95, 0, 0, 0, 0, 0.05, 0, 0.4, 0, 0.3, 0.05],
  rolig: [0, 0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], varm: [0, 0.5, 0, 0, 0, 0, 0.16, 0, 0.05, 0, 0.3, 0], glad: [0, 0.75, 0, 0.04, 0, 0, 0.18, 0, 0.15, 0.05, 0.35, 0], ler: [0.25, 1, 0, 0.32, 0, 0.1, 0.2, 0, 0.15, 0, 0.7, 0], alvor: [0, 0, 0.14, 0, 0, 0, 0, 0.3, 0, 0, 0.05, 0.1], trist: [0.12, 0, 0.6, 0, 0, 0, 0.85, 0.12, 0, 0, 0, 0.1], sint: [0, 0, 0.42, 0, 0, 0, 0, 1, 0.1, 0.12, 0.3, 0.2], undrer: [0, 0.05, 0, 0.14, 0.12, 0, 0.6, 0, 0.6, 0.45, 0, 0],
};
// Hender som skal hvile på et punkt på kroppen: armlengdene er gitt, og albuen peker mot pol.
const s0 = new THREE.Vector3(), a0 = new THREE.Vector3(), b0 = new THREE.Vector3(), n0 = new THREE.Vector3(), h0 = new THREE.Vector3(), z0 = new THREE.Vector3(), alb = { q: Q(), e: 0 };
function albue(S, W, pol, l1, l2) {
  n0.copy(W).sub(S); const d = clamp(n0.length(), 0.1, l1 + l2 - 0.004); n0.normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); a0.copy(pol).addScaledVector(n0, -pol.dot(n0)).normalize().multiplyScalar(Math.sqrt(1 - c * c)).addScaledVector(n0, c);
  b0.copy(n0).multiplyScalar(d).addScaledVector(a0, -l1).normalize(); h0.crossVectors(b0, a0); if (h0.lengthSq() < 1e-6) h0.set(1, 0, 0); h0.normalize(); a0.negate(); z0.crossVectors(h0, a0); T.makeBasis(h0, a0, z0); alb.q.setFromRotationMatrix(T); alb.e = -Math.acos(clamp(-a0.dot(b0), -1, 1)); return alb;
}
const m12 = new Float32Array(12), stoy = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
function ansikt(a, p, st, t) {
  const F = ANSIKT[p.feel] || (st.mood === 2 ? ANSIKT.ler : st.mood > 0 || p.blessed ? ANSIKT.glad : st.mood < 0 ? ANSIKT.trist : ANSIKT[a.hid] || ANSIKT.rolig), w = m12; w.set(F); { const D = a.u.uDet.value, m = F === ANSIKT.jonas ? 0.2 : F === ANSIKT.lydia ? -0.4 : 0; D.w += (m - D.w) * Math.min(1, G.dt * 11 + (a.ny ? 1 : 0)); } // hvilesmilet er litt skjevt
  const snakker = p.talk > G.t || (G.speaker && (G.speaker === p.name || G.speaker === p.look.name)); a.tal = (a.tal || 0) + ((snakker ? 1 : 0) - (a.tal || 0)) * Math.min(1, G.dt * 9);
  if (a.tal > 0.01) { // munnen går i stavelser med ulike vokaler
    const s = t * 7.2, i = Math.floor(s), f = s - i, r = stoy(i + p.seed), n = stoy(i + 1 + p.seed), b = f * f * (3 - 2 * f), v = (r + (n - r) * b), lukk = Math.pow(Math.abs(Math.cos(f * Math.PI)), 6) * (stoy(i * 3.1) < 0.4 ? 1 : 0.2), amp = (0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + p.seed))) * a.tal; w[3] = Math.max(w[3] * 0.4, (0.06 + v * 0.42) * amp * (1 - lukk)); w[4] += Math.max(0, Math.sin(i * 2.4 + b)) * 0.5 * amp; w[5] += Math.max(0, -Math.sin(i * 2.4 + b)) * 0.55 * amp; w[11] += lukk * 0.6 * a.tal; w[1] *= 0.75; w[2] *= 0.6; w[6] += Math.max(0, Math.sin(t * 1.7)) * 0.25 * a.tal;
  }
  // Blunking med ujevn takt, og av og til to ganger på rad.
  const bt = t * 0.31, bi = Math.floor(bt), bf = (bt - bi) / 0.31 - stoy(bi + p.seed) * 2.4, bl = (x) => (x > 0 && x < 0.2 ? Math.sin((x / 0.2) * Math.PI) : 0); w[0] = Math.max(w[0], bl(bf), stoy(bi * 1.7) < 0.2 ? bl(bf - 0.28) : 0); w[9] *= 1 - w[0];
  const g = a.u.uMw.value, k = Math.min(1, G.dt * 11 + (a.ny ? 1 : 0)); for (let i = 0; i < 12; i++) g[i] = i === 0 || i === 3 || i === 11 ? w[i] : g[i] + (w[i] - g[i]) * k; a.ny = false; for (let i = 0; i < 12; i++) if (Math.abs(g[i]) < 0.004) g[i] = 0;
}
let bilde_nr = 0, avnr = 0; const kam = new THREE.Frustum(), ku = new THREE.Sphere();
export function tegnAvatar(a, p, st, t, sp) {
  const j = p.j, L = a.f.L, S = a.f.stell, k = p.look, sit = st.k === 'sit', sc = (k.size || 1) * (a.kvinne ? 1.03 : a.hid[0] === 'f' || k.her ? 0.965 : 1), m = a.m, go = st.k === 'go', C = go ? clamp(sp / 1.4, 0, 1) : 0;
  let hip = sit ? 0.49 : st.k === 'fall' || st.k === 'air' ? 0.9 : Math.max(dyp(j[0], j[2], j[14]), dyp(j[1], j[3], j[15])); if (st.gh) hip = st.gh; if (st.k === 'dance') hip += Math.abs(Math.sin(t * 9)) * 0.05; hip = st.hofte(p, hip); hip += L[0][1] - (L1 + L2 + FOTH) - (a.kvinne ? 0.031 : 0);
  // Roten: plass, retning og fall
  eul(q0, 0, p.h + j[11] * 0.3, 0); m.matrix.compose(v0.set(p.x, p.ys ?? p.y, p.z), q0, en.setScalar(sc)); if (p.tilt) { T.makeRotationX((-p.tilt * Math.PI) / 2); T.setPosition(0, p.tilt * 0.15, 0); m.matrix.multiply(T); } m.matrixWorld.copy(m.matrix); m.matrixWorldNeedsUpdate = false;
  // De som er utenfor bildet eller langt unna, trenger ikke nytt skjelett i hvert bilde.
  if (a.sm === a.f && a.hodeM && p.kind !== 'actor' && !p.grip && !p.car) { if (a.d > 6 && !kam.intersectsSphere(ku.set(v0, 2.6))) return; if (a.d > 22 && (bilde_nr + a.nr) % (a.d > 50 ? 4 : 2)) return; } a.sm = a.f;
  const pust = Math.sin(t * 1.55), sv = Math.sin(p.phase); eul(qb, j[10] + pust * 0.006, j[11], go ? sv * 0.02 * C : 0); eul(R[0], j[10] * 0.15, go ? -sv * 0.07 * C : j[11] * 0.2, go ? -sv * 0.045 * C : 0); PO[0].set(go ? sv * 0.013 * C : 0, hip, 0);
  R[1].copy(R[0]).slerp(qb, 0.45); R[2].copy(R[0]).slerp(qb, 0.8); R[3].copy(qb); eul(q0, j[13] - (sit ? 0 : 0.02), j[12], go ? 0 : Math.sin(t * 0.37 + p.seed) * 0.02); qh.copy(qb).multiply(q0); if (go) qh.slerp(eul(q1, j[13] * 0.6, j[12], 0), 0.35); R[5].copy(qh); R[4].copy(qb).slerp(qh, 0.45);
  // Øynene leter litt rundt, og følger etter før hodet er framme.
  const se = Math.floor(t * 0.9), ey = (stoy(se + p.seed) - 0.5) * 0.16 + clamp((p.gaze ? 0 : j[12] * 0.12), -0.2, 0.2), ex = (stoy(se * 1.3 + 4 + p.seed) - 0.5) * 0.07; eul(q0, ex, ey, 0); R[6].copy(qh).multiply(q0); R[7].copy(R[6]);
  const pos = (i) => { const f = PAR[i], A = L[i], O = L[f]; PO[i].set(A[0] - O[0], A[1] - O[1], A[2] - O[2]).applyQuaternion(R[f]).add(PO[f]); }; for (let i = 1; i < 8; i++) pos(i);
  // Reach regner i brystets rom med skulderen i (sx, 0.5, 0). Her brukes de ekte skuldrene.
  BM.compose(v0.set(0, 0, 0), qb, en.set(1, 1, 1)); const act = st.act;
  for (const i of [0, 1]) {
    const u = i ? -1 : 1, J = i ? 0 : 1, A = B.arm[i], s = S[i]; let rx = j[4 + J], rz = u * j[8 + J] * (st.k === 'idle' && !act ? 0.6 : 1), eb = j[6 + J]; const loft = clamp((-rx - 1.1) / 1.7, 0, 1) * 0.42 + clamp((j[8 + J] - 0.5) / 1, 0, 1) * 0.2;
    eul(q0, 0, clamp(-rx, -0.6, 1.4) * 0.1 * -u * -1, u * loft + u * pust * 0.008); R[A].copy(qb).multiply(q0); pos(A); pos(A + 1);
    const g = p.grip?.find((x) => x.s === u); if (g) { T.compose(PO[A + 1], qb, en); M.multiplyMatrices(m.matrix, T); const r = reach(g, 0, rx, rz, eb, M, 0, a.kvinne ? 0.253 : 0.286, a.kvinne ? 0.29 : 0.335); rx = r.r; rz = r.z; eb = r.e; }
    // Overarm, underarm og hånd
    if (sit && !p.car && !g && (!act || act === 'look' || act === 'nod')) eb *= 0.45;
    q1.copy(qb).multiply(eul(q0, rx, 0, rz)); const kors = act === 'kors' || act === 'fold' || act === 'cold';
    if (!g && (kors || act === 'varme' || (act === 'phone' && u > 0))) {
      if (act === 'varme') { s0.set(u * 0.05, 0.27 + Math.sin(t * 5 + u) * 0.006, 0.27).applyQuaternion(qb).add(PO[0]); v0.set(u * 0.7, -1, -0.1).applyQuaternion(qb); } else if (kors) { s0.set(-u * (act === 'cold' ? 0.1 : 0.045), u > 0 ? 0.31 : 0.255, u > 0 ? 0.135 : 0.175); if (a.kvinne) s0.multiplyScalar(0.94); s0.applyQuaternion(qb).add(PO[0]); v0.set(u, -0.75, 0.12).applyQuaternion(qb); } else { s0.set(0.105, -0.03, 0.055).applyQuaternion(qh).add(PO[5]); v0.set(0.45, -1, 0.35).applyQuaternion(qb); }
      const A2 = albue(PO[A + 1], s0, v0, a.kvinne ? 0.252 : 0.272, a.kvinne ? 0.225 : 0.255), bl = p.bt * p.bt * (3 - 2 * p.bt); q1.slerp(A2.q, bl); eb += (A2.e - eb) * bl;
    }
     R[A + 1].copy(q1).multiply(s.over); pos(A + 2); q1.multiply(q0.setFromAxisAngle(XA, eb)); R[A + 2].copy(q1).multiply(s.under); pos(A + 3); let hv = 0; if (act === 'wave' && u > 0) hv = Math.sin(t * 11) * 0.25; if (act === 'lomme') hv = 0; q2.copy(q1); if (act === 'rekk') q2.multiply(q0.setFromAxisAngle(YA, u * 1.2)); if (act === 'phone' && u > 0) q2.multiply(q0.setFromAxisAngle(YA, u * -0.5)); if (sit && !p.car) q2.multiply(q0.setFromAxisAngle(YA, u * -1.1)).multiply(q0.setFromAxisAngle(XA, -0.25)); if (hv) q2.multiply(q0.setFromAxisAngle(ZA, hv)); R[A + 3].copy(q2).multiply(s.hand);
    const en2 = ['phone', 'peke', 'kast', 'wave', 'rekk'].includes(act) && u < 0, gr = (g && g.k > 0.5 && [0.75, 0.85, 0.5]) || (!en2 && GREP[act]) || (p.shout > 0 ? GREP.shout : p.car || p.aim > 0 ? [0.95, 1, 0.4] : go && sp > 3 ? [0.8, 0.95, 0.5] : [0.3 + 0.03 * pust, 0.46, 0.35]);
    for (const [n, w] of [[6, gr[0]], [8, gr[1]], [4, gr[2]]]) { q3.setFromAxisAngle(s.ax, (n === 4 ? -0.55 : -0.95) * w * u); R[A + n].copy(R[A + 3]).multiply(q3).multiply(q0.setFromAxisAngle(s.nrm, n === 4 ? -0.4 : n === 6 ? -0.09 : 0.07)); q3.setFromAxisAngle(s.ax, (n === 4 ? -0.4 : -1.1) * w * u); R[A + n + 1].copy(R[A + n]).multiply(q3); } for (let n = 4; n < 10; n++) pos(A + n);
    // Bein. Tærne ligger flatt når hælen løftes.
    const l = B.leg[i], lx = j[J], kx = j[2 + J], fx = j[14 + J]; const ut = sit ? u * 0.06 : u * 0.015; eul(q0, lx, 0, ut); R[l].copy(q0).multiply(s.laar); pos(l); pos(l + 1); eul(q0, lx + kx, 0, ut * 0.5); R[l + 1].copy(q0).multiply(s.legg); pos(l + 2); eul(R[l + 2], lx + kx + fx, u * 0.05, 0); pos(l + 3); eul(R[l + 3], lx + kx + fx - clamp(lx + kx + fx, 0, 0.55) * (st.k === 'air' ? 0 : 1), u * 0.05, 0);
  }
  const bm = m.skeleton.boneMatrices; en.set(1, 1, 1); for (let i = 0; i < NB; i++) { M.compose(PO[i], R[i], en); const A = L[i], E = M.elements, o = i * 16; for (let c = 0; c < 12; c++) bm[o + c] = E[c]; for (let c = 0; c < 3; c++) bm[o + 12 + c] = E[12 + c] - (E[c] * A[0] + E[4 + c] * A[1] + E[8 + c] * A[2]); bm[o + 15] = 1; bm[o + 3] = bm[o + 7] = bm[o + 11] = 0; }
  m.skeleton.boneTexture.needsUpdate = true; if (a.nar) ansikt(a, p, st, t); else a.u.uMw.value.fill(0);
  // Hodets ramme på samme måte som i figure.js, til glorie og telefon
  M.compose(PO[5], R[5], en); a.hodeM = (a.hodeM || new THREE.Matrix4()).multiplyMatrices(m.matrix, M); const A = B.arm[0]; M.compose(PO[A + 3], q0.copy(R[A + 3]).multiply(S[0].bas), en); a.haandM = (a.haandM || new THREE.Matrix4()).multiplyMatrices(m.matrix, M); a.tlf = [0.03, 0.09, 0];
}
// Etter hvert bilde: skjul dem som ikke ble tegnet, og rydd bort det som ikke er brukt på en stund.
export function flushAvatars() {
  bilde_nr++; kam.setFromProjectionMatrix(T.multiplyMatrices(G.camera.projectionMatrix, G.camera.matrixWorldInverse)); antall = antallNaa; antallNaa = 0; laget = 0; if (bilde_nr % 5 === 0) velgStr();
  for (const a of alle) { a.m.visible = !!a.tegnet; if (a.h) { a.h.visible = a.m.visible && a.myk; a.h.matrix.copy(a.m.matrix); a.h.matrixWorld.copy(a.m.matrixWorld); } if (!a.tegnet && (a.p.gone || G.t - a.sett > 25 || G.t < a.sett)) { gruppe.remove(a.m); if (a.h) { gruppe.remove(a.h); a.h.material.dispose(); } a.m.material.dispose(); a.m.customDepthMaterial.dispose(); a.m.skeleton.dispose(); alle.delete(a); a.p.av = null; } a.tegnet = false; }
  if (former.size > 44) for (const [k, f] of former) if (G.t - f.brukt > 20) { f.g.forEach((g) => g.dispose()); f.myk?.dispose(); former.delete(k); if (former.size < 36) break; }
}
// Hentes før spillet starter: først hovedpersonene slik de er kledd, så de andre når det er ledig.
export function initAvatars(LOOKS) {
  gruppe.userData.mirror = 2; gruppe.matrixAutoUpdate = false; G.scene.add(gruppe);
  if (typeof DecompressionStream === 'undefined' || typeof createImageBitmap === 'undefined') { avatarer.av = true; return; }
  for (const w of ['jonas', 'lydia', 'bodil', 'mammon', 'verge']) if (LOOKS[w]) figurKlar(LOOKS[w]);
  // Resten legges i nettleserens mellomlager, én om gangen, så folk på gata er klare når de dukker opp.
  if (manuell || navigator.connection?.saveData) return;
  const resten = [...Object.keys(HODER).map((h) => 'h-' + h), ...['genser', 'skjorte', 'hette', 'jakke', 'dongeri', 'tweed', 'vams', 'tskjorte', 'dress', 'kjole', 'vest'].map((k) => 'k-m' + k), ...['genser', 'skjorte', 'cardigan', 'jakke', 'blazer', 'tskjorte', 'skjort', 'bluse', 'kjole', 'sommer', 'drakt', 'dress', 'hette'].map((k) => 'k-f' + k)];
  setTimeout(async () => { for (const f of resten) { while (ko.length + paa) await new Promise((r) => setTimeout(r, 400)); try { await (await fetch(REF + f + '.bin', { priority: 'low' })).blob(); } catch { return; } } }, 4000);
}
