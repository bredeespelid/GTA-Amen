// Spillet som app: lagring på telefonen (sw.js), hjemskjermen, og lagringskoden som flytter framgangen til en annen telefon.
import { G, fresh, writeSave } from './util.js';
const $ = (id) => document.getElementById(id);

const PRE = 'GUDSPEL1.', sum = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export function saveCode() {
  writeSave(); const { settings, ...s } = G.save, b = new TextEncoder().encode(JSON.stringify(s)); let t = ''; for (const c of b) t += String.fromCharCode(c); // innstillingene hører til telefonen, ikke framgangen
  t = btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return PRE + sum(t) + '.' + t;
}
// Koden kan komme fra hvem som helst: bare kjente felt av riktig type slipper inn, og ingen tekst som kan bli til HTML.
const trygg = (v) => (typeof v === 'string' ? !/[<>"`]/.test(v) : v && typeof v === 'object' ? Object.entries(v).every(([k, x]) => trygg(k) && trygg(x)) : true);
export function readCode(code) {
  code = code.replace(/\s/g, ''); if (!code.startsWith(PRE)) return null; const [, h, t] = code.split('.'); if (!t || sum(t) !== h) return null;
  try {
    const s = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))), F = fresh(); if (!s || typeof s !== 'object' || Array.isArray(s) || !trygg(s)) return null;
    for (const k in F) if (k !== 'settings' && F[k] !== null && k in s && (typeof s[k] !== typeof F[k] || s[k] === null || Array.isArray(s[k]) !== Array.isArray(F[k]))) return null;
    if (!(Number.isInteger(s.mission) && s.mission >= 0 && s.kr >= 0 && s.points >= 0)) return null; return s;
  } catch { return null; }
}

function koder(hasSave) {
  const p = $('kode'), felt = $('kfelt'), inn = $('kinn'), msg = (t) => ($('kmsg').textContent = t); let ny = null;
  const vis = () => { ny = null; felt.value = ''; $('kkopi').hidden = !(hasSave || G.save.seen.opening || G.save.mission); inn.textContent = 'Hent spillet'; msg('Koden inneholder alt du har gjort i spillet. Lim den inn på en ny telefon for å fortsette der.'); p.classList.add('on'); };
  $('kvis').onclick = $('khent').onclick = vis; $('klukk').onclick = () => p.classList.remove('on'); $('khent').hidden = hasSave;
  $('kkopi').onclick = async () => { ny = null; inn.textContent = 'Hent spillet'; felt.value = saveCode(); felt.focus(); felt.select(); try { await navigator.clipboard.writeText(felt.value); msg('Koden er kopiert. Lim den inn i et notat eller send den til deg selv.'); } catch { msg('Marker koden og kopier den.'); } };
  felt.oninput = () => { ny = null; inn.textContent = 'Hent spillet'; };
  inn.onclick = () => {
    if (!felt.value.trim()) { msg('Lim inn koden i feltet først.'); felt.focus(); return; } const s = readCode(felt.value); if (!s) { msg('Denne koden virker ikke. Sjekk at du fikk med hele.'); return; }
    if (!ny) { ny = s; inn.textContent = 'Ja, bytt til dette'; msg(`Koden har ${s.mission} av 12 oppdrag og kr ${Math.round(s.kr)}. Spillet på denne telefonen blir erstattet.`); return; }
    G.save = { ...ny, settings: null }; writeSave(); location.reload();
  };
  for (const t of ['keydown', 'keyup']) felt.addEventListener(t, (e) => e.stopPropagation()); // bokstavene skal ikke styre spillet
}

// Åpnet fra hjemskjermen på iPhone regner nettleseren ikke med høyden til statuslinja, og det blir en tom stripe nederst. Da brukes høyden på skjermen.
if (navigator.standalone === true && window.top === window) {
  const les = Object.getOwnPropertyDescriptor(window, 'innerHeight')?.get, hoy = () => { const h = les.call(window), S = Math.max(screen.width, screen.height), d = S - h; return innerWidth < h && d > 0 && d < 100 ? S : h; };
  const sett = () => { const h = hoy(), e = document.documentElement; e.classList.toggle('hel', h !== les.call(window)); e.style.setProperty('--app', h + 'px'); };
  if (les) { Object.defineProperty(window, 'innerHeight', { configurable: true, get: hoy }); sett(); addEventListener('resize', sett); }
}
export const isApp = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
function hjemskjerm() {
  const b = $('full'), app = isApp(); if (window.top !== window) return;
  if (app) { navigator.storage?.persist?.().catch(() => {}); if (!document.documentElement.requestFullscreen || document.fullscreenElement) b.hidden = true; return; }
  if (!document.documentElement.requestFullscreen && 'standalone' in navigator) { b.textContent = 'Legg på hjemskjermen'; b.onclick = () => { b.textContent = 'Trykk Del, så «Legg til på Hjem-skjerm»'; }; } // iPhone har ikke fullskjerm i nettleseren
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); if (!G.touch) return; const q = $('app'); q.hidden = false; q.onclick = () => { q.hidden = true; e.prompt(); }; });
}

function lager() {
  const q = new URLSearchParams(location.search); if (!('serviceWorker' in navigator) || window.top !== window || !isSecureContext || (q.has('manual') && !q.has('sw')) || !(/(^|\.)gudspel\.no$|\.github\.io$/.test(location.hostname) || q.has('sw'))) return;
  const ny = !navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then((r) => { if (ny) setTimeout(() => r.active.postMessage([location.href.split(/[?#]/)[0], ...performance.getEntriesByType('resource').map((e) => e.name)]), 20000); }).catch(() => {});
}
export function initApp(hasSave) { koder(hasSave); hjemskjerm(); lager(); }
