import { G, clamp, writeSave } from './util.js';
import { kroner } from './liste.js';
import { SONGS, songClock, organNote, backing, sfx, setStation } from './audio.js';

// Rytmespillet i Allmennkirken. Akkompagnementet går av seg selv, men
// melodien høres bare når spilleren treffer tangentene.
const $ = (id) => document.getElementById(id);
export const HYMNS = [
  { id: 'glade', name: 'Glade jul', sub: 'Rolig vals. Fin å begynne med.', bpm: 88, rep: 1 },
  { id: 'grace', name: 'Amazing Grace', sub: 'Langsom, men lumsk', bpm: 84, rep: 1 },
  { id: 'saints', name: 'When the Saints', sub: 'Her går det unna', bpm: 144, rep: 2 },
];
export const LEVELS = [{ name: 'Søndagsskole', speed: 0.85, pay: 1 }, { name: 'Organist', speed: 1, pay: 1.6 }, { name: 'Bach', speed: 1.15, pay: 2.4 }];
const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
const COL = ['#ff5db1', '#ffc04d', '#4fd8c4', '#a98bff'], WIN = 0.15, PERFECT = 0.065, LEAD = 1.7;
let S = null, cv, g; export const organ = { get state() { return S; }, clock: null };

export function chart(h, lv) {
  const s = SONGS[h.id], beat = 60 / (h.bpm * LEVELS[lv].speed), out = [], tones = [...new Set(s.on.filter((e) => e[1]).map((e) => e[1]))].sort((a, b) => a - b), lane = (m) => Math.floor((tones.indexOf(m) / tones.length) * 4); let last = -9;
  for (let r = 0; r < h.rep; r++) for (const [b, m, l] of s.on) {
    if (!m) continue; const t = (b + r * s.beats) * beat; if (lv === 0 && (l < 1 || t - last < 0.45)) continue;
    last = t; const a = lane(m); out.push({ t, lane: a, m, d: l * beat * 0.9 });
    if (lv === 2) { if (l >= 2) out.push({ t, lane: (a + 2) % 4, m: m - 12, d: l * beat * 0.9 }); for (let k = 2; k < l; k++) out.push({ t: t + k * beat, lane: (a + k) % 4, m: m - 5, d: beat * 0.8 }); }
  }
  return { notes: out.sort((x, y) => x.t - y.t), beat, len: s.beats * h.rep * beat };
}
export function initOrgan() {
  cv = $('organcv'); g = cv.getContext('2d');
  addEventListener('keydown', (e) => { if (G.mode !== 'organ' || !S || S.done) return; if (e.code === 'Escape') { e.stopImmediatePropagation(); leave(); return; } const k = KEYS[e.code]; if (k !== undefined) { e.preventDefault(); if (!e.repeat) press(k); } });
  cv.addEventListener('pointerdown', (e) => { if (!S || S.done) return; const a = area(); press(clamp(Math.floor((e.clientX - a.x) / a.w), 0, 3)); });
  $('oquit').onclick = leave; $('oagain').onclick = () => startOrgan(S.h, S.lv, S.kollekt); $('oback').onclick = leave;
}
// kollekt: [fra, til] i innsamlingen under julekonserten. Den fylles mens salmen går, uansett hvor godt man treffer.
export function startOrgan(h, lv, kollekt = null) {
  setStation(-1); G.mode = 'organ'; document.querySelectorAll('.panel').forEach((e) => e.classList.remove('on')); $('organ').classList.add('on'); $('oresult').hidden = true; $('oquit').hidden = false;
  const c = chart(h, lv), clock = organ.clock || songClock(); S = { h, lv, kollekt, sum: kollekt?.[0], ...c, clock, t0: clock() + 2.4, i: 0, combo: 0, best: 0, hit: 0, score: 0, glow: [0, 0, 0, 0], text: 'Gjør deg klar', textT: 2.2, step: 0, done: false, joy: 0.4, last: clock() };
}
const leave = () => { stopOrgan(); G.resume(); };
export function stopOrgan() { S = null; $('organ').classList.remove('on'); }
const say = (t) => { S.text = t; S.textT = 0.55; };
export function press(k) {
  const t = S.clock() - S.t0; S.glow[k] = 1; let b = null; for (const n of S.notes) { if (n.t > t + WIN) break; if (n.state || n.lane !== k || n.t < t - WIN) continue; if (!b || Math.abs(n.t - t) < Math.abs(b.t - t)) b = n; }
  if (!b) { if (t > 0) { S.joy = Math.max(0, S.joy - 0.03); S.combo = 0; } return; }
  const e = Math.abs(b.t - t), p = e < PERFECT; b.state = 1; b.at = t; S.hit += p ? 1 : 0.7; S.combo++; S.best = Math.max(S.best, S.combo); S.score += Math.round((p ? 100 : 60) * (1 + Math.min(S.combo, 40) / 20)); S.joy = Math.min(1, S.joy + 0.025); organNote(b.m, b.d); say(S.combo && S.combo % 20 === 0 ? `${S.combo} på rad! Halleluja!` : p ? 'Himmelsk!' : 'Fint!'); if (S.combo % 20 === 0) sfx('hallelujah', null, 0.5);
}
export function updateOrgan() {
  if (!S) return; const now = S.clock(), t = now - S.t0, dt = clamp(now - S.last, 0, 0.1); S.last = now; if (S.done) { draw(t, dt); return; }
  const half = S.beat / 2; while (S.step * half < t + 0.25 && S.step * half < S.len) { backing(S.h.id, S.step, S.step * half - t, half); S.step++; }
  for (const n of S.notes) { if (n.t > t - WIN) break; if (!n.state) { n.state = 2; S.combo = 0; S.joy = Math.max(0, S.joy - 0.05); say(['Oi!', 'Nesten!', 'Menigheten later som ingenting'][Math.floor(n.t * 7) % 3]); } }
  if (S.kollekt) { const [a, b] = S.kollekt, k = S.notes.filter((n) => n.state).length / S.notes.length; S.sum += (a + (b - a) * k - S.sum) * Math.min(1, dt * 3); if (t > S.len) S.sum = b; }
  draw(t, dt); if (t > S.len + 0.8) finish();
}
function finish() {
  S.done = true; const a = S.hit / S.notes.length, st = a >= 0.9 ? 3 : a >= 0.7 ? 2 : a >= 0.45 ? 1 : 0, id = S.h.id + S.lv, old = G.save.organ[id] || 0, kr = Math.round((50 + a * 250) * LEVELS[S.lv].pay), mem = Math.max(0, st - old) * 3 * (S.lv + 1);
  G.save.organ[id] = Math.max(old, st); G.save.kr += kr; G.save.points += Math.round(a * 40); G.save.members += mem; writeSave(); sfx(st ? 'win' : 'fail');
  $('otitle').textContent = ['Menigheten klappet høflig', 'Fin andakt!', 'Taket løftet seg!', 'Englene ba om noter!'][st]; $('ostars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < st ? 'on' : ''}">✝</i>`).join('');
  $('ostats').textContent = `${Math.round(a * 100)} % treff · ${S.best} på rad · ${S.score.toLocaleString('nb-NO')} poeng`; $('opay').textContent = `+${kr} kr ${S.kollekt ? 'til deg' : 'i kollekt'}${mem ? ` og +${mem} nye medlemmer` : ''}`; if (S.kollekt) { S.sum = S.kollekt[1]; $('opay').textContent = `Kollekten: ${kroner(S.sum)} kr. ${$('opay').textContent}`; } $('oresult').hidden = false; $('oquit').hidden = true;
}
const area = () => { const w = Math.min(innerWidth * 0.94, 460) / 4; return { w, x: innerWidth / 2 - w * 2, y: innerHeight * 0.83, top: innerHeight * 0.1 }; };
function draw(t, dt) {
  const d = Math.min(devicePixelRatio, 2), W = innerWidth, H = innerHeight; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0);
  const a = area(), beat = Math.max(0, 1 - ((t / S.beat) % 1)) * (t > 0 ? 1 : 0); let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#1a0f33'); q.addColorStop(0.7, '#4a2350'); q.addColorStop(1, '#2a1424'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  // Rosevindu og orgelpiper
  const R = Math.min(W, H) * 0.19, cy = H * 0.2; for (const s of [-1, 1]) { const cx = W / 2 + s * Math.max(a.w * 2 + R * 1.25, W * 0.33); for (let ring = 3; ring > 0; ring--) for (let k = 0; k < 12; k++) { const u = (k / 12) * 6.283 + t * 0.05 * s; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, (R * ring) / 3, u + 0.03, u + 0.49); g.closePath(); g.globalAlpha = 0.35 + S.joy * 0.4 + beat * 0.15; g.fillStyle = COL[(k + ring) % 4]; g.fill(); } g.globalAlpha = 1; }
  const n = Math.max(12, Math.floor(W / 42)) | 1; for (let i = 0; i < n; i++) { const m = Math.abs(i - (n - 1) / 2) / (n / 2), pw = W / n, x = i * pw, h = H * (0.3 + 0.24 * m), l = Math.floor((i / n) * 4), gl = S.glow[l], y0 = H * 0.72 - h; q = g.createLinearGradient(x, 0, x + pw, 0); q.addColorStop(0, '#5c3b16'); q.addColorStop(0.35, gl > 0.1 ? '#fff3c4' : '#d9ab55'); q.addColorStop(1, '#4a2d10'); g.fillStyle = q; g.fillRect(x + 2, y0, pw - 4, h); g.beginPath(); g.ellipse(x + pw / 2, y0, pw / 2 - 2, 5, 0, 0, 7); g.fillStyle = '#8a6228'; g.fill(); g.fillStyle = '#1d0f08'; g.fillRect(x + pw * 0.3, H * 0.62, pw * 0.4, 9); }
  // Menigheten vugger mer jo bedre det går
  const cr = Math.max(9, Math.floor(W / 74)); for (let r = 0; r < 2; r++) for (let i = 0; i < cr; i++) { const x = ((i + (r ? 0.5 : 0)) / cr) * W + W / cr / 4, up = Math.abs(Math.sin((t / S.beat) * 1.57 + i * 0.7)) * 16 * S.joy, y = H * (0.8 + r * 0.11) - up, z = 15 + r * 5; g.fillStyle = r ? '#160a1e' : '#25122e'; g.beginPath(); g.arc(x, y, z, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - z * 1.5, y + z * 0.8, z * 3, H, z); g.fill(); if (S.joy > 0.62) { g.strokeStyle = g.fillStyle; g.lineWidth = z * 0.6; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * z * 1.2, y + z * 1.4); g.lineTo(x + s * z * 2, y - z * 1.3); g.stroke(); } } if (S.joy > 0.85) { g.strokeStyle = '#ffe08a'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y - z * 1.5, z * 0.8, z * 0.25, 0, 0, 7); g.stroke(); } }
  // Tangentbanene
  g.fillStyle = 'rgba(12,5,24,.8)'; g.fillRect(a.x - 8, 0, a.w * 4 + 16, H); for (let k = 0; k < 4; k++) { const x = a.x + k * a.w; S.glow[k] = Math.max(0, S.glow[k] - dt * 5); g.globalAlpha = 0.07 + S.glow[k] * 0.3; g.fillStyle = COL[k]; g.fillRect(x + 2, 0, a.w - 4, H); g.globalAlpha = 1; g.lineWidth = 4; g.strokeStyle = COL[k]; g.fillStyle = S.glow[k] > 0.3 ? COL[k] : '#1c0f30'; g.beginPath(); g.roundRect(x + 7, a.y - 24, a.w - 14, 48, 9); g.fill(); g.stroke(); if (!G.touch) { g.fillStyle = '#fff'; g.font = '700 22px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DFJK'[k], x + a.w / 2, a.y); } }
  for (const o of S.notes) { const f = (o.t - t) / LEAD; if (f > 1.1) break; if (o.state === 1) { const e = (t - o.at) / 0.3; if (e < 1) { g.globalAlpha = 1 - e; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(a.x + (o.lane + 0.5) * a.w, a.y, 24 + e * 44, 0, 7); g.stroke(); g.globalAlpha = 1; } continue; } if (f < -0.25) continue; const x = a.x + o.lane * a.w, y = a.y - f * (a.y + 30); g.globalAlpha = o.state === 2 ? 0.25 : 1; g.fillStyle = COL[o.lane]; g.beginPath(); g.roundRect(x + 11, y - 15, a.w - 22, 30, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + 20, y - 9, a.w - 40, 4); g.globalAlpha = 1; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 8; S.textT -= dt; if (S.textT > 0) { g.font = `${Math.min(34, W / 14)}px Anton`; g.fillText(S.text, W / 2, H * 0.47); } if (S.combo > 4) { g.font = '44px Anton'; g.fillStyle = '#ffe08a'; g.fillText(S.combo, W / 2, H * 0.36); } if (t < 0) { g.font = '80px Anton'; g.fillText(Math.ceil(-t / 0.8), W / 2, H * 0.32); }
  g.shadowBlur = 0; g.fillStyle = '#fff'; g.font = '700 20px "Barlow Condensed"'; g.textAlign = 'right'; g.fillText(`${S.score.toLocaleString('nb-NO')} poeng`, W - 18, 26); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, W, 5); g.fillStyle = '#ff5db1'; g.fillRect(0, 0, W * clamp(t / S.len, 0, 1), 5);
  if (S.kollekt) { const w = Math.min(a.w * 4, 420) - 24, x = W / 2 - w / 2, y = W < 700 ? 74 : 52; g.fillStyle = 'rgba(12,5,24,.86)'; g.beginPath(); g.roundRect(x - 12, y - 4, w + 24, 50, 8); g.fill(); g.textAlign = 'left'; g.font = '23px Anton'; g.fillStyle = '#a9f0b0'; g.fillText(kroner(S.sum), x, y + 14); const b = g.measureText(kroner(S.sum)).width; g.font = '700 17px "Barlow Condensed"'; g.fillStyle = '#cdbfe0'; g.fillText('av 2 400 000 kr', x + b + 8, y + 15); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.roundRect(x, y + 30, w, 9, 5); g.fill(); g.fillStyle = '#a9f0b0'; g.beginPath(); g.roundRect(x, y + 30, w * clamp(S.sum / 2400000, 0, 1), 9, 5); g.fill(); }
}
