import { G } from './util.js';
import { bus } from './audio.js';
// Stemmene i filmscenene. Lydfilene ligger ferdige i voice/, og lages av tools/stemmer. Mangler en replikk lyd, vises bare teksten.
let scenes = {}, secs = {}; const clips = new Map();
export const voiceId = (who, text) => { let h = 2166136261; for (const c of `${who}|${text}`) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export function initVoice() { fetch('voice/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { scenes = j.scenes; secs = j.secs; if (G.cut) preload(G.cut.def.id); } }).catch(() => {}); }
const on = () => G.settings.voice !== 'off' && G.settings.volume > 0;
function load(id) { if (!clips.has(id)) { const b = bus(); if (!b) return null; clips.set(id, fetch(`voice/${id}.mp3`).then((r) => { if (!r.ok) throw new Error(id); return r.arrayBuffer(); }).then((a) => b.ctx.decodeAudioData(a)).catch(() => { clips.delete(id); return null; })); } return clips.get(id); }
// Hentes når scenen begynner, så spillet starter like raskt som før. Bare den siste scenen beholdes i minnet.
export function preload(scene) { const L = scenes[scene] || []; for (const id of clips.keys()) if (!L.includes(id)) clips.delete(id); if (on()) for (const id of L) load(id); }
export function speak(who, text) {
  const id = voiceId(who, text), dur = secs[id], p = dur && on() ? load(id) : null; if (!p) return null; let src = null, gain = null, done = false; const V = { dur, ended: false, failed: false, stop() { if (done) return; done = true; if (G.voice === V) G.voice = null; if (src) { const t = gain.context.currentTime; gain.gain.setTargetAtTime(0, t, 0.03); src.stop(t + 0.2); } } }, t0 = performance.now();
  p.then((buf) => {
    if (done) return; if (!buf || performance.now() - t0 > 1500) { V.failed = true; return; } const { ctx, out } = bus(); src = ctx.createBufferSource(); src.buffer = buf; gain = ctx.createGain(); gain.gain.value = 1.25; let n = src;
    if (who === 'radio') for (const [type, f] of [['highpass', 420], ['lowpass', 2900]]) { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; n.connect(q); n = q; }
    n.connect(gain).connect(out); src.onended = () => { V.ended = true; if (G.voice === V) G.voice = null; }; src.start(); G.voice = V;
  });
  return V;
}
