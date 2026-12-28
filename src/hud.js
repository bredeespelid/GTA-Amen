import * as THREE from 'three';
import { I } from './input.js';
import { G, clamp, wrap, writeSave, hellig } from './util.js';
import { MAP, drawMap, route, district, PLACES, groundH, blocked } from './world.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
let map, mini, mctx, bubbles = [], lastD = '', distT = 0, lastCar = null, carT = 0;
export const RANKS = [[0, 'Søndagsskoleelev'], [150, 'Konfirmant'], [400, 'Kirketjener'], [800, 'Kapellan'], [1400, 'Sogneprest'], [2200, 'Prost'], [3500, 'Biskop'], [6000, 'Helgenkandidat']];
export const rank = (p) => RANKS.filter((r) => p >= r[0]).pop()[1];
export const WEAPONS = [{ name: 'Halleluja', icon: '📣', tip: 'Et rop som velsigner alle foran deg' }, { name: 'Vaffelkaster', icon: '🧇', tip: 'Hjerteformet omsorg i 100 km/t' }, { name: 'Dåpskanon', icon: '💦', tip: 'Full neddykking på avstand' }, { name: 'Amen-kanon', icon: '🙏', tip: 'Bringer hele kvartalet til tro' }];
const HELLIG = { name: 'Hellige Amen', icon: '🕊️', tip: 'Godkjent. Av høyeste instans.' }; // nr. 3 etter «Lyset over fjorden»
export const vaapen = (i) => (i === 3 && hellig() ? HELLIG : WEAPONS[i]);
export function initHud() {
  map = drawMap(G.touch ? 2 : 3); mini = $('mini'); mctx = mini.getContext('2d');
  for (let i = 0; i < 8; i++) { const e = document.createElement('div'); e.className = 'bubble'; $('bubbles').append(e); bubbles.push({ e, t: 0 }); }
}
export function popup(text, color = '#fff') { const e = document.createElement('div'); e.textContent = text; e.style.color = color; const box = $('popups'); box.append(e); while (box.children.length > 5) box.firstChild.remove(); setTimeout(() => e.remove(), 2200); }
let toastT; export function toast(title, sub = '', ms = 4200) { $('toast').innerHTML = '<b></b><span></span>'; $('toast').firstChild.textContent = title; $('toast').lastChild.textContent = sub; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }
export function bubble(p, text) { let b = bubbles.find((q) => q.p === p && q.t > 0) || bubbles.reduce((a, q) => (q.t < a.t ? q : a)); b.p = p; b.t = 2.8; p.talk = G.t + 2; b.e.textContent = text; }
export function big(title, sub, cls = '') { const e = $('big'); e.className = cls + ' on'; e.innerHTML = '<h1></h1><p></p>'; e.firstChild.textContent = title; e.lastChild.textContent = sub; }
export const bigOff = () => ($('big').className = '');
export const objective = (t) => { $('objective').textContent = t || ''; };
// next: replikken venter på at spilleren går videre.
export function dialog(who, text, next = false) { G.speaker = text ? who : null; $('next').hidden = !next; $('next').textContent = G.touch ? 'Neste' : 'Neste [E]'; $('dialog').classList.toggle('on', !!text); if (text) { $('dialog').firstElementChild.textContent = who; $('dialog').querySelector('span').textContent = text; } }
export const timer = (s) => { $('timer').textContent = s === null ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; $('timer').classList.toggle('low', s !== null && s < 15); };
// ---------- Knapper som dukker opp når spilleren er nær noe ----------
// prompt('[E] Gå inn') blir én knapp. choose(liste, tittel) gir flere: {label, sub, off, fn}.
// Uten [tast] eller «knapp» foran er det bare et hint, for eksempel «Stopp bilen».
let want = null, shown = '', chosen = null;
export const prompt = (t) => { want = t ? { text: t } : null; };
export const hasPrompt = () => !!want;
// talk: svarene i en samtale vises selv om G.talking er på.
export function choose(list, title = '', talk = false) {
  want = { list, title, talk }; if (chosen === null) return; const o = list.find((q) => q.label === chosen); if (!o) return; chosen = null; if (!o.off) o.fn();
}
function drawPrompt() {
  const e = $('prompt'), sig = !want || (G.talking && !want.talk) ? '' : want.text ? want.text : want.title + want.list.map((o) => `${o.label}|${o.sub}|${o.off}`).join('#'); chosen = null; if (sig === shown) return; shown = sig; e.textContent = ''; e.className = ''; e.dataset.act = ''; if (!sig) return;
  const button = (label, sub, k, fn, off) => { const b = document.createElement('button'), s = document.createElement('span'); s.textContent = label; if (k && !G.touch) { const q = document.createElement('kbd'); q.textContent = k; b.append(q); } b.append(s); if (sub) { const m = document.createElement('small'); m.textContent = sub; b.append(m); } b.disabled = !!off; b.addEventListener('pointerdown', (v) => { v.preventDefault(); fn(); }); e.append(b); };
  if (want.text) {
    const t = want.text, act = /\[F\]|«Bil»|^Gå ut av bilen/.test(t) ? 'enter' : /\[E\]|«Bruk»/.test(t) ? 'use' : null, label = t.replace(/\[\w\]|«Bil»:?|«Bruk»:?/g, '').trim();
    e.dataset.act = act || ''; // står det «Sett deg inn» her, trengs ikke «Bil»-knappen i tillegg
    if (act) button(label[0].toUpperCase() + label.slice(1), '', act === 'use' ? 'E' : 'F', () => I.hit.add(act)); else { e.className = 'hint'; e.textContent = label; } return;
  }
  if (want.title) { const h = document.createElement('p'); h.textContent = want.title; e.append(h); } want.list.forEach((o, i) => button(o.label, o.sub, i + 1, () => { chosen = o.label; }, o.off));
}
// Talltastene velger blant knappene, og bytter ikke nådegave så lenge de er framme.
addEventListener('keydown', (e) => { const n = /^Digit([1-9])$/.exec(e.code); if (!n || G.mode !== 'play' || !want?.list) return; e.stopImmediatePropagation(); const o = want.list[n[1] - 1]; if (o && !e.repeat) chosen = o.label; }, true);

const v = new THREE.Vector3(), set = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
export function updateHud(dt) {
  drawPrompt(); document.body.classList.toggle('nearcar', !!G.nearCar && !G.car && !G.inside && $('prompt').dataset.act !== 'enter'); set('carbtn', G.car ? 'Gå ut' : 'Bil');
  const s = G.save, f = G.focus, n = Math.floor(G.sin); set('kr', `kr ${s.kr.toLocaleString('nb-NO')}`); set('points', `${s.points.toLocaleString('nb-NO')} nåde`); set('rank', rank(s.points));
  const now = G.clock ?? G.hour, h = Math.floor(now), m = Math.floor((now % 1) * 60); set('clock', `${G.date ? G.date + ' ' : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  const st = $('sins'); if (st.dataset.n !== String(n) || G.evading !== st.evading) { st.dataset.n = n; st.evading = G.evading; st.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}">✝</i>`).join(''); st.className = n ? (G.evading ? 'show evade' : 'show') : ''; }
  $('hp').style.width = G.hp + '%'; $('armor').style.width = (s.armor || 0) + '%'; $('armor').parentNode.hidden = !(s.armor > 0); $('hp').classList.toggle('low', G.hp < 30);
  const w = vaapen(G.weapon); set('wicon', w.icon); set('wname', w.name); set('wammo', G.weapon === 1 ? `${s.waffles} vafler` : G.weapon === 2 ? `${Math.round(G.water100)} % vann` : G.weapon === 3 && !hellig() ? `${s.booms} amen` : '∞');
  const c = G.car; $('speed').classList.toggle('on', !!c); if (c) { set('kmh', String(Math.round(Math.hypot(c.vx, c.vz) * 3.6))); $('chp').style.width = clamp(c.hp, 0, 100) + '%'; $('nit').style.width = Math.round((G.nitro ?? 1) * 100) + '%'; $('speed').classList.toggle('nitro', !!c.nitro); } document.body.classList.toggle('driving', !!c);
  arrive(); distT -= dt; const d = G.inside ? G.inside.name : district(f.x, f.z); if (d !== lastD) { lastD = d; set('district', d); distT = 4; } $('district').classList.toggle('on', distT > 0 && !$('phone').classList.contains('on') && !$('objective').textContent);
  carT -= dt; if (c !== lastCar) { lastCar = c; if (c) { set('carname', c.T.name); carT = 3.5; } } $('carname').classList.toggle('on', carT > 0 && !!c);
  for (const b of bubbles) { b.t -= dt; const p = b.p; let on = b.t > 0 && p && !p.gone; if (on) { v.set(p.x, p.y + 2.25, p.z).project(G.camera); on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.hypot(p.x - f.x, p.z - f.z) < 45; if (on) b.e.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`; } b.e.style.opacity = on ? 1 : 0; }
  drawMini();
}
// ---------- Eget merke på kartet ----------
// Grønt og formet som en nål, så det ikke forveksles med de runde, rosa oppdragsmarkørene. Lagres med spillet.
export const PIN = '#8dff3a';
const dry = (x, z) => groundH(x, z) > -0.4 && !blocked(x, z);
export function setPin(p) {
  if (!p) { delete G.save.pin; writeSave(); sfx('ui'); return true; } let q = null; // traff man et hus eller vannet, flyttes merket til nærmeste sted man kan stå
  for (let r = 0; r <= 48 && !q; r += 3) for (let i = 0; i < (r ? 16 : 1) && !q; i++) { const x = p.x + Math.sin(i * 0.3927) * r, z = p.z + Math.cos(i * 0.3927) * r; if (dry(x, z)) q = { x, z }; }
  if (!q) { sfx('fail'); return false; } G.save.pin = { x: Math.round(q.x * 10) / 10, z: Math.round(q.z * 10) / 10, name: p.name || '' }; writeSave(); sfx('coin'); return true;
}
function arrive() { const p = G.save.pin; if (!p || G.inside || G.over || G.mode !== 'play' || Math.hypot(p.x - G.focus.x, p.z - G.focus.z) > 9) return; popup(p.name ? `Framme: ${p.name}` : 'Framme ved merket ditt', PIN); setPin(null); }
const pinShape = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - r * 0.5, y - r * 0.9, x - r, y - r * 1.2, x - r, y - r * 1.8); g.arc(x, y - r * 1.8, r, Math.PI, 0); g.bezierCurveTo(x + r, y - r * 1.2, x + r * 0.5, y - r * 0.9, x, y); g.closePath(); g.fillStyle = PIN; g.fill(); g.strokeStyle = '#12230a'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(x, y - r * 1.8, r * 0.38, 0, 7); g.fillStyle = '#12230a'; g.fill(); };
export const SIDE = []; // sideaktiviteter: { x, z, icon, color, name, når }
const åpne = () => SIDE.filter((s) => !s.når || s.når());
const blips = () => {
  const L = []; for (const c of G.cars) if (c.driver === 'verge') L.push([c, Math.floor(G.t * 5) % 2 ? '#c58bff' : '#fff', 5]); else if (c.driver === 'mammon') L.push([c, '#ffd23f', 7]); else if (c.driver === 'racer') L.push([c, '#4fd8c4', 6]);
  for (const p of G.people) if (p.kind === 'verge' && !p.blessed) L.push([p, '#c58bff', 3.5]); return L;
};
const tegnIkon = (g, x, y, t, r, bg) => { g.save(); g.translate(x, y); g.shadowColor = 'rgba(8,10,24,.55)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.beginPath(); g.arc(0, 0, r + 1.8, 0, 7); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = bg; g.fill(); g.fillStyle = '#fff'; g.font = `700 ${r * 1.3}px "Barlow Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 1); g.restore(); };
// Ikonene tegnes én gang og kopieres siden. Uskarp skygge er tregt på telefon, og minikartet tegnes hele tiden.
const ikoner = new Map(), icon = (g, x, y, t, r, bg) => { const m = g.getTransform(), s = Math.max(1, Math.hypot(m.a, m.b)), id = t + '|' + r + '|' + bg + '|' + s.toFixed(2) + document.fonts.check('700 12px "Barlow Condensed"'); let c = ikoner.get(id); const R = r + 11; if (!c) { if (ikoner.size > 250) ikoner.clear(); c = document.createElement('canvas'); c.width = c.height = Math.ceil(R * 2 * s); const q = c.getContext('2d'); q.scale(s, s); tegnIkon(q, R, R, t, r, bg); ikoner.set(id, c); } g.drawImage(c, x - R, y - R, c.width / s, c.height / s); };
// En rute på kartet: mørk kant under, så fargen synes mot de lyse gatene
const strek = (g, P, c, w) => { g.lineJoin = g.lineCap = 'round'; for (const [f, b] of [['rgba(20,12,34,.75)', w * 1.55], [c, w]]) { g.strokeStyle = f; g.lineWidth = b; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); } };
const STROK = [['NÅDEVIK SENTRUM', 0, 72], ['VESTRE NÅDEVIK', -216, 0], ['MAMMONLØKKA', 216, 0], ['BEDEHUSÅSEN', 0, -216], ['BRYGGEN', -216, 252], ['STAVØYA', 0, -566], ['NÅDEFJORDEN', -190, -400]];
const FIX = [['church', '✝', '#d8336f'], ['confess', '!', '#8a4bd8'], ['gas', 'N', '#d02a2a'], ['bonnpris', 'B', '#b58a00'], ['remi', 'R', '#123a8c'], ['nadesen', 'K', '#1f5f9e'], ['bedehus', 'A', '#4f7a3a'], ['klaer', 'F', '#1f4a35'], ['bil', 'D', '#14161c'], ['bibliotek', '📖', '#6a4bc4']];
// Skriftestolen står rett ved kirken, og vises bare når man har noe å skrifte
const faste = () => FIX.filter(([k]) => k !== 'confess' || G.sin > 0.05);
const mine = () => G.cars.filter((c) => c.mine && c !== G.car); // egne biler som står ute i byen
function drawMini() {
  const g = mctx, W = mini.width, H = mini.height, f = G.inside ? { ...G.inside.out, h: G.player.h } : G.focus, sp = G.car ? Math.abs(G.car.f || 0) : 0, z = (G.miniZ = (G.miniZ || 2) + ((2.1 - clamp(sp / 40, 0, 1) * 0.9) - (G.miniZ || 2)) * 0.05), cx = W / 2, cy = H * 0.62, yaw = G.cam.yaw;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#163e62'; g.fillRect(0, 0, W, H); g.translate(cx, cy); g.rotate(yaw + Math.PI); g.scale(z, z); g.translate(-f.x, -f.z); g.imageSmoothingQuality = 'high'; g.drawImage(map, MAP.x0, MAP.z0, MAP.w, MAP.h); if (G.night > 0.02) { g.fillStyle = `rgba(22,18,58,${0.34 * G.night})`; g.fillRect(MAP.x0, MAP.z0, MAP.w, MAP.h); }
  const line = (T, c, w) => { strek(g, route(f, T), c, w / z); }, pin = G.save.pin; if (pin) line(pin, PIN, G.target ? 11 : 6.5); // bredere enn oppdragsruta, så begge synes der de følger samme vei
  const T = G.target; if (T) { strek(g, route(f, T), T.color || '#ff5db1', 6.5 / z); }
  g.setTransform(1, 0, 0, 1, 0, 0); const a = yaw + Math.PI, co = Math.cos(a), si = Math.sin(a), at = (p, edge) => { let x = (p.x - f.x) * z, y = (p.z - f.z) * z; [x, y] = [x * co - y * si, x * si + y * co]; x += cx; y += cy; if (edge) { x = clamp(x, 12, W - 12); y = clamp(y, 12, H - 12); } else if (x < 0 || y < 0 || x > W || y > H) return null; return [x, y]; };
  for (const [k, t, c] of faste()) { const q = at(PLACES[k]); if (q) icon(g, ...q, t, 9, c); }
  for (const s of åpne()) { const q = at(s); if (q) icon(g, ...q, s.icon, 10, s.color); } for (const c of mine()) { const q = at(c); if (q) icon(g, ...q, '🚗', 8, '#2a8cff'); }
  for (const m of G.markers) { const q = at(m, m === T); if (q) { g.beginPath(); g.arc(...q, 7, 0, 7); g.fillStyle = m.color || '#ff5db1'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); } }
  if (T && !G.markers.includes(T)) { const q = at(T, true); g.beginPath(); g.arc(...q, 7, 0, 7); g.fillStyle = T.color || '#ff5db1'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
  if (pin) { const q = at(pin, true); q[1] = Math.max(q[1], 26); pinShape(g, ...q, 8); }
  for (const [p, c, r] of blips()) { const q = at(p); if (q) { g.beginPath(); g.arc(...q, r, 0, 7); g.fillStyle = c; g.fill(); } }
  const n = at({ x: f.x, z: f.z - 9999 }, true); g.font = '700 17px "Barlow Condensed"'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('N', n[0], n[1] + 5);
  g.translate(cx, cy); g.rotate(-wrap(f.h - yaw)); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke();
}
// Pausekartet starter på spilleren og kan dras med mus eller finger. Zoom: to fingre, hjulet, + og −. Zoomen huskes til neste gang.
const me = () => (G.inside ? G.inside.out : G.focus);
const view = { x: 0, z: 0, s: 0 }, ZMIN = 0.35, ZMAX = 4;
// Punktet under fingrene eller pekeren blir stående mens kartet vokser. Uten punkt: midten.
function zoom(cv, f, cx, cy) {
  const r = cv.getBoundingClientRect(), dx = cx === undefined ? 0 : cx - r.left - r.width / 2, dy = cy === undefined ? 0 : cy - r.top - r.height / 2, s = clamp(view.s * f, ZMIN, ZMAX);
  view.x += dx / view.s - dx / s; view.z += dy / view.s - dy / s; view.s = s; drawBigMap(cv);
}
export function initBigMap(cv) {
  const F = new Map(); let moved = 0; cv.style.touchAction = 'none';
  const slipp = (e) => { if (F.size > 1) moved = 99; F.delete(e.pointerId); };
  cv.addEventListener('pointerdown', (e) => { if (!F.size) moved = 0; F.set(e.pointerId, [e.clientX, e.clientY]); if (F.size > 1) moved = 99; try { cv.setPointerCapture(e.pointerId); } catch { /* fingeren er alt løftet */ } });
  cv.addEventListener('pointermove', (e) => {
    const f = F.get(e.pointerId); if (!f) return; const [a, b] = F.values(), dx = e.clientX - f[0], dy = e.clientY - f[1], n = Math.min(F.size, 2); if (n > 1 && f !== a && f !== b) return;
    moved += Math.hypot(dx, dy); if (moved < 7) return; const før = n > 1 ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; f[0] = e.clientX; f[1] = e.clientY; view.x -= dx / n / view.s; view.z -= dy / n / view.s;
    if (n > 1) zoom(cv, Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(før, 10), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); else drawBigMap(cv);
  });
  cv.addEventListener('pointerup', (e) => { if (F.size === 1 && F.has(e.pointerId) && moved < 7) tapMap(cv, e); slipp(e); }); cv.addEventListener('pointercancel', slipp);
  $('unpin').onclick = () => { setPin(null); drawBigMap(cv); }; $('zinn').onclick = () => zoom(cv, 1.5); $('zut').onclick = () => zoom(cv, 1 / 1.5); $('zmeg').onclick = () => { view.x = me().x; view.z = me().z; drawBigMap(cv); };
  cv.addEventListener('wheel', (e) => zoom(cv, e.deltaY > 0 ? 0.87 : 1.15, e.clientX, e.clientY), { passive: true });
  addEventListener('keydown', (e) => { if (G.mode === 'pause' && cv.offsetParent && !e.ctrlKey && !e.metaKey && '+-'.includes(e.key)) zoom(cv, e.key === '+' ? 1.3 : 1 / 1.3); });
}
// Ikoner som ligger oppå hverandre, skyves fra hverandre til alle synes. En strek viser hvor stedet egentlig er.
function spre(I) {
  for (let n = 0; n < 40; n++) { let rørt = false; for (let i = 0; i < I.length; i++) for (let j = 0; j < i; j++) { const a = I[i], b = I[j], m = a.r + b.r + 4; let dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d >= m) continue; if (d < 0.5) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; } const u = (m - Math.min(d, m)) / d, k = a.fast ? 0 : b.fast ? 1 : 0.5; a.x += dx * u * k; a.y += dy * u * k; if (!b.fast) { b.x -= dx * u * (1 - k); b.y -= dy * u * (1 - k); } rørt = true; } if (!rørt) break; }
  return I;
}
// Et trykk setter merket. Treffer man et ikon eller et navn, festes det dit, og et trykk på merket fjerner det.
function tapMap(cv, e) {
  const r = cv.getBoundingClientRect(), s = view.s, x = e.clientX - r.left, y = e.clientY - r.top, W = r.width, H = r.height, at = (p) => [W / 2 + (p.x - view.x) * s, H / 2 + (p.z - view.z) * s], p = G.save.pin;
  if (p) { const [a, b] = at(p); if (Math.abs(x - a) < 16 && y < b + 10 && y > b - 36) { setPin(null); drawBigMap(cv); return; } }
  let hit = null, m = 20; for (const q of cv.ikoner || []) { const d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; hit = q.p; } } if (!hit) m = 18; if (!hit) for (const q of [...PLACED(), ...G.markers.filter((k) => k.name)]) { const [a, b] = at(q), d = Math.hypot(a - x, b - y); if (d < m) { m = d; hit = q; } } if (!hit) { const l = cv.labels?.find(({ b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3]); if (l) hit = [...PLACED(), ...åpne()].find((q) => q.name === l.name); }
  const ok = setPin(hit || { x: (x - W / 2) / s + view.x, z: (y - H / 2) / s + view.z }); drawBigMap(cv); if (!ok) $('pinhint').textContent = 'Der er det bare vann. Velg et sted på land.';
}
const PLACED = () => Object.values(PLACES).filter((p) => p.name);
export function drawBigMap(cv, reset) {
  const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2), W = r.width, H = r.height; if (reset) { view.x = me().x; view.z = me().z; view.s ||= Math.max(1.4, W / 700); }
  { const inn = (v, a, l, h) => (h * 2 >= l - 120 ? a + l / 2 : clamp(v, a + h + 60, a + l - h - 60)); view.x = inn(view.x, MAP.x0, MAP.w, W / 2 / view.s); view.z = inn(view.z, MAP.z0, MAP.h, H / 2 / view.s); } if (cv.width !== Math.round(W * dpr)) cv.width = Math.round(W * dpr); if (cv.height !== Math.round(H * dpr)) cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'), s = view.s, at = (p) => [W / 2 + (p.x - view.x) * s, H / 2 + (p.z - view.z) * s]; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#163e62'; g.fillRect(0, 0, W, H); g.drawImage(map, ...at({ x: MAP.x0, z: MAP.z0 }), MAP.w * s, MAP.h * s);
  const pin = G.save.pin, path = (T, c, w) => strek(g, route(me(), T).map((p) => at({ x: p[0], z: p[1] })), c, w);
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(clamp(17 * s, 13, 30))}px "Barlow Condensed"`; g.letterSpacing = `${Math.round(clamp(5 * s, 3, 9))}px`; g.lineWidth = 4; g.strokeStyle = 'rgba(16,22,38,.35)'; g.fillStyle = 'rgba(255,255,255,.72)'; if (s > 0.95) for (const [n, x, z] of STROK) { const q = at({ x, z }); g.strokeText(n, ...q); g.fillText(n, ...q); } g.restore(); if (pin) path(pin, PIN, G.target ? 10 : 5);
  $('unpin').hidden = !pin; $('pinhint').textContent = pin ? `${pin.name || 'Merket ditt'}: ${Math.round(route(me(), pin).reduce((n, p, i, a) => n + (i ? Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0), 0) / 10) * 10} m` : 'Trykk på kartet for å merke et sted du vil til';
  const T = G.target; if (T) path(T, '#ff5db1', 5);
  const spots = åpne().filter((p) => !p.minor || s > 1.15), ute = (p) => { const [x, y] = at(p); return x > -20 && y > -20 && x < W + 20 && y < H + 20; }, [mx, my] = at(me());
  const I = [[me(), 13], ...faste().map(([k, t, c]) => [PLACES[k], 10, t, c]), ...spots.map((p) => [p, p.minor ? 9 : 12, p.icon, p.color]), ...mine().map((c) => [c, 9, '🚗', '#2a8cff'])].filter(([p], i) => !i || ute(p)).map(([p, r, t, c]) => { const [x, y] = at(p); return { p, r, t, c, x, y, x0: x, y0: y }; }); I[0].fast = true; spre(I); cv.ikoner = I.slice(1);
  for (const q of cv.ikoner) if (Math.hypot(q.x - q.x0, q.y - q.y0) > 7) { strek(g, [[q.x0, q.y0], [q.x, q.y]], q.c, 2.5); g.beginPath(); g.arc(q.x0, q.y0, 3.5, 0, 7); g.fillStyle = q.c; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
  for (const q of cv.ikoner) icon(g, q.x, q.y, q.t, q.r, q.c); g.font = `700 ${W < 520 ? 15 : 16}px "Barlow Condensed"`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3;
  const vist = new Map(cv.ikoner.map((q) => [q.p, [q.x, q.y]])), names = [PLACES.church, ...spots, ...(s < 0.7 ? ['stave'] : ['stave', 'park', 'mammon', 'gas', 'ark', 'bibliotek', 'bedehus', 'bonnpris', 'remi', 'nadesen', 'klaer', 'bil', 'kana', 'aldershjem', 'beach', 'jump']).map((k) => PLACES[k])], dots = [[mx, my], ...cv.ikoner.map((q) => [q.x, q.y])];
  const used = dots.map(([x, y]) => [x - 11, y - 11, x + 11, y + 11]); cv.labels = []; // navnene flytter seg så de ikke dekker hverandre eller ikonene
  for (const p of names) {
    const [x, y] = vist.get(p) || at(p), w = g.measureText(p.name).width / 2 + 3; if (x < 0 || x > W || y < 0 || y > H) continue;
    for (const [dx, dy] of [[0, -15], [0, 27], [w + 13, 6], [-w - 13, 6], [0, -33], [0, 45], [w + 13, -14], [-w - 13, -14], [w + 13, 26], [-w - 13, 26], [0, 63], [0, -51], [w + 40, 6], [-w - 40, 6], [w + 40, 26], [w + 40, -14]]) {
      const cx = clamp(x + dx, w + 4, Math.max(w + 4, W - w - 4)), cy = clamp(y + dy, 19, H - 9), b = [cx - w, cy - 15, cx + w, cy + 5]; if (used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue;
      used.push(b); cv.labels.push({ name: p.name, b }); g.strokeText(p.name, cx, cy); g.fillText(p.name, cx, cy); break;
    }
  }
  for (const m of G.markers) if (m.name && m !== T) { g.beginPath(); g.arc(...at(m), 8, 0, 7); g.fillStyle = '#ff5db1'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
  if (T) { g.beginPath(); g.arc(...at(T), 8, 0, 7); g.fillStyle = '#ff5db1'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
  if (pin) pinShape(g, ...at(pin), 11);
  g.translate(...at(me())); g.rotate(Math.PI - G.focus.h); g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 6); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke();
}
