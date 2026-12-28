// «Lyset over fjorden»: Lydias sideoppdrag. Et lys viser vei til tre som trenger noe, og så åpner himmelen seg over fjorden.
// Premien er Hellige Amen (hellig.js). Her ligger oppdraget, de to scenene og himmelsynet.
import * as THREE from 'three';
import { G, clamp, damp, dist, rand, smooth, forceWeather, writeSave } from './util.js';
import { tap } from './input.js';
import { groundH } from './world.js';
import { U, skyUniforms, quality } from './shade.js';
import { moonDir, puff } from './gfx.js';
import { addPoints } from './people.js';
import { drawPerson } from './figure.js';
import { figurKlar } from './avatar.js';
import { dialog, objective, prompt, popup, toast } from './hud.js';
import { sfx } from './audio.js';
import { speak } from './voice.js';
import { cut, part, portrait } from './cutscene.js';
import { SCENES } from './scenes.js';
import { npc, wait, key, onEnd } from './missions.js';
import { ROBE } from './missions2.js';
import { addSpot, offer, runSide } from './side.js';
import { lagBazooka, festBazooka, lagGlo, lagAmenkanon } from './hellig.js';

const START = { x: 52, z: -57 }, STAVE = { x: 0, z: -474 }, TID = 21.9, PREMIE = 300;
const STEDER = [{ x: -11.2, z: -104 }, { x: -11.2, z: -190 }, { x: -13, z: -303 }];
const VEI = [[START.x, START.z], [-9.6, -59], [-9.6, STEDER[0].z], [-9.6, STEDER[1].z], [-9.6, -300], [-3, -322], [-2, -450], [STAVE.x, STAVE.z]];

// ---------- Himmelsynet ----------
// Alt på himmelen er én flate langt ute over fjorden: gløden bak, strålene, han som kommer til syne, og skyene som glir fra hverandre foran.
// Han er den samme som i bibelhistoriene. Han tegnes for seg i et eget lite bilde, og formes av lys og sky her. Han finnes ikke nede i byen.
const M = 430, SYN = new THREE.Vector3(-800, 0, -655), LAG = 5; let syn = null;
const JESUS = { ...ROBE, shirt: 0xf6f1e6, pants: 0xf6f1e6, stole: undefined, glasses: false, gloves: undefined, collar: undefined, shoes: 0x7a5230, hair: 0x4a2e1c, hs: 'long', her: false, beard: 0x4a2e1c, skin: 0xb98058, hode: 'm9', name: 'Jesus' };
// Kappa: vide ermer som henger fra armene, et slag over skuldrene, belte, og håret ned til skuldrene. Tøyet rører seg så vidt.
function lagKappe() {
  const g = new THREE.Group(), tøy = new THREE.MeshStandardMaterial({ color: 0xfaf4e6, roughness: 0.82, side: THREE.DoubleSide }), hår = new THREE.MeshStandardMaterial({ color: 0x2e1b10, roughness: 0.6, side: THREE.DoubleSide }), flater = [];
  const flate = (nu, nv, mat, fn) => { const geo = new THREE.PlaneGeometry(1, 1, nu, nv), P = geo.attributes.position, o = new THREE.Vector3(), steg = (t, e) => { for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, i++) { fn(k / nu, j / nv, o, t, e); P.setXYZ(i, o.x, o.y, o.z); } P.needsUpdate = true; geo.computeVertexNormals(); }; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.layers.set(LAG); g.add(m); flater.push(steg); return m; };
  for (const s of [-1, 1]) flate(42, 14, tøy, (u, v, o, t, e) => { // ermet: fra skulderen til håndleddet, og tyngst ute ved hånda
    const hx = 0.3 + e.x, sx = 0.15, x0 = sx + (hx - 0.035 - sx) * u, y0 = 1.475 + (e.y + 0.05 - 1.475) * u + Math.sin(u * 3.14) * 0.012, fall = (0.3 + 0.36 * Math.sin(Math.min(1, u * 1.06) * 1.62)) * (0.55 + 0.45 * e.k), f = Math.sin(u * 27 + 1 + v * 1.5) * 0.6 + Math.sin(u * 46 + v * 3) * 0.4; o.set(s * (x0 - v * v * 0.13 * u + Math.sin(t * 0.5 + u * 3) * 0.01 * v), y0 + 0.035 * (1 - v) - v * fall, 0.03 + (e.z - 0.02) * u + 0.055 * Math.sin(Math.min(1, v * 5) * 1.57) + f * 0.026 * v + Math.sin(t * 0.7 + u * 5 + v * 2) * 0.012 * v); });
  flate(64, 12, tøy, (u, v, o, t) => { const a = (u - 0.5) * 5.5 + Math.PI, r = 1 + v * 0.05, f = Math.sin(a * 13 + v * 2) * 0.007 * v; const bx = (0.085 + 0.175 * Math.pow(v, 0.62)) * r, bz = (0.085 + 0.075 * Math.pow(v, 0.7)) * r; o.set(Math.sin(a) * (bx + f), 1.565 - 0.03 * v - 0.17 * v * v - Math.max(0, Math.cos(a)) * 0.15 * v, Math.cos(a) * (bz + f) + 0.014); }); // slaget
  flate(60, 7, tøy, (u, v, o) => { const a = u * Math.PI * 2, b = Math.sin(v * Math.PI); o.set(Math.sin(a) * (0.198 + b * 0.02), 1.325 - v * 0.105 + Math.sin(a * 2 + 1) * 0.008 + Math.sin(v * 16 + a) * 0.003, Math.cos(a) * (0.168 + b * 0.02) + 0.012); }); // beltet
  for (const s of [0, 1]) flate(8, 16, tøy, (u, v, o, t) => { o.set(0.055 + s * 0.05 + (u - 0.5) * (0.05 + v * 0.03) + Math.sin(t * 0.6 + v * 2) * 0.008 * v, 1.27 - v * (0.56 + s * 0.09), 0.19 + v * 0.055 + Math.sin(u * 9) * 0.008); });
  const h = new THREE.Group(); { const n = flater.length; flate(46, 16, hår, (u, v, o, t) => { const a = (u - 0.5) * 4.25 + Math.PI, b = Math.pow(v, 0.8), r = 0.114 + Math.sin(v * 2.6) * 0.03 + Math.sin(a * 17 + v * 9) * 0.005 + Math.sin(v * 13 + a * 3) * 0.004 * v; o.set(Math.sin(a) * r * (1.02 + 0.2 * v), 0.16 - b * 0.42, Math.cos(a) * r * 1.02 - 0.005 + Math.max(0, Math.cos(a) + 0.4) * 0.03 * v); }); const m = g.children[n]; g.remove(m); h.add(m); } g.add(h); g.userData.mirror = true; G.scene.add(g);
  return { g, h, steg(p, e) { for (const f of flater) f(G.t, e); g.position.set(p.x, p.y, p.z); if (p.av?.hodeM) { h.matrixAutoUpdate = false; h.matrix.copy(g.matrixWorld).invert().multiply(p.av.hodeM); } g.updateMatrixWorld(true); }, fjern() { G.scene.remove(g); g.traverse((m) => m.geometry?.dispose()); tøy.dispose(); hår.dispose(); } };
}
function lagSyn() {
  const N = quality().lv ? 1024 : 512, rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: quality().lv ? 4 : 0 });
  const u = { ...skyUniforms, uFig: { value: rt.texture }, uAp: { value: 0 }, uJe: { value: 0 }, uSt: { value: 0 }, uGl: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, defines: { LV: quality().lv },
    vertexShader: `varying vec2 vQ; void main(){ vec4 w=modelMatrix*vec4(position,1.); vQ=vec2(position.x,w.y)/${M}.; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vQ; uniform sampler2D uFig, uNoise; uniform float uT, uAp, uJe, uSt, uGl, uNight; uniform vec3 uTop, uHor;
      float N(vec2 p){ return texture2D(uNoise,p).r; } float N2(vec2 p){ return texture2D(uNoise,p).g; }
      // Skylaget: store banker med finere kanter. s er skjøvet utover når himmelen åpner seg, så skyene glir fra hverandre.
      float sky(vec2 s){ float d=N(s*vec2(.115,.21)+vec2(uT*.0011,.13))*.6+N(s*vec2(.31,.55)+vec2(-uT*.0016,.41))*.27;
        #if LV>0
          d+=N(s*vec2(.93,1.5)+vec2(uT*.0024,.7))*.1+N2(s*vec2(2.7,3.9)-uT*.003)*.05;
        #else
          d+=.075;
        #endif
        return d; }
      void main(){ vec2 q=vQ, c=q-vec2(0.,.74); float r=length(c*vec2(.86,1.)), kant=1.-smoothstep(.62,1.,length((q-vec2(0.,.62))/vec2(2.3,1.55)));
        vec2 ut=normalize(c+vec2(1e-4)); vec2 s=q-c*uAp*.62*exp(-r*r*.55);
        float d=sky(s), d2=sky(s-ut*.055), hull=1.-smoothstep(.34,.98,length(c*vec2(.8,.92))+(d-.5)*.55), midt=exp(-r*r*1.4);
        float terskel=mix(.5-.2*midt,.44+hull*.75,uAp), cl=smoothstep(terskel,terskel+.17,d)*smoothstep(-.02,.2,q.y);
        // Lyset kommer innenfra: kantene mot åpningen er gylne og nesten hvite, baksiden er kveldsblå
        float mot=clamp(.42+(d-d2)*5.5,0.,1.), sl=exp(-r*1.25)*uGl; vec3 natt=mix(uTop,uHor,.45)*1.15+vec3(.010,.013,.022);
        vec3 varm=mix(vec3(.95,.45,.16),vec3(1.5,1.18,.78),smoothstep(.25,.95,mot)); vec3 sc=natt*(.75+.7*mot)+varm*sl*(.1+mot*mot*1.35+(1.-cl)*.9);
        // Gløden bak
        float g=exp(-r*r*6.)*.62+exp(-r*2.2)*.5; vec3 bak=mix(vec3(1.,.5,.18),vec3(1.12,.8,.44),smoothstep(.12,.95,g))*g*uGl;
        // Stråler: en vifte ut fra ham, og brede flak som faller ned mot fjorden. De beveger seg så vidt.
        float a=atan(c.x,c.y+.0001), v=.5+.2*sin(a*9.+uT*.021)+.17*sin(a*17.-uT*.031+1.3)+.13*sin(a*29.+uT*.017+4.); float vifte=pow(smoothstep(.34,.92,v),1.5)*smoothstep(.18,.6,r)*exp(-r*1.05);
        vec2 e=q-vec2(0.,1.52); float b=atan(e.x,-e.y), w=.5+.24*sin(b*15.+uT*.02+.6)+.16*sin(b*31.-uT*.027)+.1*sin(b*53.+2.), lng=length(e); float ned=smoothstep(.4,.95,w)*exp(-b*b*3.4)*smoothstep(.45,1.15,lng)*mix(1.,.62,smoothstep(1.2,1.6,lng));
        vec3 str=vec3(1.3,.98,.58)*(vifte*.85+ned*.62)*uSt*(.72+.5*N(q*.5+uT*.002));
        // Han: ansikt, hender og kappe av lys. Nederst løser kappa seg opp i skyene.
        vec2 f=vec2(q.x+.5,q.y-.21); vec4 t=vec4(0.); float au=0.; if(f.x>0.&&f.x<1.&&f.y>-.1&&f.y<1.05){ f.y=max(f.y,0.); t=texture2D(uFig,f); au=texture2D(uFig,f,4.2).a*.5+texture2D(uFig,f,5.6).a*.5; au*=smoothstep(0.,.12,f.x)*smoothstep(1.,.88,f.x)*smoothstep(1.05,.93,f.y); }
        float opl=smoothstep(.1,.5,f.y+(N(q*vec2(.8,.9)+vec2(uT*.004,0.))-.5)*.5), L=dot(t.rgb,vec3(.3,.55,.15)); vec3 lys=mix(vec3(.5,.27,.12),vec3(1.22,1.1,.9),smoothstep(.02,.8,L)); vec3 fig=mix(t.rgb/max(t.a,.04)*mix(vec3(2.1,1.8,1.5),vec3(1.12,1.02,.86),smoothstep(.12,.5,L)),lys,mix(.3,.58,smoothstep(.12,.5,L))); float kant2=1.-texture2D(uFig,f,3.4).a; fig+=vec3(1.1,.78,.42)*smoothstep(.12,.62,kant2)*.75;
        float fa=t.a*opl*uJe*(.9-.16*N(q*vec2(1.1,.7)+vec2(0.,-uT*.006))*(1.-smoothstep(.5,.85,f.y))); vec3 aura=vec3(1.5,1.1,.6)*au*(1.-t.a*.8)*uJe*mix(.3,1.,opl)*.6;
        // Satt sammen bakfra og fram. A er hvor mye av nattehimmelen som dekkes.
        vec3 col=bak+str*.55+aura; float A=clamp(max(g*uGl*1.9,au*uJe),0.,.98); col=mix(col,fig,fa); A=mix(A,1.,fa);
        float slor=smoothstep(.36,.62,N(q*vec2(.5,1.15)+vec2(uT*.0045,.3)))*(1.-smoothstep(.2,.62,q.y+.08*sin(q.x*5.)))*smoothstep(.02,.2,q.y)*uAp*.72; col=mix(col,vec3(1.12,.86,.56)*uGl*(.35+.6*exp(-r*1.2)),slor); A=mix(A,1.,slor*.8);
        cl*=.97; col=mix(col,sc,cl); A=mix(A,1.,cl); col+=str*(.55+.45*cl)*.6*(1.-fa*.93)*smoothstep(0.,.05,q.y);
        gl_FragColor=vec4(max(col,0.)*kant,A*kant); }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(M * 4.6, M * 2.4), mat); m.position.copy(SYN).setY(M * 1.12); m.rotation.y = Math.atan2(0 - SYN.x, -500 - SYN.z); m.renderOrder = 11; m.frustumCulled = false; m.userData.mirror = true; m.onBeforeRender = tegnHam; G.scene.add(m);
  const lys = [new THREE.DirectionalLight(0xfff0d8, 2.2), new THREE.DirectionalLight(0xffc98a, 2.4), new THREE.HemisphereLight(0xfff6ea, 0xc99a66, 0.75)]; for (const l of lys) { l.layers.set(LAG); G.scene.add(l); }
  const Y = -70, cam = new THREE.PerspectiveCamera(25, 1, 0.5, 20); cam.layers.set(LAG); cam.position.set(0, Y + 0.72, -500 + 4.75); cam.lookAt(0, Y + 1.0, -500); lys[0].position.set(-2.6, Y + 3.2, -497.2); lys[0].target.position.set(0, Y + 1.2, -500); lys[1].position.set(1.6, Y + 2.6, -502.4); lys[1].target.position.set(0, Y + 1.3, -500); for (const l of lys) l.target && G.scene.add(l.target); for (const l of lys) { l.updateMatrixWorld(); l.target?.updateMatrixWorld(); }
  return (syn = { kappe: lagKappe(), m, u, rt, cam, lys, Y, S: null, p: null, arm: 0, mal: { ap: 0, je: 0, st: 0, gl: 0, arm: 0 }, v: { ap: 0.16, je: 0.42, st: 0.35, gl: 0.3, arm: 0.35 }, n: 0, tegnet: 0 });
}
function fjernSyn() { if (!syn) return; const { m, rt, lys } = syn; syn.kappe.fjern(); G.scene.remove(m); m.geometry.dispose(); m.material.dispose(); rt.dispose(); for (const l of lys) { G.scene.remove(l); if (l.target) G.scene.remove(l.target); l.dispose?.(); } if (syn.p) syn.p.gone = true; syn = null; }
// Åpne hender: armene løftes rolig ut til sidene, med håndflatene fram.
function stell(p, k) { const e = smooth(k), a = { x: e * 0.31, y: 0.86 + e * 0.3 + Math.sin(G.t * 0.6) * 0.006, z: 0.12 + e * 0.17, k: e }; p.grip = [1, -1].map((s) => ({ s, x: p.x + s * (0.3 + a.x), y: p.y + a.y, z: p.z + a.z, k: 1, apen: [0.1, 0.14, 0.05], vri: VRI })); return a; }
let VRI = 1.3; 
const D = new THREE.Vector3(), GULLSOL = new THREE.Color(1.0, 0.78, 0.5), T = new THREE.Color();
function stegSyn(dt) {
  if (G.cut !== syn.S) { fjernSyn(); return; } const { u, mal, v } = syn, a = { ap: u.uAp, je: u.uJe, st: u.uSt, gl: u.uGl };
  for (const k in a) { const d = mal[k] - a[k].value; a[k].value += Math.sign(d) * Math.min(Math.abs(d), v[k] * dt * (0.35 + 0.65 * smooth(Math.abs(d) * 4))); } syn.arm += clamp(mal.arm - syn.arm, -v.arm * dt, v.arm * dt);
  // Verden får lyset sitt derfra: snøen, Lydia og stripa på fjorden
  const k = clamp(u.uGl.value * 0.55 + u.uJe.value * 0.45, 0, 1), c = G.camera.position; D.set(SYN.x - c.x, M * 0.9 - c.y, SYN.z - c.z).normalize(); U.sunDir.value.lerp(D, smooth(k * 2.5)).normalize(); G.sun.position.copy(G.sun.target.position).addScaledVector(U.sunDir.value, 200);
  U.sunCol.value.lerp(GULLSOL, k); G.sun.color.lerp(GULLSOL, k); G.sun.intensity = G.sun.intensity * (1 - k) + k * 2.7; U.sunI.value = U.sunI.value * (1 - k) + k * 0.95; for (const [q, m] of [[U.hor.value, 0.1], [U.fog.value, 0.07]]) q.lerp(T.setRGB(0.62, 0.36, 0.17), k * m); U.amb.value.lerp(T.setRGB(0.5, 0.36, 0.22), k * 0.3);
  U.snow.value = 1; syn.n++;
}
// Hans eget bilde lages idet flaten skal tegnes, høyst én gang for hvert bilde
function tegnHam() {
  if (!syn || syn.sist === syn.n || !(syn.synlig || syn.tegnet < 3)) return; const { p, u, mal, n } = syn; syn.sist = n; if (!p?.av?.m || !p.av.m.visible || !(u.uJe.value > 0.001 || mal.je > 0 || syn.tegnet < 3)) return; syn.tegnet++; // de første bildene tegnes usynlig, så han er klar når himmelen åpner seg
 
  const r = G.renderer, old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, al = r.getClearAlpha(), natt = U.night.value; r.getClearColor(T); r.shadowMap.autoUpdate = false; U.night.value = 0; r.setRenderTarget(syn.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(G.scene, syn.cam); U.night.value = natt; r.setRenderTarget(old); r.setClearColor(T, al); r.shadowMap.autoUpdate = sh;
}
// Er han i bildet nå? Når kameraet ser på Lydia, trenger han ikke å tegnes.
const FR = new THREE.Frustum(), KULE = new THREE.Sphere(new THREE.Vector3(SYN.x, M * 0.71, SYN.z), M * 0.75), PV = new THREE.Matrix4();
function iBildet() { const c = G.camera; return FR.setFromProjectionMatrix(PV.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).intersectsSphere(KULE); }
// Himmelen, kanonen og skinnet gjøres klare når oppdraget starter. Flaten lagSyn lager, blir kastet etter scenen, så ett eksemplar beholdes for at shaderen skal leve.
// Et bitte lite bilde fra stedene ute på fjorden der kameraet skal fly, så byen og kirken alt ligger på skjermkortet når det klippes dit
const FLY = [[116, 4.6, -448], [110, 5.4, -451], [103, 6.4, -454]];
function kikk(fra, mot) {
  const r = G.renderer, old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }), c = new THREE.PerspectiveCamera(95, 1, G.camera.near, G.camera.far), sist = syn?.sist; c.position.set(...fra); c.lookAt(...mot); c.updateMatrixWorld();
  if (syn) syn.sist = syn.n; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(G.scene, c); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; if (syn) syn.sist = sist; rt.dispose();
}
let varmet = null;
function varm() { if (varmet === quality().lv) return; varmet = quality().lv; const gammel = syn; syn = null; lagSyn(); const s = syn; syn = gammel; const flate = new THREE.Mesh(s.m.geometry, s.m.material), ny = lagBazooka(), glo = lagGlo(), g = new THREE.Group(); g.add(s.kappe.g, flate, ny, glo); G.varm(g); beholdt = g; G.scene.remove(s.m); for (const l of s.lys) { G.scene.remove(l); if (l.target) G.scene.remove(l.target); } }
let beholdt = null;
// Kalles først i scenene. mal styrer åpningen (ap), ham (je), strålene (st), gløden (gl) og hendene (arm).
function himmel(S, med = true) {
  fjernSyn(); lagSyn(); syn.S = S; S.prop((g) => g.addEventListener('removed', () => { if (syn?.S === S) fjernSyn(); })); if (med) { const p = (syn.p = S.cast('k', 0, -500, 0, { look: JESUS, name: 'Jesus', feel: 'glad', y: syn.Y, act: 'ro' })); p.hidden = true; p.x = 0; p.z = -500; p.h = p.hT = 0; p.halo = false; }
  const gammel = S.each; S.each = (dt) => { gammel?.(dt); if (syn?.p) { const p = syn.p; p.hidden = true; const a = stell(p, syn.arm); drawPerson(p, 2); if ((syn.synlig = iBildet()) || syn.tegnet < 3) syn.kappe.steg(p, a); for (const m of [p.av?.m, p.av?.h]) if (m) m.layers.set(LAG); } }; return syn;
}

// ---------- Scenene ----------
const LY = [-54, -529], VEST = Math.atan2(SYN.x - LY[0], SYN.z - LY[1]), fram = (d, s = 0) => [LY[0] + Math.sin(VEST) * d - Math.cos(VEST) * s, LY[1] + Math.cos(VEST) * d + Math.sin(VEST) * s];
const gammelBazooka = (g) => { const k = lagAmenkanon(); k.liv(0, 0); g.add(k); };
// Kamera bak Lydia, lavt, med himmelen over: høyt format løfter blikket, så begge får plass
const bak = (S, d, s, y, opp, o = {}) => { const [x, z] = fram(-d, s), h = Math.max(groundH(x, z), groundH(...LY)); S.cam({ see: [], up: 0, fov: 46, tau: 9, shake: 0.008, fokus: 0, at: (k) => [[x + (LY[0] - x) * k * 0.07, h + y, z + (LY[1] - z) * k * 0.07], [SYN.x, h + (portrait() ? opp * 1.12 : opp), SYN.z]], ...o }); };
const SC = {
  lyset: { hour: TID, music: 'andakt', weather: 'clear', focus: LY, *play(S) {
    S.sky = [0.42, 0]; const H = himmel(S), L = S.cast('l', ...LY, VEST, { feel: 'undrer' }), h = groundH(...LY); let holder = 0, form = 0, lofter = 0; const g0 = S.prop(gammelBazooka), ny = lagBazooka(); ny.visible = false; S.prop((g) => g.add(ny)); const glo = lagGlo(); S.prop((g) => g.add(glo)); glo.visible = false; const M4 = new THREE.Object3D(), foran = fram(0.95, -0.12);
    const forrige = S.each; S.each = (dt) => { // bazookaen: på ryggen, løftet av lyset, forvandlet, og på plass igjen
      forrige(dt); lofter = damp(lofter, holder, 1.5, dt); const b = form > 0.5 ? ny : g0, sv = Math.sin(G.t * 1.1) * 0.02; festBazooka(M4, L, 0); g0.visible = form < 0.5; ny.visible = form >= 0.5; const e = smooth(lofter); b.position.lerpVectors(M4.position, V.set(foran[0], h + 1.5 + sv, foran[1]), e); b.position.y += Math.sin(e * Math.PI) * 0.75; b.quaternion.slerpQuaternions(M4.quaternion, Q.setFromEuler(E.set(-0.12, VEST + 1.45, 0, 'YXZ')), e); b.updateMatrixWorld();
      if (ny.visible) ny.liv(dt, smooth((lofter - 0.55) / 0.4) * (0.94 + 0.06 * Math.sin(G.t)), 1); glo.visible = glod > 0.01; glod = damp(glod, glodMal, 2.6, dt); glo.styrke(glod); glo.position.copy(b.position); if (glod > 0.2 && Math.random() < dt * (quality().lv ? 26 : 9)) puff(b.position.x + rand(-0.5, 0.5), b.position.y + rand(-0.3, 1.6), b.position.z + rand(-0.5, 0.5), { color: 0xffdf9a, vy: -0.25, spread: 0.1, life: 1.6, size: 0.035, size1: 0.008, glow: 2.2 });
    }; let glod = 0, glodMal = 0; const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    // 1: Lydia alene ved fjorden. Skyene ligger tett.
    S.look('l', [SYN.x, 200, SYN.z]); bak(S, 4.6, 1.3, 0.8, 190, { fov: 46 }); yield; for (const [a, b] of [[FLY[0], [-60, 34, -512]], [FLY[2], [-120, 66, -526]], [[96, 9, -457], [-120, 66, -526]]]) kikk(a, b); yield* S.hold(2.4);
    S.cu('l', undefined, { yaw: 0.5, d: 1.7, up: -0.04, fov: 30 }); H.mal.gl = 0.32; yield* S.say('l', 'Er det noen der? Jeg har egentlig korøvelse.', { feel: 'undrer' });
    // 2: Himmelen åpner seg, sett fra vannet med Stavkirken foran
    S.music = null; sfx('sug'); H.mal.ap = 1; H.mal.gl = 1; H.mal.st = 0.55; bak(S, 5.6, 1.7, 0.65, 215, { fov: 52 }); yield* S.hold(3.4);
    S.music = 'innflyging'; H.mal.je = 1; H.mal.st = 1; H.mal.arm = 1; S.fly(FLY, [[-60, 34, -512], [-90, 52, -520], [-120, 66, -526]], 9, { fov: 50, fokus: 0, up: 0, shake: 0.02 }); yield* S.hold(5.2);
    bak(S, 4.8, 1.5, 0.6, 225, { fov: 50 }); yield* S.say('k', 'Lydia.');
    S.cu('l', undefined, { yaw: -0.42, d: 1.6, up: -0.06, fov: 29 }); S.feel('l', 'undrer'); yield* S.say('l', 'Har jeg glemt noe?', { feel: 'undrer' });
    naer(S); yield* S.say('k', 'Ja. Å hvile.');
    S.cu('l', undefined, { yaw: 0.46, d: 1.45, up: -0.05, fov: 27 }); yield* S.say('l', 'Hvis jeg slipper, faller alt sammen.', { feel: 'trist' });
    bak(S, 3.6, -1.1, 0.75, 225, { fov: 48 }); yield* S.say('k', 'Du har aldri båret det alene.');
    S.cu('l', undefined, { yaw: -0.38, d: 1.4, up: -0.04, fov: 26 }); yield* S.say('l', 'Det føltes sånn. I sju år.', { feel: 'trist' });
    naer(S, 1); yield* S.say('k', 'Jeg vet det. Jeg var der.'); S.cu('l', undefined, { yaw: 0.3, d: 1.35, up: -0.04, fov: 25 }); S.feel('l', 'varm'); yield* S.hold(1.5);
    // 3: Bazookaen løftes av henne og forvandles i lyset
    glodMal = 0.55; holder = 1; bak(S, 4.6, 1.8, 0.8, 200, { fov: 50 }); yield* S.say('k', 'Du har gitt bort alt du hadde. Fra nå av skal du aldri gå tom.'); glodMal = 1.5; sfx('amen'); yield* S.hold(1.3); form = 1; glodMal = 0.06;
    S.look('l', { x: foran[0], y: h + 1.5, z: foran[1] }); { const a = VEST + 2.2, [x, z] = foran; S.cam({ see: [], up: 0, fov: portrait() ? 52 : 34, tau: 6, fokus: { x, y: h + 1.5, z }, at: (k) => { const q = a + k * 0.5, r = (portrait() ? 3.3 : 2.35) - k * 0.2; return [[x + Math.sin(q) * r, h + 1.42 + k * 0.12, z + Math.cos(q) * r], [x, h + 1.56, z]]; } }); } yield* S.hold(3.2);
    S.two(['l'], { side: 1, d: 2.3, bias: 0.3, fov: 38, fokus: 'l' }); yield* S.say('l', 'Den der? Den er ikke godkjent av Kirkemøtet.', { feel: 'undrer' });
    S.look('l', [SYN.x, 200, SYN.z]); naer(S); yield* S.say('k', 'Den er godkjent.'); holder = 0; glodMal = 0;
    S.cu('l', undefined, { yaw: 0.44, d: 1.6, up: -0.04, fov: 29 }); S.feel('l', 'glad'); yield* S.hold(1.3);
    bak(S, 4, 1.3, 0.7, 225, { fov: 48 }); yield* S.say('k', 'Og Lydia. La noen hjelpe deg.'); S.cu('l', undefined, { yaw: -0.36, d: 1.4, up: -0.04, fov: 26 }); yield* S.say('l', 'Jeg skal prøve.', { feel: 'varm' });
    S.fly([[96, 9, -457], [104, 7, -454], [114, 5, -449]], [[-120, 66, -526], [-120, 66, -526], [-120, 64, -526]], 9, { fov: 50, fokus: 0, up: 0, shake: 0.02 }); yield* S.say('k', 'Fred være med deg.'); yield* S.hold(1.6);
    H.v.je = 0.3; H.mal.je = 0; H.mal.arm = 0.8; H.mal.st = 0.35; H.mal.gl = 0.5; H.v.ap = 0.09; H.mal.ap = 0.45; bak(S, 5.4, 1.7, 0.7, 200, { fov: 50 }); yield* S.hold(3.4); S.fade(1, 1.1); yield* S.hold(1.2);
  } },
  etterpå: { hour: TID, music: 'stue', weather: 'clear', focus: LY, *play(S) {
    S.sky = [0.36, 0]; const H = himmel(S, false); H.u.uGl.value = H.mal.gl = 0.42; H.u.uAp.value = H.mal.ap = 0.5; H.u.uSt.value = H.mal.st = 0.22; const [jx, jz] = fram(-7, 3.4), [kx, kz] = fram(-0.15, 1.5), L = S.cast('l', ...LY, VEST, { feel: 'varm' }), ny = lagBazooka(); S.cast('j', jx, jz, 'l', { feel: 'undrer', look2: [SYN.x, 160, SYN.z] }); S.prop((g) => g.add(ny)); const f = S.each; S.each = (dt) => { f(dt); festBazooka(ny, L, 0); ny.liv(dt, 0.12, 0.8); };
    S.walk('j', kx, kz, { sp: 2.6, face: 'l' }); S.look('l', [SYN.x, 90, SYN.z]); { const h = groundH(...LY), [x, z] = fram(-6.4, -1.7); S.cam({ see: [], up: 0, fov: 44, tau: 8, fokus: 0, at: (k) => [[x, h + 1.5 - k * 0.15, z], [LY[0] + Math.sin(VEST) * 30, h + 4.6, LY[1] + Math.cos(VEST) * 30]] }); } yield* S.until(() => !S.walking('j'), 4);
    S.face('l', 'j'); S.look('l', 'j'); S.look('j', 'l'); S.two(['j', 'l'], { side: -1, d: 2.6, bias: 0.3 }); yield* S.say('j', 'Hele fjorden lyste! Hva skjedde?', { feel: 'undrer' }); S.cu('l', 'j', { yaw: 0.4 }); yield* S.say('l', 'Jeg fikk beskjed om å hvile.', { feel: 'varm' });
    S.cu('j', 'l', { yaw: -0.36 }); yield* S.say('j', 'Av hvem?', { feel: 'undrer' }); S.ots('j', 'l', { side: -1 }); yield* S.say('l', 'Du ville ikke trodd meg.', { feel: 'glad' });
    S.look('j', { x: LY[0], y: groundH(...LY) + 1.4, z: LY[1] }); { const h = groundH(...LY); S.cam({ see: ['l'], face: [], up: 0.05, fov: 34, tau: 6, fokus: 'l', at: (k) => { const a = L.h + 2.35 + k * 0.3, r = 2.2; return [[L.x + Math.sin(a) * r, h + 1.55, L.z + Math.cos(a) * r], [L.x, h + 1.4, L.z]]; } }); } yield* S.say('j', 'Lydia. Bazookaen din har glorie.', { feel: 'undrer' });
    S.look('j', 'l'); S.two(['j', 'l'], { side: -1, d: 2.5, bias: 0.25 }); yield* S.say('l', 'Ja. Den er godkjent.', { feel: 'glad' }); yield* S.hold(1.4); S.fade(1, 0.6); yield* S.hold(0.6);
  } },
};
// Nærmere ham: ansiktet, skuldrene og hendene fyller bildet, og kameraet står nesten stille
const naer = (S, s = 0) => { const h = groundH(...LY); S.cam({ see: [], up: 0, fov: portrait() ? 21 : 24, tau: 12, shake: 0.004, fokus: 0, at: (k) => [[LY[0], h + 1.4, LY[1]], [SYN.x + (s ? 14 : -10) + k * 6, M * (0.93 + k * 0.012), SYN.z]] }); };
for (const k in SC) { SC[k].id = k; SCENES[k] = SC[k]; }

// ---------- Oppdraget ----------
const L = 'Lydia', LOOK = [
  { skin: 0xe3ab82, hair: 0x7a4a26, hs: 'short', shirt: 0x5a7fa8, pants: 0x2b2d42, shoes: 0xe8e4da, size: 0.95 },
  { skin: 0x8a5a3c, hair: 0x1a1412, hs: 'short', beard: 0x1a1412, shirt: 0xe8a13a, jacket: 0xe2762a, pants: 0x2f3a4a, lue: 0x2f3a4a, shoes: 0x3a2c22 },
  { skin: 0xf0c4a2, hair: 0xe9e6e0, hs: 'bun', her: true, glasses: true, shirt: 0xc9b7d8, jacket: 0x6b4f7a, skirt: 0x4a3f5a, long2: true, tights: 0x3a3a44, shoes: 0x3a2c22, size: 0.93 }];
let O = null, lysB = null;
// Replikkene her ute er Lydias egne og leses med stemmen hennes, som i scenene. E eller «Neste» går videre.
function* si(text) {
  G.talking = true; dialog(L, text, true); const V = speak('l', text); let t = 0, blip = 0, gap = 0; yield;
  while (!(t > 0.35 && tap('next')) && gap < 0.5 && (V && !V.failed ? t < V.dur + 3 : t < 1.6 + text.length * 0.062)) { t += G.dt; blip -= G.dt; if (V?.ended) { gap += G.dt; G.speaker = null; } if (!V && blip < 0 && t < text.length * 0.035) { sfx('talk'); blip = 0.09; } yield; }
  V?.stop(); dialog(); G.talking = false;
}
const seg = VEI.slice(1).map((b, i) => Math.hypot(b[0] - VEI[i][0], b[1] - VEI[i][1])), LANG = seg.reduce((a, b) => a + b, 0);
const punkt = (s) => { let i = 0; s = clamp(s, 0, LANG); while (i < seg.length - 1 && s > seg[i]) s -= seg[i++]; const k = s / seg[i], [a, b] = [VEI[i], VEI[i + 1]]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
const langs = (p) => { let best = 1e9, ut = 0, n = 0; seg.forEach((l, i) => { const [a, b] = [VEI[i], VEI[i + 1]], k = clamp(((p.x - a[0]) * (b[0] - a[0]) + (p.z - a[1]) * (b[1] - a[1])) / (l * l), 0, 1), d = Math.hypot(a[0] + (b[0] - a[0]) * k - p.x, a[1] + (b[1] - a[1]) * k - p.z); if (d < best) { best = d; ut = n + l * k; } n += l; }); return ut; };
const VED = [2, 3, 4].map((i) => seg.slice(0, i).reduce((a, b) => a + b, 0)); // hvor langs veien de tre stedene ligger
// Lyset holder seg et stykke foran, og venter når man stopper
function stegLys(dt) {
  if (!O || !lysB) return; const f = G.focus, m = O.mal; if (m) { O.x = damp(O.x, m.x, 2.4, dt); O.z = damp(O.z, m.z, 2.4, dt); O.y = damp(O.y, m.y, m.v || 2, dt); } else { const til = Math.min(O.til, langs(f) + 9.5); O.s += clamp((til - O.s) * 1.6, -3, Math.max(13, til - O.s)) * dt; const [x, z] = punkt(O.s); O.x = damp(O.x, x, 5, dt); O.z = damp(O.z, z, 5, dt); O.y = damp(O.y, groundH(O.x, O.z) + 2.1, 4, dt); }
  O.k = damp(O.k, O.pa, 1.6, dt); const y = O.y + Math.sin(G.t * 1.4) * 0.12; lysB.visible = O.k > 0.01 && !G.cut; lysB.position.set(O.x, y, O.z); lysB.styrke(O.k * (1 + 0.05 * Math.sin(G.t * 0.9))); if (!lysB.visible) return; G.flash = { x: O.x, z: O.z, t: 0.075 * O.k }; O.stov -= dt; if (O.stov < 0) { O.stov = quality().lv ? 0.045 : 0.13; puff(O.x + rand(-0.15, 0.15), y + rand(-0.15, 0.15), O.z + rand(-0.15, 0.15), { color: 0xffd98a, vy: 0.18, spread: 0.25, life: rand(1.2, 2.4), size: 0.05, size1: 0.008, glow: 2 }); }
}
function* foelg(til, sted, text) { O.mal = null; O.til = til; objective(text); G.target = { ...sted, r: 3 }; while (dist(G.focus, sted) > 3.2 || G.car) { if (G.car && dist(G.focus, sted) < 7) prompt(key('F', 'Gå ut av bilen')); yield; } G.target = null; objective(''); }
function* knapp(text, ved, r = 3.4) { while (true) { if (dist(G.player, ved) < r && !G.car) { prompt(`[E] ${text}`); if (tap('use')) break; } yield; } prompt(''); }
const snu = (p, q) => { p.h = Math.atan2(q.x - p.x, q.z - p.z); };
function* staa(gen) { const p = G.player; G.hold = () => { p.vx = p.vz = 0; }; p.vx = p.vz = 0; yield* gen; G.hold = null; }
function* spill() {
  const p = G.player, folk = [npc(LOOK[0], STEDER[0], Math.PI / 2, { cue: 'cold', feel: 'trist' }), npc(LOOK[1], STEDER[1], Math.PI / 2, { cue: 'skuld', feel: 'trist' })], [q0, q1] = folk; for (const q of folk) q.fixed = true;
  const benk = STEDER[2], q2 = npc(LOOK[2], { x: benk.x, z: benk.z + 0.5 }, -Math.PI / 2, { pose: 'sit', cue: '', feel: 'trist', face: false }); q2.fixed = true;
  { const g = new THREE.Group(); for (const [z, y, x, w] of [[0, 0.44, 0.02, 0.13], [0, 0.44, 0.17, 0.13], [0, 0.44, -0.13, 0.13]]) part(g, 'box', 0x8a5a36, x, y, z, w, 0.045, 1.9); for (const y of [0.66, 0.84]) part(g, 'box', 0x8a5a36, 0.27, y, 0, 0.04, 0.13, 1.9); for (const z of [-0.75, 0.75]) { part(g, 'box', 0x2a2c30, 0.03, 0.21, z, 0.42, 0.42, 0.06); part(g, 'box', 0x2a2c30, 0.29, 0.62, z, 0.05, 0.6, 0.06); } g.position.set(benk.x, groundH(benk.x, benk.z), benk.z); G.scene.add(g); onEnd(() => G.scene.remove(g)); }
  const vaffel = new THREE.Group(); part(vaffel, 'cyl', 0xd9983c, 0, 0, 0, 0.15, 0.018, 0.15); part(vaffel, 'cyl', 0xe0a548, 0.02, 0.02, 0.01, 0.15, 0.018, 0.15); vaffel.visible = false; G.scene.add(vaffel); onEnd(() => G.scene.remove(vaffel));
  yield* wait(0.8); yield* staa(si('Koret, kjelen, taket, Jonas. Jeg skal bare ha fem minutter.')); O.pa = 1; sfx('hjerte'); snu(p, { x: O.x, z: O.z }); yield* wait(1); yield* si('Hva er det som lyser?');
  // Den som fryser
  yield* foelg(VED[0], STEDER[0], 'Følg lyset'); O.mal = { x: q0.x, z: q0.z, y: groundH(q0.x, q0.z) + 2.7 }; objective('Han fryser'); yield* knapp('Gi ham skjerfet ditt', q0); objective(''); snu(p, q0); q0.h = Math.atan2(p.x - q0.x, p.z - q0.z); p.cue = 'rekk'; p.cueT = 0; yield* staa((function* () { yield* wait(0.5); q0.look = { ...q0.look, scarf: 0xd8336f }; sfx('coin'); q0.cue = 'varme'; q0.feel = 'varm'; yield* si('Her, ta skjerfet mitt. Jeg har kor. Det holder meg varm.'); })()); p.cue = undefined; q0.cue = 'wave'; O.mal.y += 0.6; yield* wait(1);
  // Den som er sulten
  yield* foelg(VED[1], STEDER[1], 'Følg lyset'); q0.cue = ''; O.mal = { x: q1.x, z: q1.z, y: groundH(q1.x, q1.z) + 2.8 }; objective('Han har ikke spist i dag'); yield* knapp('Gi ham vafler', q1); objective(''); snu(p, q1); q1.h = Math.atan2(p.x - q1.x, p.z - q1.z); p.cue = 'rekk'; p.cueT = 0; O.vaffel = [vaffel, p]; yield* staa((function* () { yield* wait(0.8); O.vaffel = [vaffel, q1]; q1.cue = 'rekk'; q1.cueT = 0; q1.feel = 'glad'; sfx('coin'); yield* si('Du må jo spise. Ta to.'); })()); p.cue = undefined; q1.cue = 'varme'; yield* wait(1);
  // Den som er alene
  yield* foelg(VED[2], STEDER[2], 'Følg lyset'); O.mal = { x: benk.x + 1.9, z: benk.z + 1.6, y: groundH(benk.x, benk.z) + 2.7 }; objective('Hun sitter alene'); yield* knapp('Sett deg ned litt', benk, 3.6); objective('');
  { const h = groundH(benk.x, benk.z), t0 = G.t; Object.assign(p, { x: benk.x, z: benk.z - 0.4, y: h, h: -Math.PI / 2, vx: 0, vz: 0, vy: 0, pose: 'sit', cue: '' }); O.sitter = { x: p.x, y: h, z: p.z }; G.hold = () => Object.assign(p, O.sitter, { vx: 0, vz: 0, h: -Math.PI / 2 }); G.view = () => { const k = 1 - Math.exp(-(G.t - t0) / 9), c = G.camera; c.position.set(benk.x - 3.5 + k * 0.3, h + 1.35, benk.z - 1.9 + k * 1.1); c.lookAt(benk.x, h + 0.92, benk.z); };
    yield* wait(0.7); q2.cue = 'nod'; p.gaze = q2; q2.gaze = p; yield* si('Er du alene i kveld? Da sitter jeg litt.'); q2.feel = 'varm'; q2.cue = ''; for (let t = 0; t < 5 && !tap('next') && !tap('use'); t += G.dt) { O.time = Math.max(O.time, 20.9 + smooth(t / 5) * 0.95); yield; } O.time = 21.85; yield* si('Fem minutter, sa jeg. Det har gått en time.');
    p.gaze = q2.gaze = null; q2.cue = 'wave'; p.pose = null; p.cue = undefined; p.x = benk.x - 0.9; p.y = h; O.sitter = null; G.hold = G.view = null; G.cam.yaw = Math.PI; G.cam.pitch = 0.05; }
  // Over til Stavkirken
  yield* foelg(LANG, STAVE, 'Følg lyset over til Stavkirken'); O.mal = { x: STAVE.x, z: STAVE.z - 6, y: 60, v: 0.55 }; objective(''); sfx('win'); G.cam.idle = 0; { const c0 = G.camera.position.clone(), a = new THREE.Vector3(); snu(p, STAVE); G.hold = () => { p.vx = p.vz = 0; }; G.view = () => { G.camera.position.copy(c0); a.lerp(V3.set(O.x, O.y, O.z), 1 - Math.exp(-G.dt * 3)); G.camera.lookAt(a); }; a.set(O.x, O.y, O.z); yield* wait(3.4); G.hold = G.view = null; }
  O.pa = 0; O.k = 0; yield* cut(SC.lyset); const ny = !G.save.side.hellig; premie(); yield* cut(SC.etterpå); O.ny = ny;
}
const V3 = new THREE.Vector3();
function premie() { const s = G.save.side; if (s.hellig) return; s.hellig = true; s.lys = (s.lys || 0) + 1; G.save.booms = Math.max(1, G.save.booms); addPoints(PREMIE, true); writeSave(); }
function rydd() { // alltid, enten det gikk bra eller ble avbrutt
  const o = O; if (!o) return; O = null; G.alene = false; fjernSyn(); if (lysB) { G.scene.remove(lysB); lysB = null; } const l = G.duo[1], j = G.duo[0]; for (const p of G.duo) { p.cue = undefined; p.gaze = p.grip = null; p.feel = undefined; p.hidden = false; p.fixed = false; if (p.pose === 'sit' && !p.car) p.pose = null; } Object.assign(j, { car: l.car, pose: l.car ? 'sit' : null, x: l.x + Math.cos(l.h) * 1.3, z: l.z - Math.sin(l.h) * 1.3, vx: 0, vy: 0, vz: 0, tilt: 0, state: 'idle', dance: 0 }); j.y = l.car ? l.y : groundH(j.x, j.z);
  G.active = o.active; G.weapon = o.weapon; G.hour = o.hour; G.lastHour = Math.floor(o.hour); G.flash = null; G.hold = G.view = null; forceWeather('scene', null); U.snow.value = o.sno; U.cover.value = o.cover; G.warm = Math.max(G.warm, 0.2);
}
function start() {
  if (G.mode === 'shop') G.resume(); const j = G.duo[0]; O = { active: G.active, weapon: G.weapon, hour: G.hour, sno: U.snow.value, cover: U.cover.value, time: 20.9, x: START.x - 6, z: START.z - 0.6, y: 3.4, s: 4, til: 0, mal: { x: START.x - 5.5, z: START.z - 0.5, y: 2.4 }, k: 0, pa: 0, stov: 0 };
  runSide(NAVN, spill(), { stop: rydd, done: () => { if (ferdig) { ferdig = false; sfx('win'); toast('Hellige Amen', `Godkjent. Av høyeste instans. Uendelig med amen, og +${PREMIE} nåde`, 6500); } else toast(NAVN, 'Lyset er der fortsatt', 3500); writeSave(); } });
  G.active = 1; G.alene = true; G.weapon = 0; if (j.car) j.car = null; Object.assign(j, { hidden: true, fixed: true, x: -36, z: -20, vx: 0, vz: 0 }); const p = G.player; Object.assign(p, { x: START.x, z: START.z, y: groundH(START.x, START.z), h: -Math.PI / 2, vx: 0, vz: 0, vy: 0, pose: null, state: 'idle', dance: 0, tilt: 0 }); G.cam.yaw = -Math.PI / 2; G.cam.pitch = 0.06; G.warm = 1; figurKlar(JESUS); varm(); lysB = lagGlo(0.11); G.scene.add(lysB);
}
let ferdig = false; const NAVN = 'Lyset over fjorden';
export const lys = { start, varm, STEDER, STAVE, get pagar() { return !!O; }, get syn() { return syn; }, set vri(v) { VRI = v; }, spot: null };
export function initLys() {
  lys.spot = addSpot({ x: START.x, z: START.z, r: 2, icon: '✨', color: '#c9962e', name: NAVN, ask: 'Gå ut litt alene', open: () => { const sett = G.save.side.hellig; offer({ name: NAVN, sub: 'Et sideoppdrag for Lydia', desc: 'Lydia trenger fem minutter for seg selv. Så er det noe som lyser borte i gata.', reward: sett ? 'Du har sett det før. Det er like fint.' : `+${PREMIE} nåde, og noe som aldri tar slutt`, yes: start }); } });
}
// Siste steg i hvert bilde, etter at himmelen og folkene er satt
export function oppdaterLys(dt) {
  if (O) { // kvelden står stille, klar og kald, med snø på bakken
    if (!G.cut) { forceWeather('scene', 'clear'); G.hour = O.time; G.lastHour = Math.floor(O.time); U.cover.value = 0.42; G.safe = Math.max(G.safe, 1); G.sin = 0; stegLys(dt); if (O.vaffel) { const [g, q] = O.vaffel, m = q.av?.haandM; g.visible = !!m; if (m) { g.position.setFromMatrixPosition(m); g.position.y += 0.02; } } } U.snow.value = 1;
    if (G.save.side.hellig && O.ny === true) ferdig = true;
  }
  if (syn) stegSyn(dt);
}
