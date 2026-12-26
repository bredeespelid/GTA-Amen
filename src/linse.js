// Filmlinse til videoscenene: skarpt der det skal være skarpt, og myk uskarphet foran og bak, regnet ut som i et ekte objektiv.
// Passet tegner scenen selv når N8AO ikke er på, fordi det trenger dybden. Ellers låner det dybden derfra.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G } from './util.js';
import { quality } from './shade.js';

export class LinsePass extends Pass {
  constructor() {
    super(); this.enabled = false; this.ao = null; this.w = this.h = 4;
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { N: 28 }, uniforms: { t: { value: null }, dz: { value: null }, px: { value: new THREE.Vector2() }, foc: { value: 3 }, k: { value: 0 }, mx: { value: 20 }, nf: { value: new THREE.Vector2(0.15, 4000) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D t, dz; uniform vec2 px, nf; uniform float foc, k, mx;
        float av(vec2 u){ return nf.x*nf.y/(nf.y-texture2D(dz,u).r*(nf.y-nf.x)); } float slor(float d){ return min(k*abs(d-foc)/d,mx); }
        vec3 hent(vec2 u){ vec3 q=texture2D(t,u).rgb; return dot(q,vec3(1.))<600.?min(q,vec3(14.)):vec3(.3); } // ugyldige og ville verdier stoppes her
        void main(){ float d0=av(vUv), c0=slor(d0), rs=mx*mx/(2.*float(N)), r=sqrt(rs), w=1., a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832; vec3 c=hent(vUv);
          for(int i=0;i<N;i++){ a+=2.39996; vec2 u=vUv+vec2(cos(a),sin(a))*px*r; float d=av(u), s=slor(d); if(d>d0) s=min(s,c0*2.); vec3 q=hent(u); c+=mix(c/w,q,smoothstep(r-1.,r+1.,s+.5)); w+=1.; r+=rs/r; }
          gl_FragColor=vec4(c/w,1.); }` });
    this.q = new FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.w = w; this.h = h; this.rt?.setSize(w, h); }
  // Sløringen for et objektiv: c = F²·|d−f| / (N·f·d), målt i andel av en brikke på 24 mm.
  stillInn() {
    const L = G.cut?.lens; this.enabled = !!L && L.f > 0 && L.on > 0.01 && quality().lv > 0; if (!this.enabled) { if (this.rt && !G.cut) { this.rt.dispose(); this.rt = null; } return; }
    const F = 0.012 / Math.tan((G.camera.fov * Math.PI) / 360), u = this.mat.uniforms, N = quality().lv > 1 ? 52 : 26; u.foc.value = L.f; u.k.value = ((F * F) / (L.N * L.f * 0.024)) * this.h * L.on; u.mx.value = this.h * 0.026; u.px.value.set(1 / this.w, 1 / this.h); u.nf.value.set(G.camera.near, G.camera.far); if (this.mat.defines.N !== N) { this.mat.defines.N = N; this.mat.needsUpdate = true; }
  }
  render(r, write, read) {
    const u = this.mat.uniforms; if (this.ao?.enabled) { u.t.value = read.texture; u.dz.value = this.ao.beautyRenderTarget.depthTexture; }
    else { if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(this.w, this.h, THREE.UnsignedIntType); } r.setRenderTarget(this.rt); r.clear(); r.render(G.scene, G.camera); u.t.value = this.rt.texture; u.dz.value = this.rt.depthTexture; }
    r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r);
  }
}
