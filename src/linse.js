// Filmlinse til videoscenene: skarpt der det skal være skarpt, og myk uskarphet foran og bak, regnet ut som i et ekte objektiv.
// Passet tegner scenen selv når N8AO ikke er på, fordi det trenger dybden. Ellers låner det dybden derfra.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G } from './util.js';
import { quality } from './shade.js';

export class LinsePass extends Pass {
  constructor() {
    super(); this.enabled = false; this.ao = this.rt = this.mid = null; this.w = this.h = 4;
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { N: 28 }, uniforms: { t: { value: null }, dz: { value: null }, px: { value: new THREE.Vector2() }, foc: { value: 3 }, k: { value: 0 }, mx: { value: 20 }, nf: { value: new THREE.Vector2(0.15, 4000) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D t, dz; uniform vec2 px, nf; uniform float foc, k, mx;
        float av(vec2 u){ return nf.x*nf.y/(nf.y-texture2D(dz,u).r*(nf.y-nf.x)); } float slor(float d){ return min(k*abs(d-foc)/d,mx); }
        vec3 hent(vec2 u){ vec3 q=texture2D(t,u).rgb; return dot(q,vec3(1.))<600.?min(q,vec3(14.)):vec3(.3); } // ugyldige og ville verdier stoppes her
        float ign(vec2 q){ return fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715)))); }
        // Radien følger det som faktisk er uskarpt her: punktet selv, eller noe uskarpt som ligger foran. Det skarpe forblir helt urørt.
        void main(){ float d0=av(vUv), c0=slor(d0), R=c0; for(int i=0;i<8;i++){ float b=float(i)*.7854+.3; vec2 o=vec2(cos(b),sin(b))*px*mx; for(int j=1;j<3;j++){ float d=av(vUv+o*(float(j)*.45)), s=slor(d); if(d<d0) R=max(R,s); } }
          vec3 c=hent(vUv); if(R<.75){ gl_FragColor=vec4(c,0.); return; }
          float W=1./(1.+dot(c,vec3(.2))), a=ign(gl_FragCoord.xy)*6.2832; c*=W;
          for(int i=0;i<N;i++){ a+=2.39996; float r=R*sqrt((float(i)+.5)/float(N)); vec2 u=vUv+vec2(cos(a),sin(a))*px*r; float d=av(u), s=slor(d); if(d>d0) s=min(s,c0*2.); vec3 q=hent(u); float w=smoothstep(r-1.,r+1.,s+.5)/(1.+dot(q,vec3(.2))); c+=q*w; W+=w; }
          gl_FragColor=vec4(c/W,min(R/6.,1.)); }` });
    // Glatter ut kornene fra første runde, bare der bildet er uskarpt
    this.glatt = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: this.mat.uniforms.px }, vertexShader: this.mat.vertexShader,
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 m=texture2D(t,vUv); if(m.a<.02){ gl_FragColor=vec4(m.rgb,1.); return; } vec3 c=m.rgb; float W=1.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ if(x==0&&y==0) continue; vec4 q=texture2D(t,vUv+vec2(x,y)*px*(.6+m.a*.9)); float w=smoothstep(.0,.25,q.a)*m.a; c+=q.rgb*w; W+=w; } gl_FragColor=vec4(c/W,1.); }` });
    this.q = new FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.w = w; this.h = h; this.rt?.setSize(w, h); this.mid?.setSize(w, h); }
  // Sløringen for et objektiv: c = F²·|d−f| / (N·f·d), målt i andel av en brikke på 24 mm.
  stillInn() {
    const L = G.cut?.lens, N = quality().lv > 1 ? 52 : 26; if (this.mat.defines.N !== N) { this.mat.defines.N = N; this.mat.needsUpdate = true; } this.enabled = !!L && L.f > 0 && L.on > 0.01 && quality().lv > 0; if (!this.enabled) { if (!G.cut) { this.rt?.dispose(); this.mid?.dispose(); this.rt = this.mid = null; } else if (!this.rt && L && quality().lv > 0) this.lag(G.renderer); return; }
    const F = 0.012 / Math.tan((G.camera.fov * Math.PI) / 360), u = this.mat.uniforms; u.foc.value = L.f; u.k.value = ((F * F) / (L.N * L.f * 0.024)) * this.h * L.on; u.mx.value = this.h * 0.026; u.px.value.set(1 / this.w, 1 / this.h); u.nf.value.set(G.camera.near, G.camera.far);
  }
  // Bildene og shaderne lages i det første bildet av scenen, ikke midt i den
  lag(r) {
    const ny = []; if (!this.ao?.enabled && !this.rt) { this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(this.w, this.h, THREE.UnsignedIntType); ny.push(this.rt); }
    if (!this.mid) { this.mid = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, depthBuffer: false }); ny.push(this.mid); } if (!ny.length) return;
    const old = r.getRenderTarget(); for (const t of ny) r.initRenderTarget(t); r.setRenderTarget(this.mid); this.mat.uniforms.t.value = this.mat.uniforms.dz.value = this.glatt.uniforms.t.value = null; for (const m of [this.mat, this.glatt]) { this.q.material = m; this.q.render(r); } r.setRenderTarget(old);
  }
  render(r, write, read) {
    const u = this.mat.uniforms; this.lag(r); if (this.ao?.enabled) { u.t.value = read.texture; u.dz.value = this.ao.beautyRenderTarget.depthTexture; }
    else { r.setRenderTarget(this.rt); r.clear(); r.render(G.scene, G.camera); u.t.value = this.rt.texture; u.dz.value = this.rt.depthTexture; }
    r.setRenderTarget(this.mid); this.q.material = this.mat; this.q.render(r);
    this.glatt.uniforms.t.value = this.mid.texture; r.setRenderTarget(this.renderToScreen ? null : write); this.q.material = this.glatt; this.q.render(r);
  }
}
