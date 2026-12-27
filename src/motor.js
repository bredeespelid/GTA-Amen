import { clamp } from './util.js';
import { KIND, REF, smell } from './motorlyd.js';
import { harTråd, smellBak } from './traad.js';
// Motorlyd: hver tenning er et eget smell i en kort sløyfe, med rytmen til den motoren bilen har.
// Sløyfa spilles raskere når turtallet stiger, og går så gjennom eksosanlegget (faste resonanser og metning).
const OF = { apostel: 'v8', noah: 'diesel', seraf: 'v10', valfart: 'rekke5', frelsevogn: 'bokser', bobla: 'bokser', pave: 'v8', buss: 'diesel', lam: 'v10', kalv: 'v12', verge: 'v6' };
const TOP = { 4: [0.26, 0.48, 0.74, 1.06], 5: [0.21, 0.37, 0.56, 0.78, 1.06], 6: [0.18, 0.31, 0.46, 0.63, 0.82, 1.06] };
const bufs = new Map();
function lagre(ctx, key, d) { const b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); bufs.set(key, b); return b; }
const loop = (ctx, id, hard) => bufs.get(id + hard) || lagre(ctx, id + hard, smell(ctx.sampleRate, id, hard));
// Alle motorlydene lages på forhånd i en egen tråd, så det ikke hakker når den første bilen kjører forbi.
export async function varmMotor(ctx) { if (harTråd()) for (const id in KIND) for (const hard of [1, 0]) { const d = await smellBak(ctx.sampleRate, id, hard); if (d && !bufs.has(id + hard)) lagre(ctx, id + hard, d); } }
const curve = new Float32Array(1025).map((_, i) => { const x = (i / 512 - 1) * 2.2; return Math.tanh(x + 0.12) - Math.tanh(0.12); });

export class Motor {
  constructor(ctx, dest, noise) {
    const out = ctx.createGain(); out.gain.value = 0.36; out.connect(dest); // nivået mot musikk og stemmer
    this.ctx = ctx; this.noise = noise; const G = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; }, F = (type, f, q = 0.7, gain = 0) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.gain.value = gain; return x; };
    this.hard = G(); this.soft = G(); this.drive = G(0.8); const sh = ctx.createWaveShaper(); sh.curve = curve; this.res = [F('peaking', 95, 1.6, 8), F('peaking', 160, 1.2, 5), F('peaking', 320, 1, 2), F('lowshelf', 130, 0.7, 6)]; this.lp = F('lowpass', 400, 0.5); this.lp2 = F('lowpass', 600, 0.5); this.hp = F('highpass', 30); this.out = G();
    this.hard.connect(this.drive); this.soft.connect(this.drive); [this.drive, sh, ...this.res, this.lp, this.lp2, this.hp, this.out, out].reduce((a, b) => (a.connect(b), b));
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true; src.start();
    const air = (f) => { const g = G(); src.connect(f).connect(g).connect(out); return { f, g }; };
    this.intake = air(F('bandpass', 500, 1.1)); this.road = air(F('lowpass', 260)); this.wind = air(F('bandpass', 900, 0.5)); this.jet = air(F('bandpass', 1500, 0.8)); this.roar = air(F('lowpass', 190, 2));
    this.subg = G(); this.sub = ctx.createOscillator(); this.sub.type = 'triangle'; this.sub.connect(this.subg).connect(out); this.sub.start(); // bunnen i lyden, følger veivakselen
    this.ev = [1, 2.01, 3.02].map((k, i) => { const o = ctx.createOscillator(), g = G(); o.type = i ? 'sine' : 'triangle'; o.connect(g).connect(out); o.start(); return { o, g, k }; });
    this.car = null; this.rpm = 0; this.gear = 0; this.cut = 0; this.lift = 0; this.t = 0; this.src = []; this.boom = out;
  }
  fit(c) { this.burble = this.lift = 0;
    this.car = c; this.K = c.T.ev ? null : KIND[OF[c.type] || 'rekke5']; this.gear = 0; this.rpm = this.K ? this.K.idle : 0; for (const s of this.src) s.stop(); this.src = []; if (!this.K) return;
    this.K.res.forEach((f, i) => (this.res[i].frequency.value = f)); for (const hard of [1, 0]) { const s = this.ctx.createBufferSource(); s.buffer = loop(this.ctx, OF[c.type] || 'rekke5', hard); s.loop = true; s.connect(hard ? this.hard : this.soft); s.start(0, Math.random() * 0.2); this.src.push(s); }
  }
  pop(v) { if (!(v > 0)) return; const { ctx } = this, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 170 + Math.random() * 230; f.Q.value = 0.9; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09); s.connect(f).connect(g).connect(this.boom); s.start(t, Math.random() * 0.8, 0.1); }
  // vol 0–1, pitch er doppler. Kalles hvert bilde.
  update(c, vol, pitch = 1) {
    const { ctx } = this, now = ctx.currentTime, dt = clamp(now - this.t, 0, 0.1), set = (p, v, k = 0.05) => p.setTargetAtTime(v, now, k); this.t = now;
    if (c && c.hp <= 0) vol = 0; if (c && c !== this.car) this.fit(c); if (!c) { vol = 0; c = this.car; if (!c) return; }
    const f = Math.abs(c.f || 0), top = c.T.vmax, nitro = c.nitro ? 1 : 0, thr = nitro || (c.f < -0.5 ? c.brk : c.thr) || 0;
    set(this.road.g.gain, vol * clamp(f / 45, 0, 1) * 0.22 * (c.grounded ? 1 : 0.1)); set(this.wind.g.gain, vol * clamp((f - 12) / 45, 0, 1) ** 1.5 * 0.06); set(this.wind.f.frequency, 260 + f * 6); set(this.jet.g.gain, vol * nitro * 0.16, nitro ? 0.04 : 0.12); set(this.jet.f.frequency, nitro ? 850 : 350, 0.5); set(this.roar.g.gain, vol * nitro * 0.8, 0.09);
    if (!this.K) { set(this.out.gain, 0); set(this.subg.gain, 0); set(this.intake.g.gain, 0); this.ev.forEach(({ o, g, k }, i) => { set(o.frequency, (48 + f * 5.5) * k * pitch); set(g.gain, vol * [0.16, 0.05, 0.012][i] * clamp(f / 6, 0, 1) * (0.45 + thr * 0.55 + nitro * 0.5)); }); return; }
    for (const e of this.ev) set(e.g.gain, 0);
    const K = this.K, tops = TOP[K.gears], span = K.red - K.idle * 0.6, at = (g) => K.idle * 0.6 + (f / (top * tops[g])) * span; this.cut -= dt;
    if (this.cut <= 0) { if (this.gear < K.gears - 1 && at(this.gear) > K.red * (0.52 + thr * 0.33)) { this.gear++; this.cut = 0.2; if (K.pop && thr) this.pop(vol * 0.3 * K.pop); } else if (this.gear > 0 && at(this.gear - 1) < K.red * (0.32 + thr * 0.26)) { this.gear--; this.cut = 0.14; } }
    const free = c.grounded ? 0 : 1, slip = K.idle + thr * (f < 6 ? K.red * 0.3 : 0), want = free && thr ? K.red * 0.96 : clamp(Math.max(at(this.gear), slip), K.idle, K.red * 1.04); this.rpm += (want - this.rpm) * (1 - Math.exp(-dt * (this.cut > 0 ? 16 : 9)));
    const r = this.rpm / K.red, load = this.cut > 0 ? thr * 0.25 : thr, wob = 1 + Math.sin(now * 7.3) * 0.006 * (1 - r) + Math.sin(now * 2.1) * 0.004;
    if (this.lift && !thr && r > 0.55 && K.pop) this.burble = 0.9; this.lift = thr; if (this.burble > 0 && !thr) { this.burble -= dt; if (Math.random() < dt * 13) this.pop(vol * 0.34 * K.pop * Math.random()); } else this.burble = 0;
    for (const s of this.src) set(s.playbackRate, (this.rpm / REF) * pitch * wob, 0.03);
    set(this.hard.gain, load * (0.75 + r * 0.45) + nitro * 0.3); set(this.soft.gain, 0.62 - load * 0.35); set(this.drive.gain, 0.65 + load * 0.75 + nitro * 0.4); set(this.lp.frequency, clamp((190 + r * 330 + load * (130 + r * 480)) * K.bright, 160, 1600), 0.09); set(this.lp2.frequency, clamp((320 + r * 600 + load * (250 + r * 700)) * K.bright, 300, 2600), 0.09); set(this.sub.frequency, (this.rpm / 60) * K.sub * pitch, 0.04); set(this.subg.gain, vol * (0.1 + load * 0.2 + nitro * 0.1), 0.07); set(this.out.gain, vol * (0.14 + r * 0.08 + load * 0.09));
    set(this.intake.g.gain, vol * load * r * 0.07); set(this.intake.f.frequency, 160 + r * 320);
  }
}
