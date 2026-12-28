import { G } from './util.js';
import { bus } from './audio.js';
// Stemmene i filmscenene. Lydfilene ligger ferdige i voice/, samlet i én pakke per scene og noen for byen, og lages av tools/stemmer. Mangler en replikk lyd, vises bare teksten.
let scenes = {}, secs = {}, at = {}, bib = {}; const clips = new Map();
export const voiceId = (who, text) => { let h = 2166136261; for (const c of `${who}|${text}`) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export function initVoice() { fetch('voice/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { scenes = j.scenes; secs = j.secs; at = j.at; bib = j.bib || {}; if (G.cut) preload(G.cut.def.id); else if (G.mode === 'play') readyVoices(); else if (on()) sceneReady(G.save?.seen.opening ? FIRST[G.save.mission] : 'opening'); } }).catch(() => {}); }
const on = () => G.settings.voice !== 'off' && G.settings.volume > 0;
// Lydfilene hentes i det stille mens man spiller, den nærmeste scenen først. Da ligger de klare når oppdraget går over i scenen.
const files = new Map(), FIRST = ['kallet', 'kaffe', 'koret', 'vekkelse', 'kollekten', 'noklene', 'planen', 'sauene', 'stjerna', 'krybba', 'vaflene', 'julaften'];
const pack = (n) => { if (!files.has(n)) files.set(n, fetch(`voice/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).catch(() => { files.delete(n); return null; })); return files.get(n); };
// Henter pakken til en scene, og svarer true når den er her. Introen hentes alt på startskjermen og venter litt på tregt nett.
const inne = new Set(); let prøvd = 0; export function sceneReady(scene) { const id = scenes[scene]?.[0]; if (!id || !on() || inne.has(scene)) return true; const nå = performance.now(); if (nå - prøvd < 700) return false; prøvd = nå; pack(at[id][0]).then((a) => a && inne.add(scene)); return false; }
const file = (id) => { const [n, from, len] = at[id]; return pack(n).then((a) => a && a.slice(from, from + len)); }; // at: hvor i pakken replikken ligger
let filling = false;
async function fill(from) {
  if (filling || !on()) return; const names = Object.keys(scenes); if (!names.length) return; filling = true; const i = Math.max(0, names.indexOf(from)), list = [...names.slice(i), ...names.slice(0, i)];
  await Promise.all([0, 1, 2, 3].map(async () => { while (list.length) await pack(at[scenes[list.shift()][0]][0]); })); filling = false;
}
function load(id) { if (!clips.has(id)) { const b = bus(); if (!b) return null; clips.set(id, file(id).then((a) => { if (!a) throw new Error(id); return b.ctx.decodeAudioData(a); }).catch(() => { clips.delete(id); return null; })); } return clips.get(id); }
// Scenen som spilles og begynnelsen av de to neste ligger ferdig pakket ut. Resten ligger som små filer.
let hold = new Set(); // replikkene som skal ligge klare. Utpakket lyd tar mye plass, så resten slippes når de er sagt
export function preload(scene) { const names = Object.keys(scenes), at = names.indexOf(scene), L = at < 0 ? [] : names.slice(at, at + 3).flatMap((n, i) => (i || G.cut?.def.id !== scene ? scenes[n].slice(0, 4) : scenes[n])); hold = new Set(L); for (const id of clips.keys()) if (!L.includes(id)) clips.delete(id); if (on()) for (const id of L) load(id); fill(scene); }
// Samtaler ute i byen hentes først når de kan bli aktuelle. L: [hvem, replikk]
export const warmUp = (L) => { if (on()) for (const [w, t] of L) { const id = voiceId(w, t); if (secs[id]) pack(at[id][0]); } };
export const readyVoices = () => { if (!G.cut) preload(G.save.seen.opening ? FIRST[G.save.mission] : 'opening'); };
export function speak(who, text) {
  const id = voiceId(who, text), dur = secs[id], p = dur && on() ? load(id) : null; if (!p) return null; let src = null, gain = null, done = false; const V = { dur, ended: false, failed: false, stop() { if (done) return; done = true; if (G.voice === V) G.voice = null; if (src) { const t = gain.context.currentTime; gain.gain.setTargetAtTime(0, t, 0.03); src.stop(t + 0.2); } } }, t0 = performance.now();
  p.then((buf) => {
    if (done) return; if (!buf || performance.now() - t0 > (G.cut ? 2800 : 1500)) { V.failed = true; return; } const { ctx, out } = bus(); src = ctx.createBufferSource(); src.buffer = buf; gain = ctx.createGain(); gain.gain.value = 1.25; let n = src;
    if (who === 'radio') for (const [type, f] of [['highpass', 150], ['lowpass', 6000]]) { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; n.connect(q); n = q; }
    n.connect(gain).connect(out); src.onended = () => { V.ended = true; if (!hold.has(id)) clips.delete(id); if (G.voice === V) G.voice = null; }; src.start(); G.voice = V;
  });
  return V;
}
// Bibelhistoriene: én pakke per fortelling, hentet når boka åpnes på den. Biskop Bodil er fortelleren.
const bibel = (who) => `bibel:${who === 'Biskop Bodil' ? 'BO' : who}`;
let venter = 0; export const readyBible = (id) => { if (on() && bib[id]) { venter++; pack(bib[id]).then(() => venter--); } }, bibleReady = () => !venter;
export const speakBible = (who, text) => speak(bibel(who), text);
export const nextBible = (who, text) => { const id = voiceId(bibel(who), text); if (secs[id] && on()) load(id); };
