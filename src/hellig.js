// Hellige Amen: Amen-bazookaen slik den blir etter «Lyset over fjorden». Hvitt porselen, blankt gull, glorie og lysvinger.
// Henger på ryggen til vanlig og løftes til skulderen når man sikter. Skuddet er bare lys: alle rundt blir velsignet, ingenting blir skadet.
import * as THREE from 'three';
import { G, clamp, damp, rand, pick, smooth, hellig } from './util.js';
import { puff } from './gfx.js';
import { U, fx, quality } from './shade.js';
import { groundH } from './world.js';
import { bless } from './people.js';
import { sfx } from './audio.js';

const TAU = Math.PI * 2, ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, HVIT = 0xfbf7ee, GULL = 0xffc65a;
let mat = null, former = null;

// ---------- Overflatene ----------
// Graveringen tegnes tre ganger med samme penn: farge, blankhet og relieff. u går rundt røret, v langs det.
function gravering() {
  const W = 1024, H = 1024, tegn = (bunn, strek, fyll) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = bunn; g.fillRect(0, 0, W, H); g.strokeStyle = strek; g.fillStyle = fyll; g.lineCap = 'round';
    const blad = (x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -l * 0.42, l, 0); g.quadraticCurveTo(l * 0.45, l * 0.22, 0, 0); g.fill(); g.restore(); };
    for (const x0 of [0, 512, 1024]) { // to ranker, over og under. Skriften står på hver side
      for (const s of [-1, 1]) { g.lineWidth = 7; g.beginPath(); for (let y = 0; y <= H; y += 8) { const x = x0 + s * Math.sin((y / H) * TAU * 2) * 62; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); for (let i = 0; i < 16; i++) { const y = ((i + 0.5) / 16) * H, t = (y / H) * TAU * 2, x = x0 + s * Math.sin(t) * 62; blad(x, y, s * (Math.cos(t) > 0 ? 0.5 : 2.6), 40); blad(x, y, s * (Math.cos(t) > 0 ? -2.2 : -0.8), 27); } }
      for (let i = 0; i < 4; i++) { const y = ((i + 0.5) / 4) * H; for (let k = 0; k < 8; k++) blad(x0, y, (k / 8) * TAU, k % 2 ? 22 : 36); g.beginPath(); g.arc(x0, y, 8, 0, 7); g.fill(); }
      g.lineWidth = 3; for (const e of [-104, -96, 96, 104]) { g.beginPath(); g.moveTo(x0 + e, 0); g.lineTo(x0 + e, H); g.stroke(); }
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 128px Georgia, "Times New Roman", serif'; for (const [x, r] of [[256, 1], [768, -1]]) for (const y of [H * 0.27, H * 0.73]) { g.save(); g.translate(x, y); g.rotate((r * Math.PI) / 2); g.fillText('AMEN', 0, 6); g.restore(); }
    for (const x of [256, 768]) for (const y of [0, H / 2, H]) { g.fillRect(x - 5, y - 34, 10, 68); g.fillRect(x - 24, y - 8, 48, 10); }
    return c;
  };
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(tegn('#fbf7ee', '#d59b2c', '#e2a93a'), true), blank: tex(tegn('rgb(0,58,0)', 'rgb(0,66,255)', 'rgb(0,60,255)')), relieff: tex(tegn('#c8c8c8', '#3c3c3c', '#505050')), skinn: tex(tegn('#0b0906', '#7a4a10', '#8a5614'), true) };
}
const RING = 'float ring(float d,float r,float w){ float e=abs(d-r); return exp(-e*e/(w*w)); }';
function lagMat() {
  const G0 = gravering(), std = (o) => fx(new THREE.MeshStandardMaterial({ envMapIntensity: 1.5, ...o }), { rim: 1 }), vert = 'varying vec2 vQ; void main(){ vQ=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  mat = {
    porselen: std({ map: G0.map, metalnessMap: G0.blank, roughnessMap: G0.blank, metalness: 1, roughness: 1, bumpMap: G0.relieff, bumpScale: 1.6, emissiveMap: G0.skinn, emissive: 0xffffff, emissiveIntensity: 1.1 }),
    hvit: std({ color: HVIT, metalness: 0.05, roughness: 0.2, emissive: 0x2a241a }), gull: std({ color: 0xffcb66, metalness: 1, roughness: 0.16, emissive: 0x4a2c08, emissiveIntensity: 0.55 }),
    lys: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.45, 0.95) }), kjerne: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.7, 1.3) }),
    // Glorien rundt munningen: en tynn strek av lys med et mykt skinn
    ring: new THREE.ShaderMaterial({ ...ADD, uniforms: { uT: U.time, uK: { value: 1 } }, vertexShader: vert, fragmentShader: `varying vec2 vQ; uniform float uT,uK; ${RING} void main(){ float d=length(vQ), a=atan(vQ.y,vQ.x); float s=ring(d,.6,.022)*1.5+ring(d,.6,.09)*.34+ring(d,.7,.012)*.5*(.55+.45*cos(a*12.+uT*.35))+exp(-d*d*5.)*.22; s*=smoothstep(1.,.78,d); gl_FragColor=vec4(vec3(1.,.8,.46)*s*uK,1.); }` }),
    // Mykt skinn som alltid vender mot kameraet
    skinn: new THREE.ShaderMaterial({ ...ADD, uniforms: { uK: { value: 1 }, uS: { value: 1 } }, vertexShader: 'varying vec2 vQ; uniform float uS; void main(){ vQ=uv*2.-1.; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=position.xy*uS; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 vQ; uniform float uK; void main(){ float d=length(vQ); float s=(exp(-d*d*7.)*.6+exp(-d*2.6)*.28)*smoothstep(1.,.45,d); gl_FragColor=vec4(vec3(1.,.78,.42)*s*uK,1.); }' }),
    // Vingene: fjær av lys i vifte. uU er hvor åpne de er.
    vinge: new THREE.ShaderMaterial({ ...ADD, uniforms: { uT: U.time, uU: { value: 0 } }, vertexShader: `attribute vec3 aF; varying vec2 vQ; varying float vN; uniform float uT,uU; void main(){ float n=aF.x, s=aF.y, r=aF.z, u=uU; // n: hvilken fjær (0–1), s: side, r: rad
        float lng=mix(.62,.3,n)*(1.-r*.34)*mix(.5,1.,u), a=mix(.06,mix(.22,1.62,n)+r*.08,u)+sin(uT*1.5+n*1.3)*.05*u, x=position.x*lng, w=position.y*mix(.05,.066,u)*(1.+r*.15);
        vec2 q=vec2(x,w+x*x*.34*u*(.4+n)); q=vec2(cos(a)*q.x-sin(a)*q.y,sin(a)*q.x+cos(a)*q.y); float ut=mix(.12,.62,u);
        vec3 p=vec3(s*(.075+q.y*ut*.72+x*.1*u+r*.006),.05+q.y*.92,-.02-q.x); vQ=vec2(position.x,position.y); vN=n; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 vQ; varying float vN; uniform float uU; void main(){ float x=vQ.x, y=vQ.y; float b=smoothstep(0.,.12,x)*sqrt(max(1.-pow(x,3.4),0.)); float e=abs(y)/max(b,.02); if(e>1.) discard;
        float st=exp(-y*y*220.)*.8, fan=.78+.22*sin((x*9.+abs(y)*2.4)*6.2832), kant=smoothstep(.62,1.,e)*.5; float s=(.3+fan*.2+kant+st)*(1.-smoothstep(.72,1.,x)*.55); vec3 c=mix(vec3(1.,.7,.3),vec3(1.,.95,.84),smoothstep(.05,.7,x)); gl_FragColor=vec4(c*s*mix(.3,.62,uU),1.); }` }),
  };
}
function lagFormer() {
  const drei = (P, seg = 36) => new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2), f = (former = {});
  f.ror = new THREE.CylinderGeometry(0.083, 0.083, 0.86, 40, 1, true).rotateX(Math.PI / 2);
  f.trakt = drei([[0.086, 0.42], [0.1, 0.425], [0.103, 0.445], [0.094, 0.46], [0.09, 0.5], [0.095, 0.56], [0.113, 0.62], [0.143, 0.67], [0.166, 0.695], [0.172, 0.706], [0.168, 0.716], [0.152, 0.708], [0.126, 0.67], [0.1, 0.61], [0.078, 0.5], [0.074, 0.42]], 44);
  f.bak = drei([[0.05, -0.62], [0.09, -0.63], [0.118, -0.622], [0.122, -0.61], [0.112, -0.59], [0.092, -0.55], [0.086, -0.5], [0.094, -0.46], [0.102, -0.445], [0.1, -0.425], [0.086, -0.42]], 40);
  f.hvitring = drei([[0.095, 0.47], [0.105, 0.49], [0.106, 0.53], [0.098, 0.555]], 40); f.band = drei([[0.083, -0.016], [0.092, -0.014], [0.095, -0.006], [0.095, 0.006], [0.092, 0.014], [0.083, 0.016]], 40);
  f.perle = new THREE.SphereGeometry(0.0095, 10, 8); f.glorie = new THREE.TorusGeometry(0.232, 0.0052, 8, 64); f.flate = new THREE.PlaneGeometry(2, 2); f.skive = new THREE.CircleGeometry(0.1, 28); f.bakskive = new THREE.CircleGeometry(0.052, 24).rotateY(Math.PI);
  { const s = new THREE.Shape(), a = 0.012, h = 0.056; s.moveTo(-a, -0.05); for (const [x, y] of [[-a * 0.7, 0], [-0.034, -a * 0.6], [-0.034, a * 1.2], [-a * 0.7, a * 0.8], [-a, h], [a, h], [a * 0.7, a * 0.8], [0.034, a * 1.2], [0.034, -a * 0.6], [a * 0.7, 0], [a, -0.05]]) s.lineTo(x, y); s.closePath(); f.kors = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }).translate(0, 0, -0.006); }
  const bue = (P, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q))), 20, r, 10); f.grep = bue([[0, -0.08, 0.06], [0, -0.14, 0.045], [0, -0.2, 0.02], [0, -0.225, 0.03]], 0.018); f.grep2 = bue([[0, -0.08, 0.34], [0, -0.15, 0.335], [0, -0.2, 0.345], [0, -0.215, 0.36]], 0.017); f.boyle = bue([[0, -0.085, 0.16], [0, -0.13, 0.15], [0, -0.15, 0.11], [0, -0.135, 0.07]], 0.006); f.pute = drei([[0.02, -0.3], [0.06, -0.29], [0.064, -0.2], [0.06, -0.11], [0.02, -0.1]], 20).scale(1, 0.55, 1).translate(0, -0.075, 0);
  f.rem = bue([[0.03, -0.085, -0.4], [0.05, -0.16, -0.2], [0.05, -0.2, 0.05], [0.03, -0.085, 0.4]], 0.007);
  { const p = [], q = [], ix = []; for (const s of [-1, 1]) for (const r of [0, 1]) for (let n = 0; n < 7 - r; n++) { const o = p.length / 3; for (let i = 0; i <= 8; i++) for (const y of [-1, 1]) { p.push(i / 8, y, 0); q.push(n / 6, s, r); } for (let i = 0; i < 8; i++) { const a = o + i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } const g = (f.vinge = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); }
  // Due: smal kropp, vifte til hale og to vinger i ledd. aV er hvor langt ut på vingen punktet er.
  { const p = [], v = [], T = (...P) => P.forEach(([x, y, z, k = 0]) => { p.push(x, y, z); v.push(k); }), N = [0, 0.02, 0.4], B = [0, 0, -0.26], R = [0.07, 0.03, 0.08], L = [-0.07, 0.03, 0.08], O = [0, 0.09, 0.1], M = [0, -0.06, 0.05]; T(N, R, O); T(N, O, L); T(N, M, R); T(N, L, M); T(B, O, R); T(B, L, O); T(B, R, M); T(B, M, L); T(B, [-0.12, 0.01, -0.52], [0, 0.02, -0.56]); T(B, [0, 0.02, -0.56], [0.12, 0.01, -0.52]);
    for (const s of [-1, 1]) { const S = [[s * 0.04, 0.05, 0.2, 0], [s * 0.36, 0.05, 0.27, 0.45], [s * 0.86, 0.05, 0.02, 1]], E = [[s * 0.04, 0.05, -0.14, 0], [s * 0.4, 0.05, -0.12, 0.5], [s * 0.72, 0.05, -0.1, 0.84]]; for (let i = 0; i < 2; i++) { T(S[i], S[i + 1], E[i]); T(E[i], S[i + 1], E[i + 1]); } } const g = (f.due = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 1)); }
}
const klar = () => { if (!mat) { lagMat(); lagFormer(); } };

// ---------- Selve bazookaen ----------
// Munningen peker langs +z, og midten av røret ligger i null. Brukes i hendene, på ryggen og i filmscenene.
export function lagBazooka() {
  klar(); const g = new THREE.Group(), f = former, m = mat, legg = (geo, ma, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, ma); o.position.set(x, y, z); o.castShadow = !ma.transparent && !ma.isMeshBasicMaterial; g.add(o); return o; };
  legg(f.ror, m.porselen); for (const k of ['trakt', 'bak', 'grep', 'grep2', 'boyle']) legg(f[k], m.gull); legg(f.hvitring, m.hvit); legg(f.pute, m.hvit); for (const z of [-0.27, 0, 0.27]) legg(f.band, m.gull, 0, 0, z); legg(f.kors, m.gull, 0, 0.165, 0.46); legg(f.skive, m.kjerne, 0, 0, 0.6); legg(f.bakskive, m.lys, 0, 0, -0.622);
  const N = 12, P = new THREE.InstancedMesh(f.perle, m.hvit, N * 3), M = new THREE.Matrix4(); [0.432, -0.436, 0.135].forEach((z, k) => { for (let i = 0; i < N; i++) { const a = (i / N) * TAU, r = k < 2 ? 0.104 : 0.086; P.setMatrixAt(k * N + i, M.makeTranslation(Math.cos(a) * r, Math.sin(a) * r, z)); } }); g.add(P);
  const v = legg(f.vinge, m.vinge.clone()); v.material.uniforms = { uT: U.time, uU: { value: 0 } }; v.frustumCulled = false; v.renderOrder = 9;
  const h = new THREE.Group(); h.position.z = 0.735; const tr = new THREE.Mesh(f.glorie, m.lys), sk = new THREE.Mesh(f.flate, m.ring); sk.scale.setScalar(0.387); sk.renderOrder = 9; h.add(tr, sk); g.add(h);
  const s = legg(f.flate, m.skinn.clone(), 0, 0, 0.62); s.material.uniforms = { uK: { value: 0.8 }, uS: { value: 0.5 } }; s.renderOrder = 9; s.frustumCulled = false;
  const s2 = legg(f.flate, m.skinn.clone(), 0, 0, 0); s2.material.uniforms = { uK: { value: 0.3 }, uS: { value: 1 } }; s2.renderOrder = 8; s2.frustumCulled = false; g.userData.mirror = true; let stov = 0;
  // apen: vingene ut (0–1). styrke: hvor mye det skinner.
  g.liv = (dt, apen = 0, styrke = 1) => {
    v.material.uniforms.uU.value = apen; h.rotation.z = G.t * 0.35; h.position.z = 0.735 + Math.sin(G.t * 1.3) * 0.012; const p = 1 + Math.sin(G.t * 1.1) * 0.06; s.material.uniforms.uK.value = (0.45 + apen * 0.5) * styrke * p; s2.material.uniforms.uK.value = (0.16 + apen * 0.12) * styrke * p;
    stov -= dt; if (dt && stov < 0) { stov = quality().lv ? 0.09 : 0.24; const q = V.set(rand(-0.18, 0.18), rand(-0.1, 0.24), rand(-0.6, 0.8)).applyMatrix4(g.matrixWorld); puff(q.x, q.y, q.z, { color: pick([0xffd98a, 0xfff3d0]), vy: 0.12, spread: 0.12, life: rand(1.2, 2.2), size: 0.022, size1: 0.006, glow: 2.2 }); }
  };
  return g;
}
// ---------- Amen-kanonen, før den blir hellig ----------
// En støpt kirkekanon i bronse: orgelpiper på ryggen, stokk i eik, og «AMEN» i emalje på hver side.
let kanon = null;
function skilt(W, H, tegn) { const c = document.createElement('canvas'); c.width = W; c.height = H; tegn(c.getContext('2d'), W, H); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function lagAmenkanon() {
  klar(); if (!kanon) {
    const std = (o) => fx(new THREE.MeshStandardMaterial({ envMapIntensity: 1.35, ...o }), { rim: 1 }), drei = (P, n = 40) => new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), n).rotateX(Math.PI / 2);
    const plate = skilt(512, 128, (g, W, H) => { g.fillStyle = '#7a1f1f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#f0c860'; g.lineWidth = 8; g.strokeRect(9, 9, W - 18, H - 18); g.fillStyle = '#f7e6b0'; g.font = '700 92px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A M E N', W / 2, H / 2 + 5); });
    const tre = skilt(256, 64, (g, W, H) => { g.fillStyle = '#6d4322'; g.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { g.strokeStyle = i % 3 ? 'rgba(40,20,8,.28)' : 'rgba(190,130,70,.22)'; g.lineWidth = 0.6 + (i % 4) * 0.5; const y = (i * 37) % H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 4, W * 0.7, y - 5, W, y + 1); g.stroke(); } });
    kanon = {
      bronse: std({ color: 0xb9813a, metalness: 1, roughness: 0.34 }), messing: std({ color: 0xf0bf5a, metalness: 1, roughness: 0.18 }), tinn: std({ color: 0xdfe3e6, metalness: 1, roughness: 0.24 }), eik: std({ map: tre, metalness: 0, roughness: 0.55 }), mork: std({ color: 0x120d08, metalness: 0.2, roughness: 0.9 }), laer: std({ color: 0x4a2414, metalness: 0, roughness: 0.7 }), skilt: std({ map: plate, metalness: 0.1, roughness: 0.25 }),
      lop: drei([[0, -0.6], [0.03, -0.595], [0.036, -0.575], [0.022, -0.555], [0.03, -0.54], [0.085, -0.52], [0.112, -0.48], [0.118, -0.42], [0.112, -0.2], [0.104, 0.1], [0.094, 0.4], [0.092, 0.5], [0.1, 0.56], [0.124, 0.62], [0.146, 0.665], [0.15, 0.685], [0.142, 0.7], [0.118, 0.695], [0.098, 0.64], [0.086, 0.5]], 44),
      ring: drei([[0.1, -0.02], [0.126, -0.017], [0.131, 0], [0.126, 0.017], [0.1, 0.02]]), hull: new THREE.CircleGeometry(0.092, 28), stokk: new RoundStokk(), pipe: (l) => drei([[0, -l / 2], [0.008, -l / 2], [0.017, -l / 2 + 0.035], [0.017, l / 2], [0.014, l / 2], [0.014, l / 2 - 0.03]], 18), kloss: new THREE.BoxGeometry(0.024, 0.006, 0.02), plate: new THREE.CylinderGeometry(0.1165, 0.1165, 0.34, 20, 1, true, -0.42, 0.84).rotateZ(Math.PI / 2),
    };
    kanon.piper = [0.62, 0.5, 0.38].map(kanon.pipe);
  }
  const k = kanon, g = new THREE.Group(), legg = (geo, ma, x = 0, y = 0, z = 0, sk) => { const o = new THREE.Mesh(geo, ma); o.position.set(x, y, z); if (sk) o.scale.setScalar(sk); o.castShadow = !ma.transparent; g.add(o); return o; };
  legg(k.lop, k.bronse); for (const [z, q] of [[-0.47, 0.92], [-0.3, 0.94], [0.14, 0.86], [0.5, 0.76]]) legg(k.ring, k.messing, 0, 0, z, q); legg(k.hull, k.mork, 0, 0, 0.52); legg(k.stokk, k.eik, 0, -0.095, 0.02); legg(former.grep, k.laer); legg(former.grep2, k.laer); legg(former.boyle, k.messing);
  // Orgelpipene ligger trappet: den lengste i midten
  [[0, 0.139, 0], [-0.037, 0.126, 1], [0.037, 0.126, 1], [-0.07, 0.106, 2], [0.07, 0.106, 2]].forEach(([x, y, n]) => { const L = [0.62, 0.5, 0.38][n]; legg(k.piper[n], k.tinn, x, y, -0.28 + L / 2); const m = legg(k.kloss, k.mork, x * 1.12, y + 0.0165, -0.28 + 0.075); m.rotation.z = -x * 6; });
  for (const z of [-0.14, 0.05]) { const o = legg(k.ring, k.messing, 0, 0.028, z, 1); o.scale.set(1.06, 1.1, 0.7); }
  for (const s of [-1, 1]) { const o = legg(k.plate, k.skilt, 0, 0, 0.3); o.geometry = s > 0 ? k.plateH || (k.plateH = vend(k.plate, 1)) : k.plateV || (k.plateV = vend(k.plate, -1)); }
  { const o = legg(former.kors, k.messing, 0, 0.115, 0.54, 0.8); o.castShadow = true; }
  const s = legg(former.flate, mat.skinn.clone(), 0, 0, 0.66); s.material.uniforms = { uK: { value: 0 }, uS: { value: 0.34 } }; s.renderOrder = 9; s.frustumCulled = false; const h = legg(former.skive, mat.kjerne.clone(), 0, 0, 0.56); h.scale.setScalar(0.86); g.userData.mirror = true;
  g.liv = (dt, apen = 0) => { s.material.uniforms.uK.value = apen * (0.75 + Math.sin(G.t * 5) * 0.08); h.visible = apen > 0.05; };
  return g;
}
// Skiltet er en bit av et rør. Her legges det på venstre eller høyre side, med teksten rett vei.
function vend(geo, s) { const a = 0.1165, W = 0.3, H = 0.42, n = 10, P = [], U1 = [], I = [], N = []; for (let i = 0; i <= n; i++) { const t = ((i / n) * 2 - 1) * H, x = s * Math.cos(t) * a, y = Math.sin(t) * a; for (const e of [0, 1]) { P.push(x, y, (e - 0.5) * W); N.push(s * Math.cos(t), Math.sin(t), 0); U1.push(s > 0 ? 1 - e : e, i / n); } } for (let i = 0; i < n; i++) { const o = i * 2; s > 0 ? I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) : I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U1, 2)); g.setIndex(I); void geo; return g; }
function RoundStokk() { const s = new THREE.Shape(); s.moveTo(-0.42, 0.02); s.quadraticCurveTo(-0.44, -0.05, -0.36, -0.055); s.lineTo(-0.05, -0.03); s.lineTo(0.3, -0.022); s.quadraticCurveTo(0.42, -0.02, 0.42, 0.02); s.lineTo(-0.42, 0.02); return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, steps: 1 }).translate(0, 0, -0.035).rotateY(-Math.PI / 2); }
// Ordet «AMEN» i gyllent lys: selve skuddet, og det som stiger opp der det treffer
let ordTex = null; const ord = [];
const lagOrd = () => { ordTex ||= skilt(1024, 320, (g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 220px Georgia, serif'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(150,80,0,.75)'; g.strokeText('AMEN', W / 2, H / 2 + 10); g.shadowColor = '#ffb030'; g.shadowBlur = 40; g.fillStyle = '#ffd98a'; for (let i = 0; i < 2; i++) g.fillText('AMEN', W / 2, H / 2 + 10); g.shadowBlur = 0; g.fillStyle = '#fffbe8'; g.fillText('AMEN', W / 2, H / 2 + 10); }); const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: ordTex, transparent: true, depthWrite: false, color: new THREE.Color(1.5, 1.4, 1.2) })); o.renderOrder = 10; o.visible = false; G.scene.add(o); const q = { o, t: 9, brukt: false }; ord.push(q); return q; };
export function amenOrd(s, dt) { // i lufta
  klar(); const q = ord.find((k) => k.skudd === s) || ord.find((k) => !k.skudd && k.t > 2.6) || lagOrd(); q.skudd = s; q.brukt = true; q.o.visible = true; q.o.material.opacity = 1; q.o.position.set(s.x, s.y, s.z); q.o.scale.set(1.9, 0.6, 1);
  const n = quality().lv ? 3 : 1; for (let i = 0; i < n; i++) puff(s.x - s.vx * dt * (i / n), s.y - s.vy * dt * (i / n), s.z - s.vz * dt * (i / n), { color: i % 2 ? 0xfff2cf : 0xffc45a, spread: 0.8, life: rand(0.5, 0.9), size: 0.2, size1: 0.02, glow: 1.9 });
}
export function amenTreff(x, y, z) {
  const lett = !quality().lv; (treff.find((t) => t.ledig) || (treff.length < 3 ? lagTreff() : treff.reduce((a, b) => (a.t() > b.t() ? a : b)))).start(x, y, z, false, 0.62); const q = ord.find((k) => !k.skudd && k.t > 2.6) || lagOrd(); q.t = 0; q.fra = [x, y, z];
  for (let i = 0; i < (lett ? 24 : 70); i++) { const a = rand(0, TAU), v = rand(3, 13); puff(x, y + 0.6, z, { color: pick([0xffe3a0, 0xffffff, 0xffc04a]), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(1, 9), g: 5, spread: 0.8, life: rand(0.9, 1.7), size: rand(0.08, 0.2), size1: 0.02, glow: 2 }); }
}
function stegOrd(dt) {
  for (const q of ord) { if (q.skudd) { if (!q.brukt) { q.skudd = null; q.o.visible = false; } q.brukt = false; continue; } if (q.t > 2.6) { q.o.visible = false; continue; } q.t += dt; const u = q.t / 2.6, e = 1 - (1 - Math.min(1, q.t / 0.45)) ** 3, m = 1.2 + e * 5.4 + u * 0.8; q.o.visible = true; q.o.position.set(q.fra[0], q.fra[1] + 1.4 + e * 2.2 + u * 1.6, q.fra[2]); q.o.scale.set(m, m * 0.3125, 1); q.o.material.opacity = 1 - smooth((u - 0.55) / 0.45); }
}
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
const rett = (h, r, y, f, out) => out.set(-Math.cos(h) * r + Math.sin(h) * f, y, Math.sin(h) * r + Math.cos(h) * f); // høyre, opp og fram for en som ser i retning h
// Plassen på skulderen eller på ryggen. k: 0 er ryggen, 1 er skulderen.
export function festBazooka(g, p, k) {
  const h = p.h, s = p.look.size || 1, sv = Math.hypot(p.vx || 0, p.vz || 0) > 0.5 ? Math.sin(p.phase * 2) * 0.012 : 0; rett(h, 0.215, 1.44 * s + sv, 0.1, V); E.set(p.aimPitch || 0, h, 0); Q.setFromEuler(E); rett(h, 0.02, 1.13 * s + sv, -0.215, X);
  rett(h, 0.56, 0.8, -0.06, Z).normalize(); rett(h, 0, 0, -1, Y).addScaledVector(Z, -Y.dot(Z)).normalize(); const R = rett(h, 1, 0, 0, new THREE.Vector3()).crossVectors(Y, Z); M1.makeBasis(R, Y, Z); Q2.setFromRotationMatrix(M1); // på ryggen: munningen opp over høyre skulder, korset ut
  const e = smooth(k); V.lerpVectors(X, V, e); V.y += Math.sin(e * Math.PI) * 0.16; g.position.set(p.x + V.x, (p.ys ?? p.y) + V.y, p.z + V.z); g.quaternion.slerpQuaternions(Q2, Q, e); g.scale.setScalar(0.88); g.updateMatrixWorld();
}

// ---------- Hvert bilde ----------
let baz = null, bazer = {}, loft = 0, ving = 0, holdt = null; const kuler = [], treff = [];
export function oppdaterHellig(dt) {
  const p = G.player, H = hellig(), on = !G.cut && G.mode !== 'title' && p && !p.car && !p.hidden && G.weapon === 3 && p.state !== 'fall' && p.pose !== 'sit'; if (holdt && (!on || holdt !== p)) { holdt.grip = null; holdt = null; }
  if (on) { const n = H ? 'h' : 'a'; if (!bazer[n]) G.scene.add((bazer[n] = H ? lagBazooka() : lagAmenkanon())); if (baz && baz !== bazer[n]) baz.visible = false; baz = bazer[n]; } if (baz) baz.visible = !!on; if (!on) loft = ving = 0;
  else {
    const sikt = p.aim > 0 || G.cool > 0.25; loft = clamp(loft + (sikt ? dt * 5.5 : -dt * 2.4), 0, 1); ving = damp(ving, sikt ? 1 : 0, sikt ? 6 : 3, dt); festBazooka(baz, p, loft); baz.liv(dt, ving);
    if (loft > 0.55) { const a = (s, x, y, z) => { V.set(x, y, z).applyMatrix4(baz.matrixWorld); return { s, x: V.x, y: V.y, z: V.z, k: smooth((loft - 0.55) / 0.45) }; }; p.grip = [a(-1, 0, -0.17, 0.04), a(1, 0, -0.17, 0.34)]; holdt = p; } else if (holdt) { p.grip = null; holdt = null; }
  }
  for (const k of kuler) k.visible = k.brukt; for (const k of kuler) k.brukt = false; for (const t of treff) t.steg(dt); stegOrd(dt);
}

// ---------- Skuddet ----------
export function lysKule(s, dt) {
  klar(); let k = kuler.find((q) => q.skudd === s) || kuler.find((q) => !q.brukt && !q.visible);
  if (!k) { k = new THREE.Group(); const c = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), mat.kjerne), a = new THREE.Mesh(former.flate, mat.skinn.clone()), h = new THREE.Mesh(former.flate, mat.ring), t = new THREE.Mesh(former.glorie, mat.lys); a.material.uniforms = { uK: { value: 1.7 }, uS: { value: 1.25 } }; a.frustumCulled = false; a.renderOrder = h.renderOrder = 9; h.scale.setScalar(0.72); t.scale.setScalar(1.86); k.ringer = [h, t]; k.add(c, a, h, t); k.userData.mirror = true; G.scene.add(k); kuler.push(k); }
  k.skudd = s; k.brukt = k.visible = true; k.position.set(s.x, s.y, s.z); k.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz); for (const r of k.ringer) r.rotation.z += dt * 1.4; k.updateMatrixWorld();
  const n = quality().lv ? 3 : 1; for (let i = 0; i < n; i++) puff(s.x - s.vx * dt * (i / n), s.y - s.vy * dt * (i / n), s.z - s.vz * dt * (i / n), { color: i % 2 ? 0xfff2cf : 0xffd27a, spread: 0.7, vy: 0.25, life: rand(0.7, 1.3), size: 0.24, size1: 0.02, glow: 1.9 });
}
const DUEFARGE = [0xff8fc4, 0xffd27a, 0x8fe6da, 0xc6b2ff];
function lagTreff() {
  klar(); const g = new THREE.Group(), ringM = new THREE.ShaderMaterial({ ...ADD, uniforms: { uR: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color() }, uT: U.time }, vertexShader: 'varying vec2 vQ; void main(){ vQ=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vQ; uniform float uR,uK,uT; uniform vec3 uC; ${RING} void main(){ float d=length(vQ), a=atan(vQ.y,vQ.x); float s=ring(d,uR,.016)*1.5+ring(d,uR*.93,.055)*.5+ring(d,uR*.62,.01)*.6+exp(-d*d*9.)*.55; s+=(.5+.5*cos(a*16.+uT*.2))*smoothstep(uR,uR*.35,d)*smoothstep(.02,.2,d)*.16; gl_FragColor=vec4(uC*s*uK*smoothstep(1.,.93,d),1.); }` });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ringM), stM = new THREE.ShaderMaterial({ ...ADD, uniforms: { uK: { value: 0 }, uH: { value: 0 }, uT: U.time, uC: { value: new THREE.Color() } }, vertexShader: 'attribute float aS; varying vec2 vQ; varying float vS; void main(){ vQ=uv; vS=aS; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vQ; varying float vS; uniform float uK,uH,uT; uniform vec3 uC; void main(){ float x=abs(vQ.x*2.-1.); float s=exp(-x*x*7.)*(1.-smoothstep(0.,uH,vQ.y))*smoothstep(0.,.03,vQ.y+.02); gl_FragColor=vec4(uC*s*uK*(.5+.5*vS),1.); }' });
  // Strålene: høye, smale flak i ring som heller litt utover, og én søyle i midten
  const p = [], uv = [], a = [], ix = [], flak = (x, z, vx, vz, w, h, ut, s) => { const o = p.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { p.push(x + vx * u * w * (1 + v * 0.8) + x * ut * v, v * h, z + vz * u * w * (1 + v * 0.8) + z * ut * v); uv.push((u + 1) / 2, v); a.push(s); } ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
  for (let i = 0; i < 4; i++) flak(0, 0, Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4), 1.3, 26, 0, 1); for (let i = 0; i < 14; i++) { const t = (i / 14) * TAU, r = 2.2 + (i % 3) * 1.1; flak(Math.cos(t) * r, Math.sin(t) * r, -Math.sin(t), Math.cos(t), 0.5, 11 + (i % 4) * 3, 0.9, 0.35 + (i % 3) * 0.3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setAttribute('aS', new THREE.Float32BufferAttribute(a, 1)); sg.setIndex(ix); const str = new THREE.Mesh(sg, stM); str.frustumCulled = ring.frustumCulled = false; ring.renderOrder = str.renderOrder = 9;
  const N = 9, duM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: U.time, uK: { value: 0 } }, vertexShader: 'attribute float aV; varying float vL; uniform float uT; void main(){ float f=float(gl_InstanceID)*1.7; float s=sin(uT*(9.+mod(f,2.))+f); vec3 q=position; q.y+=aV*s*.42-aV*aV*.1; q.x*=1.-aV*abs(s)*.16; vL=.78+.22*q.y/.4+aV*.12; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q,1.); }', fragmentShader: 'varying float vL; uniform float uK; void main(){ gl_FragColor=vec4(vec3(1.25,1.16,.98)*vL,uK); }' }), duer = new THREE.InstancedMesh(former.due, duM, N); duer.frustumCulled = false; duer.renderOrder = 9;
  g.add(ring, str, duer); g.visible = false; g.userData.mirror = true; G.scene.add(g); let t = 9, D = [], stor = 1;
  const A = { get ledig() { return t > 4.5; }, t: () => t, start(x, y, z, kind, sk = 1) { t = 0; stor = sk; str.scale.setScalar(sk); g.position.set(x, y + 0.12, z); g.visible = true; ringM.uniforms.uC.value.set(kind ? 0xff9ccd : 0xffcf7a); stM.uniforms.uC.value.set(kind ? 0xffd0ec : 0xffdc9a); const n = (duer.count = sk < 1 ? 0 : quality().lv ? N : 5); D = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + rand(-0.3, 0.3), r: rand(1, 2), v: rand(2.6, 4.4), h: rand(3.2, 5.6), s: rand(1.15, 1.6), w: pick([-1, 1]) * rand(0.25, 0.5) })); },
    steg(dt) {
      if (!g.visible) return; t += dt; if (t > 4.5) { g.visible = false; return; } const u = 1 - Math.pow(1 - clamp(t / 1.7, 0, 1), 3), ut = 1 - smooth((t - 0.9) / 1.6); ring.scale.setScalar(26 * stor); ringM.uniforms.uR.value = 0.04 + u * 0.86; ringM.uniforms.uK.value = smooth(t / 0.18) * ut; stM.uniforms.uH.value = 0.05 + smooth(t / 0.7); stM.uniforms.uK.value = smooth(t / 0.3) * (1 - smooth((t - 1.2) / 2)) * 0.62; duM.uniforms.uK.value = smooth(t / 0.5) * (1 - smooth((t - 3) / 1.5)); str.rotation.y = t * 0.07;
      D.forEach((d, i) => { const a = d.a + d.w * t, r = d.r + d.v * t, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.8 + d.h * t - 0.15 * t * t; M2.makeRotationFromEuler(E.set(-0.5, Math.atan2(Math.cos(a), Math.sin(a)) - d.w * 0.9, d.w * 0.6)); M2.scale(X.setScalar(d.s)); M2.setPosition(x, y, z); duer.setMatrixAt(i, M2); }); duer.instanceMatrix.needsUpdate = true;
    } };
  treff.push(A); return A;
}
export const RADIUS = 22; // den gamle nådde 14 meter
export function lysTreff(x, y, z) {
  const K = false, lett = !quality().lv; sfx('amen', { x, z }); G.flash = { x, z, t: 0.7 }; (treff.find((t) => t.ledig) || (treff.length < 3 ? lagTreff() : treff.reduce((a, b) => (a.t() > b.t() ? a : b)))).start(x, y, z, K);
  for (let i = 0; i < (lett ? 26 : 80); i++) { const a = rand(0, TAU), s = rand(2, 11); puff(x + Math.cos(a) * 0.6, y + rand(0.4, 1.8), z + Math.sin(a) * 0.6, { color: pick(K ? DUEFARGE : [0xffe3a0, 0xffffff, 0xffcf7a]), vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rand(1.5, 7), g: 1.6, spread: 0.6, life: rand(1.6, 2.9), size: rand(0.1, 0.24), size1: 0.02, glow: K ? 1.2 : 1.9 }); }
  for (const c of G.cars) { const d = Math.hypot(c.x - x, c.z - z); if (d < 16) { G.onHitCar?.(c, 45); if (c.driver !== 'mammon' && c.hp < 100) { c.hp = 100; c.told = false; } } } // oppdragene teller treffet, men ingen bil tar skade
  for (const q of [...G.people]) if (q.kind !== 'duo' && !q.car && !q.hidden && Math.hypot(q.x - x, q.z - z) < RADIUS) bless(q);
}
// En liten kule av varmt lys: den som viser vei i «Lyset over fjorden», og den som løfter bazookaen.
export function lagGlo(r = 0) {
  klar(); const g = new THREE.Group(), lag = (s, k) => { const m = new THREE.Mesh(former.flate, mat.skinn.clone()); m.material.uniforms = { uK: { value: k }, uS: { value: s } }; m.frustumCulled = false; m.renderOrder = 9; g.add(m); return m.material.uniforms.uK; }, a = lag(0.75, 0), b = lag(2.6, 0); let c = null, h = null;
  if (r) { c = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat.kjerne); h = new THREE.Mesh(former.flate, mat.ring); h.scale.setScalar(0.62); h.renderOrder = 9; h.onBeforeRender = (q, w, cam) => h.quaternion.copy(cam.quaternion); g.add(c, h); }
  g.userData.mirror = true; g.styrke = (k) => { a.value = k * 1.5; b.value = k * 0.27; c?.scale.setScalar(Math.max(0.001, Math.min(1, k))); if (h) h.scale.setScalar(0.62 * Math.max(0.001, Math.min(1, k))); }; return g;
}
