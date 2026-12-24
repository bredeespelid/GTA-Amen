// Fjorden: bølger, dybdefarge, skum langs land, brygge og båter, og speiling av himmel og by.
//
// Kroker for mirakler (brukes av andre moduler):
//   water.level = 3            hever vannet 3 meter over vanlig vannstand (byen ligger på 0, vanlig vannstand er −0,9)
//   water.part({ x, z, dx, dz, width, length, height, open })   deler vannet i en korridor med vannvegger på hver side
//   water.part(null)           lukker den. open (0–1) kan endres hvert bilde for å animere.
//   water.height(x, z)         vannhøyden akkurat her og nå, med bølger og korridor
// Fysikken (dåp, svømming) leser fortsatt WATER i world.js, så den må den som lager miraklet ta stilling til selv.
import * as THREE from 'three';
import { G, clamp } from './util.js';
import { U, SKY_U, SKY_FN, FOG_FN, HASH, skyUniforms, quality, LM } from './shade.js';

const BASE = -0.9;
// Samme bølger på CPU og GPU, så båtene ligger riktig. retning x, z, bølgetall, høyde, fart
const W = [[0.8, 0.6, 0.17, 0.17, 0.9], [-0.35, 0.94, 0.29, 0.1, 1.25], [0.97, -0.24, 0.46, 0.06, 1.7], [-0.7, -0.71, 0.83, 0.028, 2.3]];
const f = (v) => v.toFixed(3), WAVES = `
  float waveH(vec2 p, float t){ return ${W.map(([x, z, k, a, s]) => `${f(a)}*sin(dot(p,vec2(${f(x * k)},${f(z * k)}))+t*${f(s)})`).join('+')}; }
  vec2 waveG(vec2 p, float t){ return ${W.map(([x, z, k, a, s]) => `vec2(${f(x * k * a)},${f(z * k * a)})*cos(dot(p,vec2(${f(x * k)},${f(z * k)}))+t*${f(s)})`).join('+')}; }`;
const PART = `uniform vec4 uPart, uPartW; uniform float uLevel, uWave;
  // x: avstand ut fra veggen (negativ inne i korridoren), y: langs korridoren
  vec2 corridor(vec2 p){ vec2 q=p-uPart.xy; float a=abs(q.x*uPart.w-q.y*uPart.z), l=dot(q,uPart.zw), e=max(-l,l-uPartW.y); return vec2(max(a-uPartW.x*uPartW.z,e),l); }`;
const uni = { ...skyUniforms, uLevel: U.level, uWave: U.wave, uPart: U.part, uPartW: U.partW };

// Havbunnen, samme formel som terrengH i world.js, og avstand til ting som står i vannet
const BED = `
  float bed(vec2 p){ vec2 q=p*p/90000.; q*=q; q*=q; float d=300.*pow(q.x+q.y,.125), h=d<318.?0.:-(d-318.)*.16; if(p.y<-285.&&p.y>-450.){ float a=abs(p.x); h=max(h,a<9.?0.:-(a-9.)*.45); }
    float r=length(p-vec2(0.,-505.)); if(r<110.){ float s=clamp((r-26.)/38.,0.,1.); h=max(h,r<64.?7.*(1.-s*s*(3.-2.*s)):-(r-64.)*.25); } return max(h,-8.); }
  float solidD(vec2 p){ vec2 q=abs(p-vec2(-136.,377.5))-vec2(21.,5.5); float d=length(max(q,0.))+min(max(q.x,q.y),0.); if(abs(p.x+144.)<9.&&p.y>290.&&p.y<396.){ vec2 l=vec2(abs(p.x+144.)-4.8,mod(p.y-294.+7.,14.)-7.); d=min(d,length(l)-.25); } return d; }`;

let mesh, walls;
export function makeWater() {
  // Rundt rutenett som følger kameraet: tett nær deg, grovt ute ved fjellene.
  const S = 72, R = 58, p = [], ix = []; for (let i = 0; i <= R; i++) { const r = i ? 1.2 * Math.pow(2100 / 1.2, (i - 1) / (R - 1)) : 0; for (let k = 0; k < S; k++) { const a = ((k + (i % 2) * 0.5) / S) * Math.PI * 2; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); } }
  for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + ((k + 1) % S), c = a + S, d = b + S; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uni, defines: { LV: 1 }, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; varying float vH; uniform float uT; ${WAVES} ${PART} void main(){ vec4 w=modelMatrix*vec4(position,1.); float D=distance(w.xz,cameraPosition.xz), k=uWave*(1.-smoothstep(120.,420.,D)); vH=waveH(w.xz,uT)*k; w.y=${f(BASE)}+uLevel+vH;
      if(uPartW.z>0.){ vec2 c=corridor(w.xz); w.y+=uPartW.w*.32*uPartW.z*exp(-max(c.x,0.)*.16)*(1.+.12*sin(c.y*.7+uT*2.)); }
      vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; varying float vH; uniform float uLamp, uWet, uMirrorOn, uSunI; uniform vec3 uAmb; uniform sampler2D uMirror, uLM; uniform mat4 uMirrorM; ${SKY_U} ${SKY_FN} ${FOG_FN} ${HASH} ${WAVES} ${PART} ${BED}
      void main(){ vec2 p=vW.xz; vec3 v=vW-cameraPosition; float D=length(v); v/=D; float t=uT, nearK=1./(1.+D*.012);
        vec2 cr=uPartW.z>0.?corridor(p):vec2(99.); if(cr.x<0.) discard;
        vec2 dn=texture2D(uNoise,p*.031+t*vec2(.006,.009)).rg+texture2D(uNoise,p*.083-t*vec2(.013,.007)).gr-1.;
        #if LV>0
          vec2 fine=texture2D(uNoise,p*.33+t*.03).rg+texture2D(uNoise,p*.41-t*.027).gr-1.;
        #else
          vec2 fine=vec2(0.);
        #endif
        vec2 g=waveG(p,t)*uWave*(1.-smoothstep(120.,420.,D))+dn*.2*uWave*(.35+.65*nearK)+fine*.16*nearK; vec3 n=normalize(vec3(-g.x,1.,-g.y));
        float h=bed(p), dep=vW.y-h; vec3 r=reflect(v,n); r.y=abs(r.y)+.004; float f=.03+.97*pow(1.-max(dot(-v,n),0.),4.6); f*=mix(1.,.72,smoothstep(300.,1500.,D));
        #if LV>0
          float cloudS=1.-.35*(1.-uNight)*smoothstep(.45,.62,texture2D(uNoise,p*.00085+t*vec2(.0011,.0007)).r);
        #else
          const float cloudS=1.;
        #endif
        vec3 L=uAmb+uSunCol*uSunI*.75*max(uSunDir.y,.12); vec3 deep=vec3(.010,.105,.150), mid=vec3(.03,.30,.33), sand=vec3(.62,.50,.33); if(max(abs(p.x),abs(p.y))<300.) sand=vec3(.1,.11,.13);
        vec3 body=mix(mid,deep,1.-exp(-dep*.33)); body=mix(sand,body,smoothstep(-.1,1.7,dep)); body+=vec3(.02,.14,.12)*clamp(vH*2.2+.1,0.,1.)*nearK*(1.-uNight*.8); body*=L*cloudS;
        vec3 sky=skyG(r); sky+=mix(vec3(.05,.55,.27),vec3(.3,.12,.5),smoothstep(.2,.7,r.y))*uNight*uNight*(1.-uCover)*.38*smoothstep(.45,.75,texture2D(uNoise,r.xz/(r.y+.3)*.08+t*.002).r);
        #if LV>0
          if(uMirrorOn>1.5){ vec4 m=uMirrorM*vec4(vW.x,${f(BASE)}+uLevel,vW.z,1.); vec2 u=m.xy/m.w+n.xz*vec2(.42,.62)*(.25+.75*nearK); vec3 c=texture2D(uMirror,u,1.2).rgb;
          #if LV>1
            c=c*.5+texture2D(uMirror,u+vec2(0.,.02),1.8).rgb*.3+texture2D(uMirror,u-vec2(0.,.02),1.8).rgb*.2;
          #endif
          sky=mix(c,sky,smoothstep(.0,.06,max(max(-u.x,u.x-1.),max(-u.y,u.y-1.)))); }
        #endif
        vec3 c=mix(body,sky,clamp(f+.05,0.,1.));
        // Solstripa: bred glans og små glimt som blinker
        float s=max(dot(r,uSunDir),0.); float gl=texture2D(uNoise,p*.9+t*.05).a; c+=uSunCol*uSunI*(pow(s,48.)*.55+pow(s,420.)*5.+pow(s,22.)*smoothstep(.985,1.,fract(gl+t*.6))*nearK*5.)*cloudS*(1.-uCover*.7);
        // Skum: striper som skyller inn mot land, og hvitt rundt alt som stikker opp
        
        #if LV>0
          float nf=texture2D(uNoise,p*.16+t*.012).r*.6+texture2D(uNoise,p*.55-t*.02).g*.4;
        #else
          float nf=dn.x*.5+.5;
        #endif
        float edge=smoothstep(1.5,.0,dep), wash=smoothstep(.55,1.,sin(dep*4.6+t*1.15+nf*5.)*.5+.5)*edge; float foam=max(smoothstep(.36,.05,dep+nf*.35-.1)*step(-.6,h),wash*smoothstep(.42,.62,nf+edge*.2)*.85);
        float sd=solidD(p); foam=max(foam,smoothstep(1.5,.1,sd+nf*1.6-.5)*.9); foam=max(foam,smoothstep(.62,.82,nf*.72+vH*.75)*.5*nearK*(uWave-.4)); if(cr.x<30.) foam=max(foam,smoothstep(2.6,.2,cr.x+nf*2.));
        if(uLevel>.9&&abs(p.x)<330.&&p.y<395.){ vec4 lm=texture2D(uLM,(p-vec2(${LM.x}.,${LM.z}.))/vec2(${LM.w}.,${LM.d}.)); foam=max(foam,smoothstep(.34,.62,lm.a+nf*.25)*.7); c+=body/max(dot(L,vec3(.33)),.02)*lm.rgb*lm.rgb*uLamp*exp(-max(vW.y-.4,0.)*.35)*1.6; }
        c=mix(c,(L*.95+.02)*vec3(.95,1.,1.02),clamp(foam,0.,.92)*.9*(1.-smoothstep(250.,700.,D)));
        #if LV>1
          if(uWet>.3&&D<40.){ vec2 q=p*1.1, k=floor(q); q=fract(q)-.5; float hh=h1(k), a=fract(t*.9+hh), rr=length(q); c+=smoothstep(.05,0.,abs(rr-a*.45))*(1.-a)*.12*uWet*(uAmb+.05); }
        #endif
        gl_FragColor=vec4(max(air(c,vec3(vW.x,max(vW.y,0.),vW.z)),0.),1.); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.water = true;
  // Vannveggene i korridoren: to flater med rennende vann og skum på toppen. De ligger klare, men er skjult.
  const wg = new THREE.PlaneGeometry(1, 1, 80, 14); wg.translate(0.5, 0.5, 0); walls = new THREE.InstancedMesh(wg, new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; varying vec2 vQ; varying vec3 vN; uniform float uT; ${WAVES} ${PART} void main(){ float s=instanceMatrix[0].x, l=position.x*uPartW.y, y=position.y, top=uPartW.w*uPartW.z; vec2 d=uPart.zw, n=vec2(d.y,-d.x)*s;
      float bulge=sin(y*3.1416)*.9+.35*sin(l*.35+uT*1.7+y*4.)+.2*sin(l*.9-uT*2.3), o=uPartW.x*uPartW.z-bulge*uPartW.z*(.3+.7*y)-y*y*y*1.3*uPartW.z; vec2 q=uPart.xy+d*l+n*o; float b=-8.5; vW=vec3(q.x,mix(b,${f(BASE)}+uLevel+top*.36+waveH(q,uT)*uWave,y),q.y); vQ=vec2(l,vW.y); vN=vec3(-n.x,.25,-n.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `varying vec3 vW; varying vec2 vQ; varying vec3 vN; uniform float uSunI; uniform vec3 uAmb; ${SKY_U} ${SKY_FN} ${FOG_FN}
      void main(){ vec3 v=normalize(vW-cameraPosition); vec2 q=vQ*vec2(.05,.035)+vec2(0.,uT*.05); float a=texture2D(uNoise,q).r, b=texture2D(uNoise,q*vec2(3.1,1.6)+vec2(.3,uT*.07)).g; vec3 n=normalize(vN+vec3(a-.5,0.,b-.5)*.9); if(dot(n,v)>0.) n=-n;
        vec3 L=uAmb+uSunCol*uSunI*.8; float dep=clamp((-vW.y)/8.,0.,1.); vec3 c=mix(vec3(.04,.42,.44),vec3(.01,.12,.19),dep*.8+.2*a)*L*(.75+.6*b); vec3 r=reflect(v,n); r.y=abs(r.y); float f=.06+.7*pow(1.-max(dot(-v,n),0.),3.); c=mix(c,skyG(r),f);
        float foam=smoothstep(.62,.8,b*.6+a*.4+.22*(1.-dep)); foam=max(foam,smoothstep(1.5,.1,-0.9+uLevel+uPartW.w*uPartW.z*.36-vW.y+(b-.5)*1.6)*.8); c=mix(c,L*vec3(.95,1.,1.),foam*.75); c+=uSunCol*uSunI*pow(max(dot(r,uSunDir),0.),60.); gl_FragColor=vec4(air(c,vW),1.); }` }), 2);
  const m = new THREE.Matrix4(); walls.setMatrixAt(0, m.makeScale(1, 1, 1)); walls.setMatrixAt(1, m.makeScale(-1, 1, 1)); walls.frustumCulled = false; walls.visible = false; mesh.add(walls); return mesh;
}
export function updateWater() {
  const c = G.camera.position; mesh.visible = !G.inside; mesh.position.set(Math.round(c.x / 2) * 2, 0, Math.round(c.z / 2) * 2); mesh.updateMatrixWorld(); walls.visible = U.partW.value.z > 0.001;
}
export const waterQuality = (q) => { if (mesh.material.defines.LV !== q.lv) { mesh.material.defines.LV = q.lv; mesh.material.needsUpdate = true; } };
export const water = {
  get level() { return U.level.value; }, set level(v) { U.level.value = v; },
  part(o) { if (!o) { U.partW.value.z = 0; return; } const l = Math.hypot(o.dx ?? 0, o.dz ?? 1) || 1, w = U.partW.value; if (o.x !== undefined) U.part.value.set(o.x, o.z, (o.dx ?? 0) / l, (o.dz ?? 1) / l); w.set(o.width !== undefined ? o.width / 2 : w.x, o.length ?? w.y, clamp(o.open ?? 1, 0, 1), o.height ?? w.w); },
  get open() { return U.partW.value.z; }, set open(v) { U.partW.value.z = clamp(v, 0, 1); },
  height(x, z) { const t = U.time.value; let h = 0; for (const [a, b, k, y, s] of W) h += y * Math.sin((x * a + z * b) * k + t * s); const p = U.part.value, w = U.partW.value; if (w.z > 0) { const u = x - p.x, v = z - p.y, l = u * p.z + v * p.w; if (Math.abs(u * p.w - v * p.z) < w.x * w.z && l > 0 && l < w.y) return -9; } return BASE + U.level.value + h * U.wave.value; },
};
