import { G, clamp } from './util.js';
import { Motor, varmMotor } from './motor.js';

// All lyd og musikk settes sammen her. Melodiene er falt i det fri. Koret er sunget inn på forhånd (musikk/kor-*.mp3).
let ctx, master, music, fx, noiseBuf, eng, reverb, kirkerom;
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
  music = ctx.createGain(); fx = ctx.createGain(); music.connect(master); fx.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); }
  reverb = ctx.createConvolver(); reverb.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.35; reverb.connect(rg).connect(master);
  // Orgelet står i et stort steinrom: lengre og mørkere etterklang enn resten
  const kr = ctx.createBuffer(2, ctx.sampleRate * 3.6, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = kr.getChannelData(c); let lp = 0; for (let i = 0; i < q.length; i++) { const k = i / q.length; lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.42 * k); q[i] = lp * Math.pow(1 - k, 2.6) * Math.min(1, i / 900); } }
  kirkerom = ctx.createConvolver(); kirkerom.buffer = kr; const kg = ctx.createGain(); kg.gain.value = 0.5; kirkerom.connect(kg).connect(master);
  const sk = ctx.createBufferSource(); sk.buffer = noiseBuf; sk.loop = true; const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 850; sf.Q.value = 3; const sg = ctx.createGain(); sg.gain.value = 0; sk.connect(sf).connect(sg).connect(fx); sk.start();
  const wa = ctx.createGain(); wa.gain.value = 0; const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 900; sk.connect(wf).connect(wa).connect(fx);
  const so = ctx.createOscillator(), si = ctx.createGain(); so.type = 'triangle'; si.gain.value = 0; so.connect(si).connect(fx); so.start();
  for (const g of ['orgel', 'stryk', 'piano']) need(g); eng = { own: new Motor(ctx, fx, noiseBuf), other: new Motor(ctx, fx, noiseBuf), sg, wa, so, si }; varmMotor(ctx);
}
export const bus = () => (ctx ? { ctx, out: master } : null);
// Innspilte instrumenter fra VSCO 2 (CC0). Et instrument hentes første gang det trengs, og til da spiller synthen.
let bank = null; const sets = {};
function need(g) {
  if (sets[g]) return sets[g]; const S = (sets[g] = { on: false, L: [] }); bank ||= fetch('musikk/index.json').then((r) => r.json());
  bank.then((j) => Promise.all(j[g].map(async ([n, m]) => ({ m, b: await ctx.decodeAudioData(await (await fetch(`musikk/${n}.mp3`)).arrayBuffer()) })))).then((L) => { S.L = L; S.on = true; }).catch(() => { bank = null; setTimeout(() => { delete sets[g]; }, 4000); }); return S;
}
function play(g, t, m, dur, vol, o = {}) { // false: ikke hentet ennå
  const S = need(g); if (!S.on) return false; let q = S.L[0]; for (const e of S.L) if (Math.abs(e.m - m) < Math.abs(q.m - m)) q = e;
  const s = ctx.createBufferSource(), a = ctx.createGain(), at = o.a ?? 0.005, r = o.r ?? 0.12; s.buffer = q.b; s.playbackRate.value = 2 ** ((m - q.m) / 12); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + at); a.gain.setValueAtTime(vol, Math.max(t + at, t + dur)); a.gain.linearRampToValueAtTime(0, Math.max(t + at, t + dur) + r);
  s.connect(a).connect(o.out || fx); if (o.rev) a.connect(g === 'orgel' ? kirkerom : reverb); s.start(t); s.stop(Math.max(t + at, t + dur) + r + 0.05); return true;
}
const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);
function tone(t, m, dur, vol, o = {}) {
  if (o.s && play(o.s, t, m, dur, vol * (o.g || 2.4), { a: Math.min(o.a ?? 0.01, 0.35), r: Math.max(o.r ?? 0, 0.15), out: o.out, rev: o.rev })) return;
  const w = ctx.createOscillator(), g = ctx.createGain(); w.type = o.type || 'sine'; w.frequency.setValueAtTime(o.f || freq(m), t); if (o.to) w.frequency.exponentialRampToValueAtTime(o.to, t + dur); if (o.det) w.detune.value = o.det;
  const a = o.a ?? 0.01, r = o.r ?? 0.08; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); if (o.pluck) g.gain.exponentialRampToValueAtTime(0.0008, t + dur); else { g.gain.setValueAtTime(vol, Math.max(t + a, t + dur - r)); g.gain.linearRampToValueAtTime(0, t + dur + r); }
  let n = w; if (o.lp) { const f = ctx.createBiquadFilter(); f.type = o.bp ? 'bandpass' : 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 0.8; w.connect(f); n = f; }
  n.connect(g).connect(o.out || fx); if (o.rev) g.connect(reverb); w.start(t); w.stop(t + dur + r + 0.05);
}
function noise(t, dur, vol, fr, o = {}) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(fr, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q || 0.8; const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(o.out || fx); s.start(t, Math.random() * 0.4); s.stop(t + dur); }
// Kor: sagtannbølger gjennom vokalformanter.
function choir(t, notes, dur, vol, out = fx) { for (const m of notes) for (const [f, a] of [[750, 1], [1150, 0.6], [2700, 0.2]]) for (const d of [-9, 8]) tone(t, m, dur, vol * a, { type: 'sawtooth', lp: f, bp: 1, q: 5, det: d, a: 0.05, r: 0.14, rev: 1, out }); }

export function sfx(name, src, vol = 1) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime + 0.005; let v = vol;
  if (src && G.focus && src !== G.focus) v *= clamp(1.15 - Math.hypot(src.x - G.focus.x, src.z - G.focus.z) / 55, 0, 1); if (v < 0.03) return;
  switch (name) {
    case 'hallelujah': if (rop('halleluja', t, 0.9 * v)) break; [[60, 64, 67, 72], [60, 64, 67, 72], [65, 69, 72, 77], [60, 64, 67, 76]].forEach((n, i) => choir(t + [0, 0.3, 0.42, 0.56][i], n, [0.24, 0.08, 0.1, 0.55][i], 0.16 * v)); break;
    case 'amen': if (rop('amen', t, 0.9 * v)) break; choir(t, [65, 69, 72, 77], 0.75, 0.2 * v); choir(t + 0.85, [60, 67, 72, 76], 1.4, 0.2 * v); break;
    case 'boom': noise(t, 1.3, 0.9 * v, 500, { type: 'lowpass', to: 60 }); tone(t, 0, 0.9, 0.7 * v, { f: 130, to: 32 }); choir(t + 0.1, [60, 64, 67, 72, 76], 1.8, 0.14 * v); break;
    case 'tittel': noise(t, 2.2, 1.0 * v, 700, { type: 'lowpass', to: 45 }); tone(t, 0, 1.6, 0.8 * v, { f: 120, to: 29 }); for (const m of [41, 53, 60, 65, 69]) organ(t, m, 3.4, 0.05 * v, fx); choir(t, [65, 69, 72, 77, 81], 3.2, 0.17 * v); for (const m of [53, 60, 65, 69, 72]) tone(t, m, 2.6, 0.09 * v, { s: 'trompet', g: 3, type: 'sawtooth', lp: 2200, a: 0.02, r: 0.6, rev: 1 }); for (const [m, a] of [[53, 1], [65, 0.5], [72, 0.3]]) tone(t, m, 5, 0.2 * a * v, { pluck: 1, rev: 1 }); break;
    case 'sug': noise(t, 0.05, 0.001, 300); { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(5200, t + 1.5); g.gain.setValueAtTime(0.002, t); g.gain.exponentialRampToValueAtTime(0.4 * v, t + 1.45); g.gain.linearRampToValueAtTime(0, t + 1.55); s.connect(f).connect(g).connect(fx); s.start(t); s.stop(t + 1.6); } break;
    case 'dypt': tone(t, 29, 4.5, 0.34 * v, { type: 'triangle', a: 1.2, r: 1.8, rev: 1 }); tone(t, 41, 4.5, 0.05 * v, { type: 'sawtooth', lp: 240, a: 1.4, r: 1.8, rev: 1 }); noise(t, 3.2, 0.12 * v, 240, { type: 'lowpass', to: 60 }); break;
    case 'motor': noise(t, 0.5, 0.35 * v, 260, { type: 'lowpass', to: 90 }); for (const k of [0, 0.16, 0.32]) tone(t + k, 0, 0.12, 0.3 * v, { f: 70, to: 45, type: 'sawtooth', lp: 300 }); tone(t + 0.5, 0, 1.6, 0.34 * v, { f: 62, to: 118, type: 'sawtooth', lp: 420, a: 0.05, r: 0.5 }); break;
    case 'throw': noise(t, 0.16, 0.25 * v, 900, { to: 2400 }); break;
    case 'splat': noise(t, 0.12, 0.4 * v, 420); tone(t, 0, 0.1, 0.2 * v, { f: 260, to: 90 }); break;
    case 'bonk': tone(t, 0, 0.16, 0.4 * v, { f: 420, to: 130, type: 'triangle' }); noise(t, 0.1, 0.3 * v, 600); break;
    case 'nitro': noise(t, 0.6, 0.55 * v, 160, { type: 'lowpass', to: 900 }); tone(t, 0, 0.4, 0.5 * v, { f: 70, to: 38 }); break;
    case 'crash': noise(t, 0.4, 0.75 * v, 1500, { type: 'lowpass', to: 180 }); tone(t, 0, 0.2, 0.4 * v, { f: 110, to: 45, type: 'square', lp: 500 }); break;
    case 'clank': tone(t, 0, 0.35, 0.2 * v, { f: 820, to: 760, type: 'square', lp: 2500, pluck: 1 }); noise(t, 0.12, 0.3 * v, 2200); break;
    case 'splash': noise(t, 1.1, 0.7 * v, 1800, { to: 350 }); break;
    case 'honk': for (const m of [64, 68]) tone(t, m, 0.32, 0.09 * v, { type: 'sawtooth', lp: 1500 }); break;
    case 'bell': for (const [m, a] of [[55, 1], [67, 0.5], [70, 0.35], [74, 0.25]]) tone(t, m, 3.2, 0.16 * a * v, { pluck: 1, rev: 1 }); break;
    case 'ding': for (const k of [0, 0.22]) tone(t + k, 88, 0.9, 0.12 * v, { pluck: 1 }); break; // trikkeklokka
    case 'ring': for (const k of [0, 0.14, 0.28, 0.42, 0.56]) tone(t + k, k % 0.28 < 0.01 ? 81 : 85, 0.09, 0.1 * v, { type: 'triangle', lp: 3200, pluck: 1 }); break; // mobilen til Jonas
    case 'sin': tone(t, 45, 0.5, 0.2 * v, { type: 'sawtooth', lp: 700 }); tone(t, 51, 0.5, 0.2 * v, { type: 'sawtooth', lp: 700 }); break;
    case 'coin': tone(t, 83, 0.09, 0.14 * v, { type: 'square', lp: 5000 }); tone(t + 0.08, 88, 0.3, 0.14 * v, { type: 'square', lp: 5000, pluck: 1 }); break;
    case 'win': [60, 64, 67, 72, 76, 79].forEach((m, i) => tone(t + i * 0.09, m, 0.7, 0.16 * v, { type: 'triangle', pluck: 1, rev: 1 })); choir(t + 0.6, [60, 67, 72, 76], 1.6, 0.16 * v); break;
    case 'fail': [60, 58, 55, 48].forEach((m, i) => tone(t + i * 0.22, m, 0.4, 0.16 * v, { type: 'triangle', rev: 1 })); break;
    case 'door': noise(t, 0.1, 0.45 * v, 300, { type: 'lowpass' }); tone(t, 0, 0.08, 0.2 * v, { f: 120, to: 60 }); break;
    case 'klapp': noise(t, 0.07, 0.6 * v, 1700, { q: 0.6 }); noise(t + 0.012, 0.09, 0.3 * v, 900); break;
    case 'hjerte': [76, 79, 84].forEach((m, i) => tone(t + i * 0.1, m, 0.9, 0.07 * v, { type: 'triangle', pluck: 1, rev: 1 })); break;
    case 'jump': tone(t, 0, 0.12, 0.08 * v, { f: 240, to: 380 }); break;
    case 'ui': tone(t, 79, 0.05, 0.06 * v, { type: 'triangle' }); break;
    case 'talk': tone(t, 58 + Math.random() * 9, 0.05, 0.05 * v, { type: 'triangle' }); break;
  }
}

// ---------- Radio ----------
const P = (s) => s.trim().split(/\s+/).map((q) => { const [n, l] = q.split(':'); return [n === '-' ? null : +n, +l]; });
const GRACE = { beats: 48, mel: P('67:2 71:.5 67:.5 71:2 69:1 67:2 64:1 62:2 62:1 67:2 71:.5 67:.5 71:2 69:1 74:5 71:1 74:2 71:.5 67:.5 71:2 69:1 67:2 64:1 62:2 62:1 67:2 71:.5 67:.5 71:2 69:1 67:5 62:1'), bar: 3, ch: [43, 43, 48, 43, 43, 40, 50, 50, 43, 43, 48, 43, 43, 50, 43, 43], q: 'MMMMMmMMMMMMMMMM' };
const SAINTS = { beats: 64, mel: P('-:1 60:1 64:1 65:1 67:4 -:1 60:1 64:1 65:1 67:4 -:1 60:1 64:1 65:1 67:2 64:2 60:2 64:2 62:4 -:1 64:1 64:1 62:1 60:3 60:1 64:2 67:2 65:4 -:2 64:1 65:1 67:2 64:2 60:2 62:2 60:4'), bar: 4, ch: [36, 36, 36, 36, 36, 36, 36, 43, 36, 36, 36, 41, 36, 36, 43, 36], q: 'MMMMMMMMMMMMMMMM' };
const GLADE = { beats: 72, mel: P('67:1.5 69:.5 67:1 64:3 67:1.5 69:.5 67:1 64:3 74:2 74:1 71:3 72:2 72:1 67:3 69:2 69:1 72:1.5 71:.5 69:1 67:1.5 69:.5 67:1 64:3 69:2 69:1 72:1.5 71:.5 69:1 67:1.5 69:.5 67:1 64:3 74:2 74:1 77:1.5 74:.5 71:1 72:3 76:3 72:1.5 67:.5 64:1 67:1.5 65:.5 62:1 60:6'), bar: 3, ch: [48, 48, 48, 48, 43, 43, 48, 48, 41, 41, 48, 48, 41, 41, 48, 48, 43, 43, 48, 48, 48, 43, 48, 48], q: 'M'.repeat(24) };
const onsets = (s) => { let b = 0; s.on = s.mel.map(([n, l]) => { const r = [b, n, l]; b += l; return r; }); return s; }; const BLI = { beats: 32, mel: P('69:1.5 67:.5 65:2 67:1.5 65:.5 64:2 65:1 69:1 72:2 70:1.5 69:.5 67:2 69:1.5 67:.5 65:1 72:1 74:1.5 72:.5 72:2 70:1 69:1 67:1 65:1 65:4'), bar: 4, ch: [41, 36, 38, 34, 41, 34, 36, 41], q: 'MMmMMMMM' }; [GRACE, SAINTS, GLADE, BLI].forEach(onsets);
const triad = (r, q) => [r, r + (q === 'm' ? 3 : 4), r + 7];
const drum = (t, k, out) => { if (k === 'k') tone(t, 0, 0.22, 0.6, { f: 130, to: 42, out, pluck: 1 }); if (k === 's') { noise(t, 0.16, 0.34, 1900, { out }); tone(t, 0, 0.08, 0.2, { f: 220, to: 140, out }); } if (k === 'h') noise(t, 0.04, 0.12, 8500, { out, type: 'highpass' }); };
const organ = (t, m, d, v, out) => { if (play('orgel', t, m, d, v * 5, { a: 0.02, r: 0.22, out, rev: 1 })) return; for (const [k, a] of [[0, 1], [12, 0.6], [19, 0.35], [24, 0.25]]) tone(t, m + k, d, v * a, { out, a: 0.015, r: 0.05 }); };
// Firstemt orgelsats: melodien øverst, to akkordtoner under og grunntonen i pedalen
const sats = (t, m, d, r, q, v, o) => { const c = triad(r % 12, q).map((x) => x % 12); organ(t, m, d, v, o); let n = 0; for (let k = m - 3; k > m - 15 && n < 2; k--) if (c.includes(k % 12)) { organ(t, k, d, v * 0.62, o); n++; k--; } };
const pedal = (t, r, d, v, o) => { organ(t, r, d, v, o); if (r > 41) organ(t, r - 12, d, v * 0.7, o); };
// ---------- Kor ----------
// Ekte korsang, fritt lisensiert. Kildene står i musikk/KILDE.txt. Lengden i sekunder må være kjent på forhånd, så låtlistene vet når neste begynner.
const KOR = /*KOR*/{ grace: 41.6, glade: 47, hark: 65.9, rock: 45.3, glory: 60.8, himmel: 64.8, amen: 5.6, halleluja: 5.9, dgrace: 10.7, dglade: 9.5, dglory: 7.7 }/*KOR*/, opptak = {};
// Korte rop og duetter fra opptak. false: ikke hentet ennå.
function rop(id, t, v) { const b = hentKor(id); if (!b) return false; const q = opptak[id], s = ctx.createBufferSource(), g = ctx.createGain(); q.g?.gain.setTargetAtTime(0, t, 0.08); q.g = g; s.buffer = b; g.gain.value = v; s.connect(g).connect(fx); s.start(t); return true; }
// Et helt opptak tar mye minne når det er pakket ut. Bare salmen som synges nå og den neste får bli.
const slipp = (...beh) => { for (const k in SALME) if (opptak[k]?.b && !beh.includes(k)) delete opptak[k]; };
export function hentKor(id) { if (!ctx || !KOR[id]) return null; const q = (opptak[id] ||= { b: null }); if (!q.p) q.p = fetch(`musikk/kor-${id}.mp3`).then((r) => r.arrayBuffer()).then((x) => ctx.decodeAudioData(x)).then((x) => (q.b = x)).catch(() => { setTimeout(() => { q.p = null; }, 4000); }); return q.b; }
// Synger fra sekund «inne» i opptaket. Er det ikke hentet ennå, faller koret inn når det er klart. false: bruk orgelet så lenge.
function synger(t, inne, id, nr, o, v) {
  if (o.kor?.nr === nr) return true; const b = hentKor(id); if (!b) return false; if (inne > b.duration - 4) return true;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (inne > 0.5 ? 0.6 : 0.02)); s.connect(g).connect(o); s.start(t, Math.max(0, inne)); o.kor = { nr, s }; return true;
}
// hvert steg er et halvt taktslag
const song = (s, step, fn) => { const n = s.beats * 2, k = step % n, b = k / 2, bar = Math.floor(b / s.bar); fn(b, bar, b % s.bar, s.ch[bar % s.ch.length], s.q[bar % s.q.length], s.on.filter((e) => e[0] >= b && e[0] < b + 0.5)); };
export const STATIONS = [
  { name: 'Nåde FM', sub: 'Orgel og kor for harde hjerter', bpm: 88, fort: 1, step(t, i, d, o) { NAADE(t, i, d, o, (n, s, b, bar, e, r, q, on) => orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.09), (k, key) => amen(t, k, key, d, o)); } },
  { name: 'Radio Amazing', sub: 'Korsang hele døgnet', bpm: 80, fort: 1, step(t, i, d, o) { RADIOKOR(t, i, d, o, (n, s, b, bar, e, r, q, on) => orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.09), (k, key) => amen(t, k, key, d, o)); } },
  { name: 'Halleluja Brass', sub: 'Når de hellige marsjerer', bpm: 176, step(t, i, d, o) { song(SAINTS, i, (b, bar, e, r, q, on) => {
    if (e % 2 === 0) { pedal(t, r + (e ? 7 : 0), d * 1.7, 0.08, o); drum(t, 'k', o); } else if (e % 2 === 1) for (const m of triad(r + 12, q)) organ(t, m, d * 0.9, 0.04, o);
    for (const [x, m, l] of on) if (m) { const T = t + (x - b) * 2 * d; tone(T, m, l * 2 * d * 0.85, 0.12, { s: 'horn', g: 4, type: 'sawtooth', lp: 1500, a: 0.02, out: o, rev: 1 }); tone(T, m + 12, l * 2 * d * 0.85, 0.1, { s: 'trompet', g: 2.8, type: 'sawtooth', lp: 2300, a: 0.03, out: o, rev: 1 }); } }); } },
  { name: 'Bedehuskanalen', sub: 'Glade jul, året rundt', bpm: 84, fort: 1, step(t, i, d, o) { BEDEHUS(t, i, d, o, (n, s, b, bar, e, r, q, on) => orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.1), (k, key) => amen(t, k, key, d, o)); } },
];
// ---------- Musikk utenfor bilen ----------
// Egne låter som følger stedet og stemningen. Melodiene er laget av små motiver som gjentas.
// Salmer til bakgrunnsmusikken. Alle er falt i det fri. Akkordene står for annethvert taktslag (bar: 2).
const flytt = (m, k) => m.trim().split(/\s+/).map((q) => { const [n, l] = q.split(':'); return n === '-' ? q : `${+n + k}:${l}`; }).join(' '), CH = (s) => { const R = { C: 48, D: 50, E: 40, F: 41, G: 43, A: 45, B: 46 }, L = s.trim().split(/\s+/); return { ch: L.map((c) => R[c[0]]), q: L.map((c) => (c[1] === 'm' ? 'm' : 'M')).join('') }; };
const NAER1 = '71:2 69:1 67:1 67:1 64:1 64:2 62:2 67:1 71:1 69:4', NAER2 = '71:2 69:1 67:1 67:1 64:1 64:2 62:2 66:1 69:1 67:4';
const NAER = { beats: 64, bar: 2, key: 43, mel: P(`${NAER1} ${NAER2} 74:2 76:1 74:1 74:1 71:1 74:2 74:2 76:1 74:1 74:1 71:1 69:2 ${NAER2}`), ...CH('G G C C G G D D G G C C G D G G G C G G G C G D G G C C G D G G') };
const VENN = { beats: 32, bar: 2, key: 41, mel: P('72:1.5 72:.5 74:1 72:1 69:1.5 65:.5 65:1 62:1 60:1.5 65:.5 69:1 65:1 72:1 69:1 67:2 72:1.5 72:.5 74:1 72:1 69:1.5 65:.5 65:1 62:1 60:1.5 65:.5 69:1 67:1 65:1 64:1 65:2'), ...CH('F F F B F F F C F F F B F F C F') };
const HUNDRE = { beats: 48, bar: 2, key: 43, mel: P('-:3 67:1 67:1 66:1 64:1 62:1 67:1 69:1 71:5 71:1 71:1 71:1 69:1 67:1 72:1 71:1 69:5 67:1 69:1 71:1 69:1 67:1 64:1 66:1 67:5 74:1 71:1 67:1 69:1 72:1 71:1 69:1 67:2'), ...CH('G G G Em G G G G G Em Am D D G G Em D G G G G D D G') };
const ODE_A = '64:1 64:1 65:1 67:1 67:1 65:1 64:1 62:1 60:1 60:1 62:1 64:1', FRYD = { beats: 64, bar: 2, key: 43, mel: P(flytt(`${ODE_A} 64:1.5 62:.5 62:2 ${ODE_A} 62:1.5 60:.5 60:2 62:1 62:1 64:1 60:1 62:1 64:.5 65:.5 64:1 60:1 62:1 64:.5 65:.5 64:1 62:1 60:1 62:1 55:2 ${ODE_A} 62:1.5 60:.5 60:2`, 7)), ...CH('G G G D G G D D G G G D G G D G D G D G D Em Am D G G G D G G D G') };
[NAER, VENN, HUNDRE, FRYD].forEach(onsets); GRACE.key = 43;
// Spiller salmene etter hverandre. Imellom: åtte taktslag med kirkeklokke og et «amen» i tonearten til neste salme.
// Et navn i lista betyr at koret synger den salmen fra opptak. Orgelet tar over hvis opptaket mangler.
const SALME = { grace: GRACE, glade: GLADE, hark: FRYD, rock: NAER, glory: SAINTS, himmel: BLI }; Object.assign(BLI, { key: 41 }); Object.assign(GLADE, { key: 48 }); Object.assign(SAINTS, { key: 48 });
const PUST = 16, rekke = (liste, bpm, { v = 0.8, pause = PUST } = {}) => {
  const L = liste.map((q) => (typeof q === 'string' ? { s: SALME[q], id: KOR[q] ? q : null } : { s: q })); for (const q of L) q.n = (q.id ? Math.ceil((KOR[q.id] * bpm) / 30) : q.s.beats * 2) + pause; const tot = L.reduce((a, q) => a + q.n, 0);
  return (t, i, d, o, salme, pust) => {
    let k = i % tot, n = 0; while (k >= L[n].n) k -= L[n].n, n++; const q = L[n]; if (k < pause) { if (k === 0) { const m = L[(n + 1) % L.length].id; slipp(q.id, m); hentKor(q.id); hentKor(m); } if (pust) pust(k, q.s.key); return; }
    k -= pause; if (q.id && synger(t, k * d, q.id, Math.floor(i / tot) * 99 + n, o, v)) return; if (k < q.s.beats * 2) song(q.s, k, (...a) => salme(n, q.s, ...a));
  };
};
const amen = (t, k, key, d, o, v = 1) => { if (k !== 0 && k !== 8) return; const c = k ? [key + 12, key + 16, key + 19] : [key + 12, key + 17, key + 21]; for (const m of c) { tone(t, m, d * 7.4, 0.03 * v, { s: 'stryk', type: 'sawtooth', lp: 800, a: 0.3, r: 0.5, out: o, rev: 1 }); organ(t, m, d * 7.4, 0.014 * v, o); } organ(t, k ? key : key + 5, d * 7.4, 0.03 * v, o); if (!k) for (const [m, a] of [[55, 1], [67, 0.5], [70, 0.35], [74, 0.25]]) tone(t, m + key - 43, 4, 0.07 * a * v, { pluck: 1, rev: 1, out: o }); };
const BYREKKE = rekke(['hark', VENN, 'grace', BLI, 'glory', NAER, 'rock', HUNDRE], 80, { v: 0.95 }), NATTREKKE = rekke(['glade', NAER, 'grace', HUNDRE, 'rock', VENN], 58, { v: 0.8 }), HEISREKKE = rekke([VENN, FRYD, NAER], 96), KIRKEREKKE = rekke(['himmel', GRACE, 'glade', NAER, 'hark', HUNDRE, 'grace', BLI], 72, { v: 0.95 }), STUEREKKE = rekke([VENN, 'glade', NAER, 'grace', BLI, 'rock'], 76, { v: 0.6 });
const NAADE = rekke(['glory', 'grace', 'hark', 'rock'], 88, { v: 1, pause: 8 }), ANDAKT = rekke([NAER, HUNDRE, GRACE], 66), KORET = rekke(['himmel'], 76, { v: 1.4, pause: 0 }), RADIOKOR = rekke(['grace', 'hark', 'glory', 'himmel'], 80, { v: 1, pause: 8 }), BEDEHUS = rekke(['glade', FRYD, 'rock', VENN, 'hark', BLI], 84, { v: 1, pause: 8 });
// En hel salme på orgel: sats på melodien, pedal i bassen
function orgelsalme(t, d, o, s, b, bar, e, r, q, on, v) { if (e === 0) pedal(t, r, d * s.bar * 1.92, v * 0.75, o); for (const [x, m, l] of on) if (m) sats(t + (x - b) * 2 * d, m, l * 2 * d * 0.95, r, q, v, o); }
const keys = (t, m, d, v, o) => { if (play('piano', t, m, d, v * (m < 58 ? 1.8 : 3.4), { r: 0.35, out: o, rev: 1 })) return; tone(t, m, d, v, { type: 'triangle', pluck: 1, out: o, rev: 1 }); tone(t, m + 12, d * 0.5, v * 0.3, { pluck: 1, out: o }); };
const rnd = (n) => { const s = Math.sin(n * 91.345) * 47453.545; return s - Math.floor(s); };
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
const motif = (i, key, seed, dens) => { const bar = Math.floor(i / 8), e = i % 8, n = (bar % 2) * 8 + e + Math.floor(bar / 8) * 31 + (bar % 4 === 3 ? 100 : 0) + seed; if (rnd(n) > dens - (e % 2) * 0.2) return null; return key + PENTA[Math.floor((rnd(n + 7.7) + rnd(n + 3.3)) * 4)]; };
const chordAt = (list, i, len = 8) => list[Math.floor(i / len) % list.length];
export const MOODS = {
  by: { name: 'Søndag i Nådevik', bpm: 80, fort: 1, step(t, i, d, o) { BYREKKE(t, i, d, o, (n, s, b, bar, e, r, q, on) => {
    orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.085); const c = triad(r + 12, q); if (e === 0) for (const m of c) tone(t, m, d * s.bar * 1.95, 0.03, { s: 'stryk', type: 'sawtooth', lp: 900, a: 0.25, r: 0.4, out: o, rev: 1 });
    if (e % 1 === 0) tone(t, [c[0], c[1], c[2], c[1]][e % 4] + 12, 1.6, 0.022, { s: 'harpe', g: 3.4, type: 'triangle', pluck: 1, out: o, rev: 1 }); if (n === 1) for (const [x, m, l] of on) if (m) keys(t + (x - b) * 2 * d, m + 12, l * 2 * d, 0.05, o);
  }, (k, key) => amen(t, k, key, d, o)); } },
  natt: { name: 'Nattverd', bpm: 58, fort: 1, step(t, i, d, o) { NATTREKKE(t, i, d, o, (n, s, b, bar, e, r, q, on) => {
    const c = triad(r + 12, q); if (e === 0) { const l = d * s.bar * 1.95; for (const m of c) tone(t, m, l, 0.028, { s: 'stryk', type: 'sawtooth', lp: 650, a: 0.6, r: 0.8, det: 5, out: o, rev: 1 }); pedal(t, r, l, 0.018, o); }
    if (e % 1 === 0) tone(t, c[(b | 0) % 3] + 12, 2, 0.03, { s: 'harpe', g: 3.6, type: 'triangle', pluck: 1, out: o, rev: 1 }); for (const [x, m, l] of on) if (m) sats(t + (x - b) * 2 * d, m, l * 2 * d * 0.96, r, q, 0.05, o);
  }, (k, key) => amen(t, k, key, d, o, 0.7)); } },
  // Toccata: løpende sekstendeler på orgel over en tung pedal
  jakt: { name: 'Toccata for kirkeverger', bpm: 132, step(t, i, d, o) {
    const r = chordAt([38, 38, 34, 36, 38, 43, 45, 38], i, 16), mi = r === 38 || r === 43, c = triad(r + 24, mi ? 'm' : 'M'), e = i % 8, g = Math.floor(i / 32) % 2; if (e % 4 === 0) drum(t, 'k', o); if (e % 2) noise(t, 0.04, 0.05, 8500, { out: o, type: 'highpass' });
    if (e === 0) pedal(t, r, d * 7.4, 0.085, o); const N = [...c, c[0] + 12, c[1] + 12, c[2] + 12]; for (let k = 0; k < 2; k++) { const x = (i * 2 + k) % 8; organ(t + (k * d) / 2, N[[5, 3, 4, 2, 3, 1, 2, 0][x]] + (g ? 0 : -12), d * 0.46, 0.05, o); }
    if (e === 0 || e === 3 || e === 6) for (const m of c) organ(t, m, d * 0.9, 0.04, o); if (e === 0 && g) for (const m of [c[0] + 12, c[2] + 12]) organ(t, m, d * 2.6, 0.045, o); } },
  kirke: { name: 'Orgel og kor', bpm: 72, fort: 1, step(t, i, d, o) { KIRKEREKKE(t, i, d, o, (n, s, b, bar, e, r, q, on) => orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.085), (k, key) => amen(t, k, key, d, o)); } },
  andakt: { name: 'Orgelandakt', bpm: 66, step(t, i, d, o) { ANDAKT(t, i, d, o, (n, s, b, bar, e, r, q, on) => orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.05), (k, key) => amen(t, k, key, d, o, 0.7)); } },
  koret: { name: 'Himlene forteller', bpm: 76, step(t, i, d, o) { KORET(t, i, d, o, (n, s, b, bar, e, r, q, on) => orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.08)); } },
  fullt: { name: 'Himlene forteller (hele koret)', bpm: 76, step(t, i, d, o) { MOODS.koret.step(t, i + 64, d, o); } },
  heis: { name: 'Heis til himmelen', bpm: 96, fort: 1, step(t, i, d, o) { HEISREKKE(t, i, d, o, (n, s, b, bar, e, r, q, on) => {
    const k = (b * 2) % 8; if (k === 0 || k === 4) organ(t, r + (k ? 7 : 0), d * 2.4, 0.035, o); if (k === 2 || k === 6) for (const m of triad(r + 12, q)) tone(t, m + 12, 0.8, 0.02, { s: 'harpe', g: 3.4, type: 'triangle', pluck: 1, out: o, rev: 1 });
    for (const [x, m, l] of on) if (m) sats(t + (x - b) * 2 * d, m, l * 2 * d * 0.85, r, q, 0.05, o);
  }, (k, key) => amen(t, k, key, d, o, 0.8)); } },
  // Temaet «Bli til det er lyst», laget for spillet. Samme melodi i flere drakter i filmscenene.
  minne: { name: 'Bli til det er lyst (stille orgel)', bpm: 58, step(t, i, d, o) { song(BLI, i, (b, bar, e, r, q, on) => { const c = triad(r + 12, q); if (e === 0) { pedal(t, r, d * 7.4, 0.03, o); for (const m of c) { organ(t, m, d * 7.4, 0.02, o); tone(t, m, d * 7, 0.03, { s: 'stryk', g: 1.6, a: 0.3, r: 0.6, type: 'sawtooth', lp: 700, out: o, rev: 1 }); } } if (e % 1 === 0) tone(t, [c[0], c[2], c[1] + 12, c[2]][e] + 12, 1.8, 0.03, { s: 'harpe', g: 3.6, type: 'triangle', pluck: 1, out: o, rev: 1 }); for (const [x, n, l] of on) if (n) { organ(t + (x - b) * 2 * d, n, l * d * 1.92, 0.06, o); organ(t + (x - b) * 2 * d, n + 12, l * d * 1.92, 0.022, o); } }); } },
  innflyging: { name: 'Bli til det er lyst (snø)', bpm: 66, step(t, i, d, o) { song(BLI, i, (b, bar, e, r, q, on) => { const c = triad(r + 12, q); if (e === 0) { for (const m of [...c, c[0] + 12]) tone(t, m, d * 7.4, 0.04, { s: 'stryk', type: 'sawtooth', lp: 800, a: 0.7, r: 0.8, det: 5, out: o, rev: 1 }); pedal(t, r, d * 7.4, 0.045, o); for (const m of c) organ(t, m + 12, d * 7.4, 0.014, o); } if (e % 1 === 0) tone(t, c[e % 3] + 36, 1.6, 0.022, { s: 'harpe', g: 4, type: 'triangle', pluck: 1, out: o, rev: 1 }); if (i >= 32) for (const [s, n, l] of on) if (n) { keys(t + (s - b) * 2 * d, n + 12, l * d * 2.4, 0.15, o); tone(t + (s - b) * 2 * d, n, l * d * 1.9, 0.035, { s: 'horn', g: 5, a: 0.12, out: o, rev: 1 }); } }); } },
  uro: { name: 'Tre torsdager', bpm: 52, step(t, i, d, o) { const r = chordAt([38, 38, 34, 33], i, 8), e = i % 8; if (e === 0) { for (const m of [r, r + 12, r + 15, r + 19]) tone(t, m, d * 7.6, 0.05, { s: 'stryk', type: 'sawtooth', lp: 420, a: 0.9, r: 0.9, det: 6, out: o, rev: 1 }); keys(t, r + 24, 3, 0.12, o); pedal(t, r, d * 7.6, 0.04, o); } if (e === 3) keys(t, r + 27, 2.4, 0.06, o); if (e === 6 && i % 16 > 8) keys(t, r + 26, 3, 0.07, o); } },
  lur: { name: 'Bodil har en plan (lite orgel)', bpm: 108, step(t, i, d, o) { const [r, q] = chordAt([[41, 'M'], [41, 'M'], [46, 'M'], [36, 'M'], [38, 'm'], [46, 'M'], [36, 'M'], [41, 'M']], i), e = i % 8, c = triad(r + 12, q); if (e === 0 || e === 4) organ(t, r + (e ? 7 : 0), 0.34, 0.075, o); if (e % 2) for (const m of c) organ(t, m + 12, 0.12, 0.028, o); const m = motif(i, 77, 23, 0.5); if (m) { organ(t, m, d * 0.7, 0.045, o); organ(t, m + 12, d * 0.5, 0.018, o); } } },
  trailer: { name: 'Bli til det er lyst (full fart)', bpm: 120, step(t, i, d, o) { song(BLI, i, (b, bar, e, r, q, on) => {
    const c = triad(r + 12, q), h = e % 1 === 0; if (h) drum(t, 'k', o); if (e === 1 || e === 3) { drum(t, 's', o); for (const k of [0, 0.012, 0.027]) noise(t + k, 0.07, 0.2, 1700, { out: o, q: 0.6 }); } drum(t, 'h', o); drum(t + d / 2, 'h', o);
    tone(t, r + (h ? 0 : 12), d * 0.8, 0.3, { type: 'sawtooth', lp: 480, out: o }); for (let k = 0; k < 2; k++) tone(t + (k * d) / 2, [...c, c[0] + 12][(i * 2 + k) % 4] + 12, d * 0.45, 0.05, { s: 'stryk', g: 2.2, type: 'sawtooth', lp: 2000, a: 0.005, r: 0.05, out: o, rev: 1 });
    if (e === 0 || e === 1.5) for (const m of c) { organ(t, m + 12, d * 1.4, 0.045, o); tone(t, m + 12, 0.2, 0.06, { s: 'trompet', g: 3, type: 'sawtooth', lp: 2200, out: o, rev: 1 }); } if (e === 0) choir(t, c.map((m) => m + 12), d * 6.4, 0.08, o);
    for (const [s, n, l] of on) if (n) { const T = t + (s - b) * 2 * d; tone(T, n, l * d * 1.9, 0.1, { s: 'horn', g: 4.5, type: 'sawtooth', lp: 1500, a: 0.02, out: o, rev: 1 }); choir(T, [n + 12], l * d * 1.8, 0.09, o); } }); } },
  samling: { name: 'Bli til det er lyst (fullt orgel)', bpm: 80, step(t, i, d, o) { song(BLI, i, (b, bar, e, r, q, on) => {
    const c = triad(r + 12, q); orgelsalme(t, d, o, BLI, b, bar, e, r, q, on, 0.1); if (e === 0) for (const m of [...c, c[0] + 12]) tone(t, m, d * 7.6, 0.045, { s: 'stryk', type: 'sawtooth', lp: 1100, a: 0.12, r: 0.4, out: o, rev: 1 });
    if (e === 0 && bar % 4 === 0) for (const [m, a] of [[c[0] + 12, 1], [c[0] + 24, 0.5], [c[2] + 24, 0.3]]) tone(t, m, 4, 0.06 * a, { pluck: 1, rev: 1, out: o }); for (const [x, n, l] of on) if (n) tone(t + (x - b) * 2 * d, n, l * d * 1.9, 0.07, { s: 'horn', g: 4, type: 'sawtooth', lp: 1500, a: 0.03, out: o, rev: 1 }); }); } },
  stue: { name: 'Husorgelet', bpm: 76, fort: 1, step(t, i, d, o) { STUEREKKE(t, i, d, o, (n, s, b, bar, e, r, q, on) => {
    orgelsalme(t, d, o, s, b, bar, e, r, q, on, 0.05); const c = triad(r + 12, q); if (e % 1 === 0) tone(t, c[(b | 0) % 3] + 12, 1.8, 0.024, { s: 'harpe', g: 3.4, type: 'triangle', pluck: 1, out: o, rev: 1 }); }, (k, key) => amen(t, k, key, d, o, 0.6)); } },
};
function mood() {
  if (!['play', 'pause', 'shop'].includes(G.mode) || G.over && !G.cut) return null; if (G.cut) return G.cut.music; if (G.car) return null; if (G.finale) return 'kirke';
  if (G.inside) return G.inside.key === 'bibel' ? 'andakt' : G.inside.music || 'heis';
  return G.sin >= 1 ? 'jakt' : G.hour < 6 || G.hour > 21.5 ? 'natt' : 'by';
}
export const nowPlaying = () => (cur ? cur.name : null);
export function audioLevel() { if (!ctx) return null; if (!audioLevel.a) { audioLevel.a = ctx.createAnalyser(); audioLevel.a.fftSize = 32768; master.connect(audioLevel.a); } const b = new Float32Array(32768); audioLevel.a.getFloatTimeDomainData(b); let s = 0, p = 0; for (const x of b) { s += x * x; p = Math.max(p, Math.abs(x)); } return { state: ctx.state, rms: Math.sqrt(s / b.length), peak: p }; }
// Brukt av orgelspillet i kirken.
export const SONGS = { grace: GRACE, saints: SAINTS, glade: GLADE };
export const songClock = () => (ctx?.state === 'running' ? () => ctx.currentTime : () => performance.now() / 1000);
// Bilhorn som spiller en strofe. seq: [tone, start, lengde]
export const hornTune = (seq) => { if (ctx) for (const [m, at, d] of seq) { const t = ctx.currentTime + 0.02 + at; tone(t, m, d, 0.1, { type: 'square', a: 0.012, r: 0.05, out: fx, rev: 0.4 }); tone(t, m - 12, d, 0.12, { type: 'triangle', a: 0.012, r: 0.05, out: fx }); } };
export const organNote = (m, d) => { if (ctx) organ(ctx.currentTime, m, d, 0.2, fx); };
export function backing(id, i, delay, d) {
  if (!ctx) return; const t = ctx.currentTime + Math.max(0, delay);
  song(SONGS[id], i, (b, bar, e, r, q) => { if (e === 0) { for (const m of triad(r + (r < 45 ? 12 : 0), q)) tone(t, m, d * SONGS[id].bar * 1.9, 0.035, { type: 'triangle', a: 0.05, r: 0.1, out: fx, rev: 1 }); tone(t, r, d * 1.8, 0.22, { type: 'triangle', out: fx }); drum(t, 'k', fx); } else if (e % 1 === 0) drum(t, 'h', fx); });
}
// Tostemt duett: første linje av en salme. Gir lengden i sekunder.
export function duet(id = 'grace', church = false) {
  const s = SONGS[id], d = 60 / { grace: 96, saints: 190, glade: 104 }[id], end = { grace: 12, saints: 16, glade: 12 }[id]; if (!ctx || ctx.state !== 'running') return end * d; const t = ctx.currentTime + 0.1; const D = id === 'saints' ? 'dglory' : 'd' + id; if (rop(D, t, 1)) return KOR[D] - 1.2;
  for (const [b, n, l] of s.on) { if (b >= end || !n) continue; const D = Math.min(l, end - b) * d * 0.94; choir(t + b * d, [n], D, 0.12); choir(t + b * d, [n - (l > 1 ? 5 : 4)], D, 0.08); if (church) organ(t + b * d, n - 12, D, 0.07, fx); } return end * d;
}
export function holdAudio(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
let st = -1, cur = null, stepI = 0, next = 0, gain;
function track(T, vol) { // bytter låt med en myk overgang
  if (cur === T) return; if (cur?.fort) cur.at = stepI; cur = T; if (!ctx) return; if (!opptak.amen) ['amen', 'halleluja', 'dgrace', 'dglory', 'dglade'].forEach(hentKor); if (gain) { const g = gain; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => { g.kor?.s.stop(); g.disconnect(); }, 1400); gain = null; }
  if (!T) return; gain = ctx.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(vol, ctx.currentTime, G.cut ? 0.08 : 0.25); gain.connect(music); stepI = (T.fort && T.at) || 0; next = ctx.currentTime + (G.cut ? 0.03 : 0.1);
}
export function setStation(i) { st = i; if (i >= 0) track(STATIONS[i], 0.55); else track(null); }
export const station = () => st;
// Nærmeste bil i trafikken høres også, med doppler når den suser forbi.
let pass = null, passV = 0, tur = false;
function passing(own, m) {
  let best = null, bd = 34; if (own !== false) for (const q of G.cars) { if (!q.driver || q === own || q.rail || q.hp <= 0) continue; const d = Math.hypot(q.x - G.focus.x, q.z - G.focus.z) - (q === pass ? 5 : 0); if (d < bd) { bd = d; best = q; } }
  if (best !== pass && passV < 0.03) pass = best; const q = pass && pass === best && !pass.gone ? pass : null, d = q ? Math.hypot(q.x - G.focus.x, q.z - G.focus.z) : 99; passV += ((q ? clamp(1 - d / 34, 0, 1) ** 1.6 * 0.6 : 0) - passV) * 0.28;
  const v = own || { vx: 0, vz: 0 }, app = q ? ((q.vx - v.vx) * (G.focus.x - q.x) + (q.vz - v.vz) * (G.focus.z - q.z)) / Math.max(d, 2) : 0; m.update(pass, passV, clamp(343 / (343 - clamp(app, -90, 90)), 0.8, 1.3));
}
export function updateAudio() {
  if (!ctx) return; const t = ctx.currentTime, s = G.settings, quiet = G.mode === 'pause' ? 0.25 : 1;
  master.gain.setTargetAtTime(s.volume * quiet, t, 0.05); music.gain.setTargetAtTime(s.music * (G.duet ? 0.1 : G.voice ? 0.4 : G.talking && !G.cut ? 0.45 : 1), t, 0.15); if (st < 0) { const m = mood(); track(m ? MOODS[m] : null, m === 'kirke' || m === 'koret' ? 0.8 : 0.6); }
  if (cur && gain && ctx.state === 'running') { const S = cur, d = 30 / S.bpm; if (next < t - 0.5) next = t + 0.05; while (next < t + 0.35) { S.step(next, stepI++, d, gain); next += d; } }
  const c = G.mode === 'play' ? G.car : null, set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
  if ((tur = !tur) || (c && c !== eng.own.car)) eng.own.update(c, c ? 1 : 0); else passing(G.mode === 'play' && !G.cut && !G.inside ? c : false, eng.other); // annethvert bilde hver. Lyden glir mellom verdiene uansett
  set(eng.sg.gain, c && c.skid > 0 && G.weather === 'clear' ? 0.11 : 0, 0.06); set(eng.wa.gain, G.spraying ? 0.2 : 0, 0.03);
  let near = 99; for (const q of G.cars) if (q.driver === 'verge') near = Math.min(near, Math.hypot(q.x - G.focus.x, q.z - G.focus.z)); set(eng.si.gain, G.mode === 'play' ? clamp(1 - near / 90, 0, 1) * 0.07 : 0); set(eng.so.frequency, Math.floor(G.t * 1.6) % 2 ? 392 : 523, 0.01);
}
