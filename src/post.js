// Etterbehandling: fargesetting etter tid på døgnet, solstråler, og speilbildet som vått føre og fjorden bruker.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G, clamp, smooth } from './util.js';
import { U, quality } from './shade.js';
import { grade } from './gfx.js';
import { tileList } from './world.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Solstråler: ett lite pass (en firedel av bredden) som drar lyset nær sola utover. Bare høy og ultra, og bare når sola er i bildet.
export class GradePass extends Pass {
  constructor() {
    super(); this.rays = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.rayMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, sun: { value: new THREE.Vector2() }, asp: { value: 1 } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 sun; uniform float asp; void main(){ vec2 d=(sun-vUv)*.052, p=vUv+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5); vec3 a=vec3(0.); float w=1.; for(int i=0;i<18;i++){ vec3 c=min(texture2D(t,p).rgb,vec3(5.)); float l=dot(c,vec3(.3,.5,.2)), q=length((p-sun)*vec2(asp,1.)); a+=c*smoothstep(.75,1.7,l)*smoothstep(.85,.1,q)*w; w*=.93; p+=d; } gl_FragColor=vec4(a*.06,1.); }` });
    this.mat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, r: { value: this.rays.texture }, ray: { value: 0 }, ex: { value: 1 }, sat: { value: 1 }, lo: { value: grade.lo }, hi: { value: grade.hi }, tint: { value: new THREE.Vector4(0, 0, 0, 0) }, kino: { value: 0 }, tid: { value: 0 } }, defines: { LV: 1 }, vertexShader: VS, depthTest: false, depthWrite: false,
      // Myk filmkurve per kanal blandet med en som bevarer fargen, så hud og hvite vegger verken brenner ut eller blir grå.
      fragmentShader: `varying vec2 vUv; uniform sampler2D t, r; uniform float ray, ex, sat, kino, tid; uniform vec3 lo, hi; uniform vec4 tint;
        vec3 film(vec3 x){ return clamp(x*(2.35*x+.06)/(x*(2.2*x+.62)+.14),0.,1.); }
        void main(){ vec3 c=max(texture2D(t,vUv).rgb,0.);
          #if LV>0
            if(ray>0.) c+=texture2D(r,vUv).rgb*ray;
          #endif
          c*=ex; vec2 q=vUv-.5; c*=1.-dot(q,q)*.52;
          float m=max(c.r,max(c.g,c.b))+1e-4; vec3 a=film(c), b=c/m*film(vec3(m)); b=mix(b,vec3(1.),smoothstep(1.6,7.,m)*.55); c=mix(a,b,.42);
          float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,sat); c*=mix(lo/max(max(lo.r,lo.g),lo.b),hi/max(max(hi.r,hi.g),hi.b),smoothstep(0.,.55,l)*.6+.4*step(.0,l)); c=mix(c,tint.rgb,tint.a);
          if(kino>0.){ float g=dot(c,vec3(.25,.6,.15)); c=mix(c,c*c*(3.-2.*c)*1.06,.42*kino); c+=kino*mix(vec3(-.004,.002,.012),vec3(.016,.003,-.012),smoothstep(.04,.45,g)); c*=1.-kino*dot(q,q)*.55; c+=kino*(fract(sin(dot(gl_FragCoord.xy+tid,vec2(12.9898,78.233)))*43758.5453)-.5)*.009; c=max(c,0.); }
          c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }` });
    this.q = new FullScreenQuad(this.mat); this.rq = new FullScreenQuad(this.rayMat);
  }
  setSize(w, h) { this.rays.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2)); this.rayMat.uniforms.asp.value = w / h; }
  render(r, write, read) {
    const u = this.mat.uniforms, lv = quality().lv; if (this.mat.defines.LV !== lv) { this.mat.defines.LV = lv; this.mat.needsUpdate = true; }
    u.t.value = read.texture; u.ex.value = grade.exposure * r.toneMappingExposure; u.sat.value = grade.sat; u.kino.value = G.cut ? 1 : 0; u.tid.value = (G.t * 24) % 97 | 0; u.ray.value = 0;
    if (quality().rays && !G.inside) {
      const cam = G.camera; v.copy(U.sunDir.value).multiplyScalar(1000).add(cam.position).project(cam); cam.getWorldDirection(d); const facing = d.dot(U.sunDir.value), low = 1 - smooth((U.sunDir.value.y - 0.25) / 0.5), k = clamp((facing - 0.25) * 2.5, 0, 1) * (1 - U.cover.value * 0.7) * (0.3 + 0.7 * low) * (1 - U.night.value * 0.7);
      if (k > 0.02 && Math.abs(v.x) < 1.7 && Math.abs(v.y) < 1.7) { this.rayMat.uniforms.t.value = read.texture; this.rayMat.uniforms.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); r.setRenderTarget(this.rays); this.rq.render(r); u.ray.value = k * 0.95; }
    }
    r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r);
  }
  dispose() { this.rays.dispose(); this.mat.dispose(); this.rayMat.dispose(); this.q.dispose(); this.rq.dispose(); }
}
const v = new THREE.Vector3(), d = new THREE.Vector3();

// ---------- Speilbilde ----------
// Ett tegnepass fra et speilvendt kamera, i liten oppløsning. Det brukes av våt asfalt (plan y = 0,05) eller av fjorden (vannflata),
// aldri begge på en gang. Bare det som er merket userData.mirror tegnes: byen, bilene, folk, himmelen og lysene.
let rt = null, active = 0, skip = false; const cam = new THREE.PerspectiveCamera(), n = new THREE.Vector3(0, 1, 0), pw = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(), rot = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), qv = new THREE.Vector4(), hidden = [];
export const mirrorInfo = () => ({ on: active, w: rt ? rt.width : 0, h: rt ? rt.height : 0 });
export function freeMirror() { if (rt) { rt.dispose(); rt = null; } active = 0; U.mirrorOn.value = 0; U.mirror.value = blank; }
const blank = U.mirror.value;
export function renderMirror() {
  const q = quality(), c = G.camera, p = c.position; let mode = 0;
  if (q.mirror && !G.inside && !G.noMirror) {
    const shore = Math.max(Math.abs(p.x), Math.abs(p.z)) > 262 || p.y > 30 || U.level.value > 0.9, wet = U.wet.value > 0.08 || (q.lv > 1 && U.snow.value > 0.3 && p.y < 12);
    c.getWorldDirection(t); mode = shore ? 2 : wet ? 1 : 0;
    if (mode === 2 && p.y < 6 && U.level.value < 0.9) { const x = p.x + t.x * 90, z = p.z + t.z * 90; if (Math.max(Math.abs(x), Math.abs(z)) < 285 && wet) mode = 1; else if (Math.max(Math.abs(x), Math.abs(z)) < 285) mode = 0; } // ser inn mot byen
  }
  if (!mode) { if (active) { active = 0; U.mirrorOn.value = 0; } return; }
  const film = q.lv < 2 && !!G.cut, del = q.mirror * (film ? 0.72 : 1); // i videoscenene: hvert bilde, men mindre. Like mye arbeid, jevnt fordelt, så bildet ikke rykker
  if (q.lv < 2 && !film && active === mode && (skip = !skip)) return; // middels: annethvert bilde. Matrisen hører til bildet, så speilingen ligger likevel riktig
  const r = G.renderer, w = Math.max(8, Math.round(r.domElement.width * del)), h = Math.max(8, Math.round(r.domElement.height * del));
  if (!rt) rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
  const y0 = mode === 1 ? 0.05 : -0.9 + U.level.value; if (p.y < y0 + 0.05) { U.mirrorOn.value = active = 0; return; }
  cam.position.set(p.x, 2 * y0 - p.y, p.z); t.multiplyScalar(10).add(p); t.y = 2 * y0 - t.y; up.set(0, 1, 0).applyQuaternion(c.quaternion).reflect(n); cam.up.copy(up); cam.lookAt(t); cam.far = c.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(c.projectionMatrix);
  U.mirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  plane.setFromNormalAndCoplanarPoint(n, pw.set(0, y0 - 0.12, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const P = cam.projectionMatrix, e = P.elements; // skrått nærplan: ingenting under flata kommer med
  qv.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(qv)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; cam.projectionMatrixInverse.copy(P).invert();
  for (const o of G.scene.children) if (o.visible && !o.isLight && !o.userData.mirror) { o.visible = false; hidden.push(o); }
  const reach = mode === 1 ? 170 : 420; for (const o of tileList) if (o.visible) { const b = o.geometry.boundingSphere; if (Math.hypot(b.center.x - p.x, b.center.z - p.z) - b.radius > reach) { o.visible = false; hidden.push(o); } } // det som er langt unna, blir bare et par piksler
  const sh = r.shadowMap.autoUpdate, old = r.getRenderTarget(); r.shadowMap.autoUpdate = false; U.mirrorOn.value = 0; U.mirror.value = blank;
  r.setRenderTarget(rt); r.clear(); r.render(G.scene, cam); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; for (const o of hidden) o.visible = true; hidden.length = 0; active = mode; U.mirror.value = rt.texture; U.mirrorOn.value = mode;
}
