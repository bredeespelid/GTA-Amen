// Fisking fra Arkebrygga. Kast, vent, rykk, sveiv, og se hvem som kommer opp.
import * as THREE from 'three';
import { G, clamp, lerp, rand, pick, writeSave } from './util.js';
import { I, tap } from './input.js';
import { Geo, signTex, puff } from './gfx.js';
import { groundH, PLACES, WATER } from './world.js';
import { makePerson, removePerson, randomLook, addPoints } from './people.js';
import { bubble, popup, toast } from './hud.js';
import { sfx } from './audio.js';
import { $, addSpot, board, nok, offer, runSide, seat } from './side.js';

const X = PLACES.ark.x - 4.2, Z = 346;
// kg: [minst, størst], w: hvor vanlig, far: hvor langt ut den holder til, pull: hvor hardt den drar
export const FISH = [
  { id: 'preke', name: 'Preketorsk', text: 'Sier ingenting, men det føles som du har hørt det før.', kg: [1, 9], kr: 14, w: 10, pull: 0.9, c: 0x9a8f5a, k: 'krage' },
  { id: 'konf', name: 'Konfirmakrell', text: 'Ung, kjapp og mest opptatt av gavene.', kg: [0.3, 1.4], kr: 8, w: 12, pull: 1.05, c: 0x3f7f9a, k: 'striper' },
  { id: 'sild', name: 'Smågruppesild', text: 'Kommer aldri alene. Har med kake.', kg: [0.1, 0.4], kr: 6, w: 11, pull: 0.6, c: 0x9fb4c4 },
  { id: 'sei', name: 'Kollektsei', text: 'Sei noe pent om kollekten, da.', kg: [0.8, 7], kr: 10, w: 10, pull: 0.85, c: 0x4a5f5a },
  { id: 'uer', name: 'Angrende uer', text: 'Knallrød i hele ansiktet. Hva har den gjort?', kg: [0.5, 4], kr: 13, w: 7, pull: 0.8, c: 0xe0482f },
  { id: 'laks', name: 'Salmelaks', text: 'Svømmer motstrøms gjennom alle sju versene.', kg: [2, 15], kr: 24, w: 6, far: 0.3, pull: 1.25, c: 0xe59a86, k: 'noter' },
  { id: 'steinbit', name: 'Smilende steinbit', text: 'Tannlegen gråt av glede.', kg: [2, 12], kr: 18, w: 5, far: 0.25, pull: 1.1, c: 0x5f6f86, k: 'tenner' },
  { id: 'flabb', name: 'Kantor Breiflabb', text: 'Stor munn, dyp bass og ingen mikrofon.', kg: [3, 28], kr: 28, w: 4, far: 0.45, pull: 1.2, c: 0x7a5a3c, k: 'tenner' },
  { id: 'kveite', name: 'Helligkveite', text: 'Ble kalt hellig fisk i gamle dager. Nevner det ofte.', kg: [8, 95], kr: 45, w: 2.5, far: 0.62, pull: 1.45, c: 0x6a6f52, k: 'glorie' },
  { id: 'mynt', name: 'Torsk med mynt i munnen', text: 'Se Matteus 17,27. Den betaler for seg.', kg: [2, 6], kr: 60, w: 1.6, far: 0.4, pull: 1, c: 0xb8a24a, k: 'mynt' },
  { id: 'stovel', name: 'Venstre støvel', text: 'Størrelse 43. Noen i Nådevik hinker.', kg: [0.8, 1.6], kr: 3, w: 4.5, pull: 0.35, e: '🥾', c: 0x5a3a22 },
  { id: 'post', name: 'Flaskepost fra Arken', text: '«Vi har to av alt, men bare én do. Hilsen Noah.»', kg: [0.5, 0.9], kr: 12, w: 3, pull: 0.35, e: '🍾', c: 0x3f7a4a },
  { id: 'and', name: 'Badeand', text: 'Rakk ikke Arken. Klarte seg helt fint.', kg: [0.1, 0.2], kr: 7, w: 3, pull: 0.3, e: '🦆', c: 0xffd23f },
  { id: 'turist', name: 'En badende turist', text: '«Menneskefiskere! Endelig! Har dere plass i koret?»', kg: [54, 104], kr: 20, w: 2.6, far: 0.2, pull: 1, e: '🤿', c: 0xe3ab82 },
  { id: 'hval', name: 'Den hvalen', text: '«Unnskyld, er Jonas her? Vi skiltes litt brått.» Den ble sluppet fri.', kg: [900, 4200], kr: 90, w: 0.8, far: 0.8, pull: 1.5, e: '🐋', c: 0x33475f },
];
export const fishing = { FISH, get state() { return S; }, force: null, spot: null };
let S = null, down = false, gear = null;
const kilo = (k) => `${k.toLocaleString('nb-NO', { maximumFractionDigits: k < 1 ? 2 : k < 100 ? 1 : 0 })} kg`;
const held = () => I.fire || I.hand || down;

// ---------- Tegning ----------
function draw(cv, f) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, c = `#${f.c.toString(16).padStart(6, '0')}`; g.clearRect(0, 0, W, H); if (f.e) { g.font = `${H * 0.72}px "Barlow Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(f.e, W / 2, H * 0.55); return; }
  const fat = clamp(0.2 + f.kg[1] / 160, 0.2, 0.34) * H, x = W * 0.46, y = H * 0.55; g.fillStyle = c; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x + W * 0.24, y); g.lineTo(W * 0.95, y - H * 0.25); g.lineTo(W * 0.88, y); g.lineTo(W * 0.95, y + H * 0.25); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - W * 0.05, y - fat * 0.8); g.quadraticCurveTo(x + W * 0.1, y - fat * 2, x + W * 0.2, y - fat * 0.4); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(x, y, W * 0.36, fat, 0, 0, 7); g.fill(); g.stroke(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(x, y + fat * 0.95, W * 0.34, fat * 0.75, 0, 0, 7); g.fill(); if (f.k === 'striper') { g.strokeStyle = 'rgba(10,30,50,.6)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(x - W * 0.12 + i * W * 0.05, y - fat); g.lineTo(x - W * 0.09 + i * W * 0.05, y - fat * 0.1); g.stroke(); } } g.restore();
  const ex = x - W * 0.23, ey = y - fat * 0.25; g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, H * 0.075, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(ex - 1, ey, H * 0.038, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(x - W * 0.31, y + fat * 0.05, H * 0.1, 0.2, 1.5); g.stroke();
  if (f.k === 'krage') { g.fillStyle = '#fff'; g.strokeStyle = '#aaa'; g.beginPath(); g.ellipse(x - W * 0.14, y, W * 0.035, fat * 1.02, 0, 0, 7); g.fill(); g.stroke(); } if (f.k === 'glorie') { g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.beginPath(); g.ellipse(ex, y - fat - H * 0.09, W * 0.1, H * 0.05, 0, 0, 7); g.stroke(); } if (f.k === 'mynt') { g.fillStyle = '#ffd23f'; g.strokeStyle = '#a87a00'; g.beginPath(); g.arc(x - W * 0.36, y + fat * 0.3, H * 0.09, 0, 7); g.fill(); g.stroke(); }
  if (f.k === 'noter') { g.fillStyle = '#ffe08a'; g.font = `${H * 0.3}px "Barlow Condensed"`; g.fillText('♪', W * 0.04, H * 0.34); g.fillText('♫', W * 0.17, H * 0.24); } if (f.k === 'tenner') { g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x - W * 0.34 + i * W * 0.03, y + fat * 0.32); g.lineTo(x - W * 0.325 + i * W * 0.03, y + fat * 0.62); g.lineTo(x - W * 0.31 + i * W * 0.03, y + fat * 0.32); g.fill(); } }
}

// ---------- Plassen på brygga ----------
export function initFishing() {
  const g = new Geo(), y = 0.2, sx = PLACES.ark.x + 4.3; g.box(X + 0.2, y, Z + 2.1, 0.5, 0.45, 0.8, 0x2f6e8a); g.box(X + 0.2, y + 0.45, Z + 2.1, 0.54, 0.06, 0.84, 0xf2f2f2); g.cyl(X + 0.3, y, Z + 1.2, 0.17, 0.22, 0.4, 10, 0xd8336f); for (let i = 0; i < 4; i++) g.cyl(X - 0.3 + i * 0.05, y, Z - 1.7 - i * 0.28, 0.02, 0.012, 2.3, 5, [0xd8a93a, 0xc0392b, 0x2d6a8f, 0x4f7f4a][i]); g.box(X - 0.22, y + 0.9, Z - 2.1, 0.08, 0.08, 1.2, 0x6b4a2c); g.box(X - 0.22, y, Z - 2.65, 0.08, 1, 0.08, 0x6b4a2c); g.box(X - 0.22, y, Z - 1.55, 0.08, 1, 0.08, 0x6b4a2c);
  for (const s of [-1, 1]) g.box(sx, y, Z - 6 + s * 1.3, 0.1, 2.3, 0.1, 0x5a3519); G.scene.add(g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }))); const sign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.9), new THREE.MeshBasicMaterial({ map: signTex('MENNESKEFISKERNE', 'Lån stang. Lever tilbake fisken, eller spis den.', '#17405a', '#ffe9c9', 1024, 307), side: THREE.DoubleSide })); sign.position.set(sx - 0.07, y + 1.8, Z - 6); sign.rotation.y = -Math.PI / 2; G.scene.add(sign);
  fishing.spot = addSpot({ x: X + 0.7, z: Z, r: 2.2, icon: '🎣', color: '#2a62b8', name: 'Fisking', title: '', menu: () => [{ label: 'Fisk fra brygga', fn: open }, { label: 'Fangstbok', sub: `${Object.keys(log()).length}/${FISH.length}`, fn: book }] });
  const b = $('fbtn'); b.onpointerdown = (e) => { e.preventDefault(); down = true; try { b.setPointerCapture(e.pointerId); } catch { /* syntetisk trykk */ } }; for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(v, () => (down = false)); addEventListener('blur', () => (down = false));
}
const log = () => G.save.side.fish;
function open() {
  const n = Object.keys(log()).length; offer({ name: 'Fisking fra brygga', sub: 'Ingen stress. Fisken har heller ikke dårlig tid.', desc: `Lån en stang av Menneskefiskerne. ${G.touch ? 'Hold inne knappen' : 'Hold inne mellomrom eller museknappen'} for å kaste. Når duppen går under, trykk fort. Sveiv ved å holde inne, og slipp når snøret strammer seg.`, reward: `3–90 kr per fangst. Fangstbok: ${n} av ${FISH.length} arter${n < FISH.length ? '. Full bok gir 300 kr' : ', komplett!'}`, yes: start });
}
export function book() { const L = log(), n = Object.keys(L).length; board({ title: 'Fangstbok', sub: `${n} av ${FISH.length} arter. Lengre kast gir større fisk.`, rows: FISH.map((f) => (L[f.id] ? [f.name, f.text, `${L[f.id].n} stk, størst ${kilo(L[f.id].max)}`] : ['???', f.far > 0.5 ? 'Holder til langt ute' : 'Ikke møtt ennå', '', true])), close: 'Lukk' }); }
function start() {
  S = { phase: 'klar', n: 0, kr: 0, pull: 0, dist: 0, power: 0, bob: null, folk: [] }; const me = S;
  runSide('Fisking', play(), { stop() { me.folk.forEach(removePerson); if (gear) { G.scene.remove(gear.g); gear.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); gear = null; } down = false; S = null; }, done() {}, fail(why) { toast('Stanga er levert', `${why === 'Avbrutt' ? '' : `${why}. `}${me.n ? `${me.n} fangst${me.n > 1 ? 'er' : ''}, ${nok(me.kr)}` : 'Ingen fangst, men fin utsikt'}`, 3500); writeSave(); } });
}

// ---------- Stang, snøre og dupp ----------
function rig() {
  const g = new THREE.Group(), mk = (geo, c) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c })); g.add(m); return m; }, rod = mk(new THREE.CylinderGeometry(0.008, 0.026, 2.7, 6).translate(0, 1.35, 0), 0xd8a93a), bob = mk(new THREE.SphereGeometry(0.16, 12, 8), 0xff3b30), cap = mk(new THREE.SphereGeometry(0.115, 10, 8), 0xffffff); cap.position.y = 0.12; bob.add(cap);
  const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })); line.frustumCulled = false; g.add(line);
  const fish = new THREE.Group(), fm = new THREE.MeshLambertMaterial({ color: 0xffffff }), b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10).scale(1, 0.42, 0.24), fm), t = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 4).rotateZ(Math.PI / 2).scale(1, 1, 0.3), fm); t.position.x = 0.58; fish.add(b, t); fish.visible = false; g.add(fish); G.scene.add(g); gear = { g, rod, bob, line, fish, fm };
}
const Y = new THREE.Vector3(0, 1, 0), tip = new THREE.Vector3(), dir = new THREE.Vector3();
function pose() { // stanga følger spenningen, og snøret henger mellom tuppen og duppen
  const p = G.player, bend = S.phase === 'sveiv' ? 0.25 + S.pull * 0.55 : S.phase === 'lade' ? -0.9 * S.power : S.phase === 'fly' ? 0.75 : 0.42; p.aim = 0.3; p.aimBoth = true; p.aimPitch = S.phase === 'lade' ? -0.7 * S.power : -0.1;
  const s = Math.sin(p.h), c = Math.cos(p.h), sh = S.phase === 'sveiv' ? Math.sin(G.t * 40) * 0.02 * S.pull : 0; dir.set(s * Math.sin(bend + 0.35) + sh, Math.cos(bend + 0.35), c * Math.sin(bend + 0.35)).normalize(); gear.rod.position.set(p.x + s * 0.62 - c * 0.18, p.y + 1.3, p.z + c * 0.62 + s * 0.18); gear.rod.quaternion.setFromUnitVectors(Y, dir); tip.copy(gear.rod.position).addScaledVector(dir, 2.7);
  const b = S.bob || { x: tip.x, y: tip.y - 0.7, z: tip.z }; gear.bob.position.set(b.x, b.y + 0.08, b.z); gear.bob.scale.setScalar(S.bob && S.phase !== 'land' ? 0.8 + Math.hypot(b.x - p.x, b.z - p.z) / 11 : 0.6); const a = gear.line.geometry.attributes.position, sag = S.phase === 'sveiv' ? (1 - S.pull) * 0.8 : S.phase === 'vent' ? 1.1 : 0.1; for (let i = 0; i < 12; i++) { const t = i / 11; a.setXYZ(i, lerp(tip.x, b.x, t), Math.max(lerp(tip.y, b.y, t) - Math.sin(t * Math.PI) * sag, i < 11 ? WATER + 0.02 : -9), lerp(tip.z, b.z, t)); } a.needsUpdate = true;
}
function view() { const c = G.camera, tall = innerHeight > innerWidth, far = S?.phase === 'sveiv' || S?.phase === 'vent' ? 1 : 0; view.k = lerp(view.k ?? 0, far, 0.04); c.position.set(X + 4.3 - view.k * 0.6, 2.7, Z + 1.9); c.lookAt(X - 8, lerp(0.7, 0.1, view.k), Z - (tall ? 1.4 : 2.2)); if (c.fov !== 56) { c.fov = 56; c.updateProjectionMatrix(); } G.cam.yaw = -Math.PI / 2; }
const msg = (t, cls = '') => { const e = $('fmsg'); if (e.textContent !== t) e.textContent = t; e.className = cls; }, btn = (t) => { $('fbtn').textContent = t; };
const ring = (n = 8, v = 1.6) => { const b = S.bob; for (let i = 0; i < n; i++) puff(b.x, WATER + 0.05, b.z, { color: 0xe6f7ff, vy: v * 1.3, spread: v * 1.4, g: 8, life: 0.7, size: 0.12 + v * 0.05, size1: 0.05, alpha: 0.9 }); };

// ---------- Selve fiskingen ----------
function choose(far) { if (fishing.force) return FISH.find((f) => f.id === fishing.force); const L = FISH.filter((f) => (f.far || 0) <= far), w = (f) => f.w * (f.far ? 1.5 : 1); let r = Math.random() * L.reduce((s, f) => s + w(f), 0); return L.find((f) => (r -= w(f)) <= 0) || L[0]; }
function* play() {
  seat({ x: X, z: Z, y: groundH(X, Z), h: -Math.PI / 2, pal: { x: X + 0.5, z: Z - 1.1, h: -Math.PI / 2 + 0.3 } }, view); $('fishing').hidden = false; $('fcatch').classList.remove('on'); $('fmeter').hidden = true; $('fdist').textContent = ''; view.k = 0; rig(); let was = true; const K = G.touch ? '' : ' mellomrom', press = () => { const h = held() || tap('use'), p = h && !was; was = h; return p; };
  while (true) {
    S.phase = 'klar'; S.bob = null; S.pull = 0; msg(`Hold inne${K} for å kaste`); btn('Kast'); $('fmeter').hidden = true; $('fdist').textContent = ''; while (!(press() && held())) { pose(); yield; }
    // Kast
    S.phase = 'lade'; $('fcatch').classList.remove('on'); $('fmeter').hidden = false; $('fmeter').className = 'power'; msg('Slipp for å kaste. Full styrke når lengst.'); let t = 0; while (held()) { t += G.dt; S.power = (1 - Math.cos(t * 2.6)) / 2; $('ffill').style.width = S.power * 100 + '%'; pose(); yield; }
    const far = S.power, d0 = 5 + far * 19, a = -Math.PI / 2 - rand(-0.08, 0.16), to = { x: X + Math.sin(a) * (d0 + 1), z: Z + Math.cos(a) * (d0 + 1) }; S.phase = 'fly'; $('fmeter').hidden = true; btn('Vent'); msg(''); sfx('throw'); pose(); const from = tip.clone(); for (t = 0; t < 0.85; t += G.dt) { const u = t / 0.85; S.bob = { x: lerp(from.x, to.x, u), z: lerp(from.z, to.z, u), y: lerp(from.y, WATER, u) + Math.sin(u * Math.PI) * (1.5 + far * 3) }; pose(); yield; }
    // Vent på napp. Små napp kommer først, og den som er for ivrig, må kaste på nytt.
    S.bob = { ...to, y: WATER }; S.phase = 'vent'; ring(14, 2.4); sfx('splash', null, 0.25); msg('Vent på at duppen går under …'); btn('Rykk'); let wait = rand(2.5, 6.5), nib = rand(1.2, 2.5), dip = 0, early = false; was = true; if (Math.random() < 0.3) bubble(G.duo[1 - G.active], pick(['Tålmodighet er en Åndens frukt.', 'Peter ventet hele natta.', 'Prøv den andre siden av båten.', 'Hysj. De kjenner igjen stemmen din.', 'Er det lov å be om napp?']));
    while (wait > 0) { wait -= G.dt; nib -= G.dt; dip = Math.max(0, dip - G.dt * 3); if (nib < 0 && wait > 0.7) { nib = rand(1, 2.4); dip = 1; ring(4, 0.9); sfx('ui'); } S.bob.y = WATER + 0.02 + Math.sin(G.t * 2.4) * 0.04 - dip * 0.12; if (press()) { early = true; break; } pose(); yield; }
    if (early) { msg('For tidlig! Den bare luktet på agnet.'); yield* reelIn(); continue; }
    const f = choose(far); S.phase = 'napp'; ring(18, 3); sfx('splash', null, 0.5); msg('NAPP! Trykk nå!', 'hot'); let win = G.kind ? 2 : 1.25, hit = false; while (win > 0) { win -= G.dt; S.bob.y = WATER - 0.2 + Math.sin(G.t * 22) * 0.06; if (Math.random() < G.dt * 12) ring(3, 1.8); if (press()) { hit = true; break; } pose(); yield; }
    if (!hit) { msg('Den smakte, takket og gikk.'); yield* reelIn(); continue; }
    // Sveiv: hold inne for å dra inn, slipp når fisken drar imot
    S.phase = 'sveiv'; S.pull = 0.35; S.dist = d0; $('fmeter').hidden = false; $('fmeter').className = 'tension'; btn('Sveiv'); sfx('clank', null, 0.5); let rush = 0, calm = rand(1, 2), slack = 0, lost = null; const P = f.pull * (G.kind ? 0.8 : 1), max = d0 + 9; S.rush = false;
    while (S.dist > 0.6) {
      const h = held(), dt = G.dt; if (S.rush) { if ((rush -= dt) < 0) { S.rush = false; calm = rand(1.2, 2.6); } } else if ((calm -= dt) < 0) { S.rush = true; rush = rand(0.7, 1.3) * (0.7 + P * 0.4); ring(8, 2.4); sfx('splash', null, 0.2); }
      S.pull = clamp(S.pull + (h ? 0.24 + P * 0.12 + (S.rush ? P * 0.55 : 0) : -0.62 + (S.rush ? P * 0.3 : 0)) * dt, 0, 1); S.dist = clamp(S.dist + (h ? -(S.pull > 0.2 ? 3.6 : 2) * (S.rush ? 0.35 : 1) : S.rush ? 1.6 * P : 0.15) * dt, 0, max); slack = S.pull < 0.03 ? slack + dt : 0;
      if (S.pull >= 1) lost = 'Snøret røk! Fisken ber for deg.'; else if (slack > (G.kind ? 4 : 2.5)) lost = 'For slakt. Den spyttet ut kroken og vinket.'; if (lost) break;
      const q = (S.dist + 1) / (d0 + 1), sw = Math.sin(G.t * (S.rush ? 5 : 1.6)) * (S.rush ? 1.1 : 0.5) * Math.min(1, S.dist / 6); S.bob = { x: lerp(X, to.x, q), z: lerp(Z, to.z, q) + sw, y: WATER + Math.sin(G.t * 9) * 0.05 }; if (Math.random() < dt * (S.rush ? 16 : 3)) ring(2, 1.6);
      $('ffill').style.width = S.pull * 100 + '%'; $('fmeter').classList.toggle('danger', S.pull > 0.78); $('fdist').textContent = `${Math.ceil(S.dist)} m igjen`; msg(S.pull > 0.78 ? 'Slipp litt!' : S.rush ? 'Den drar! Slipp opp' : h ? 'Sveiv, sveiv!' : 'Hold inne for å sveive', S.pull > 0.78 || S.rush ? 'hot' : ''); pose(); yield;
    }
    $('fmeter').hidden = true; $('fdist').textContent = ''; if (lost) { sfx('fail'); msg(lost); yield* reelIn(1.6); continue; }
    yield* land(f, far); was = true;
  }
}
function* reelIn(s = 1.3) { S.phase = 'inn'; btn('…'); const b = { ...S.bob }; for (let t = 0; t < s; t += G.dt) { const u = clamp((t / s) * 1.4 - 0.4, 0, 1); S.bob = { x: lerp(b.x, tip.x, u), z: lerp(b.z, tip.z, u), y: lerp(WATER, tip.y - 0.7, u * u) }; pose(); yield; } }
function* land(f, far) {
  const L = log(), old = L[f.id], size = Math.pow(Math.random(), 1.8 - far * 0.9), kg = +(lerp(f.kg[0], f.kg[1], size)).toFixed(f.kg[1] < 2 ? 2 : 1), kr = Math.max(1, Math.round(f.kr * (0.75 + size * 0.5))), rec = !old || kg > old.max; L[f.id] = { n: (old?.n || 0) + 1, max: rec ? kg : old.max }; S.n++; S.kr += kr; G.save.kr += kr; addPoints(old ? 2 : 10, true); if (f.id === 'turist') G.save.members++;
  ring(26, 4.5); sfx('splash', null, 0.6); sfx(old ? 'coin' : 'win'); draw($('fpic'), f); $('fname').textContent = f.name; $('ftext').textContent = f.text; $('fsize').textContent = `${kilo(kg)}  +${kr} kr${!old ? '  NY ART!' : rec ? '  NY REKORD!' : ''}${f.id === 'turist' ? '  +1 medlem' : ''}`; $('fcatch').classList.add('on'); msg(''); btn('Kast');
  if (!old && Object.keys(L).length === FISH.length) { G.save.kr += 300; S.kr += 300; popup('Fangstboka er full! +300 kr', '#ffd23f'); sfx('hallelujah'); } writeSave();
  S.phase = 'land'; const b = { ...S.bob }, whale = f.id === 'hval', man = f.id === 'turist', k = whale ? 9 : clamp(0.45 + Math.cbrt(kg) * 0.24, 0.45, 1.6), m = gear.fish; m.scale.setScalar(k); gear.fm.color.set(f.c); m.visible = !man;
  if (man) { while (S.folk.length > 2) removePerson(S.folk.shift()); const who = makePerson('mission', X + 1.6, Z + 1.6 + S.folk.length * 0.9, { ...randomLook(), shirt: 0x2fa39a, pants: 0x2fa39a, jacket: undefined, skirt: undefined, robe: false }); Object.assign(who, { state: 'idle', base: 'idle', blessed: true, dance: 5, face: true }); S.folk.push(who); bubble(who, 'Endelig! Menneskefiskere!'); }
  for (let t = 0; t < 1.5; t += G.dt) { const u = Math.min(1, t / 1.1), wx = whale ? b.x - 14 : lerp(b.x, X - 0.9, u), wz = whale ? b.z - 4 : lerp(b.z, Z - 0.3, u); m.position.set(wx, whale ? WATER - 4 + Math.sin(Math.min(1, t / 1.5) * Math.PI) * 6.5 : lerp(WATER, 1.75, u) + Math.sin(u * Math.PI) * 1.6, wz); m.rotation.set(0, whale ? 0.5 : t * 5, whale ? -0.9 + t * 1.2 : Math.sin(t * 22) * 0.35); S.bob = { x: m.position.x, y: whale ? WATER : m.position.y + 0.3, z: m.position.z }; if (whale && Math.random() < 0.6) { const o = S.bob; puff(o.x + rand(-3, 3), WATER, o.z + rand(-3, 3), { color: 0xffffff, vy: 7, spread: 4, g: 10, life: 1.1, size: 0.5, size1: 0.1, alpha: 0.8 }); } pose(); yield; }
  m.visible = false; S.bob = null;
}
