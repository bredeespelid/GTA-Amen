import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { G, clamp, loadSave, writeSave, resetSave, hellig } from './util.js'; import { initApp } from './app.js'; import { ryddMinne, redd } from './minne.js';
import { U, quality, initSky, updateSky, skyQuality, initParticles, updateParticles, initWeather, updateWeather } from './gfx.js';
import { GradePass, renderMirror, freeMirror } from './post.js';
import { buildWorld, updateProps, updateWorldLights, groundH, books, blocked, PLACES, doors } from './world.js';
import { updatePeople, renderPeople, makePerson, randomLook, LOOKS } from './people.js';
import { initFigures, flushPeople, figureLoad } from './figure.js';
import { initAvatars, avatarer, ryddDeler } from './avatar.js';
import { initDyr, oppdaterDyr, dyr } from './dyr.js';
import { initCars, initParking, updateCars, renderCars, makeCar } from './cars.js';
import { initPlayer, updatePlayer, updateCamera, updateShots, drawShots } from './player.js';
import { initHud, updateHud, drawBigMap, initBigMap, toast, rank, popup } from './hud.js';
import { initInput, readInput, endInput, tap, lock, I } from './input.js';
import { initAudio, updateAudio, setStation, sfx, STATIONS, holdAudio, nowPlaying, audioLevel } from './audio.js';
import { initChurch, updateChurch, spawnBus, members } from './church.js';
import { dress, openWardrobe } from './wardrobe.js';
import { spawnGarage, openCars, openWorkshop, initGarage, updateGarage } from './garage.js';
import { initSalon } from './salon.js';
import { initInterior, updateInterior, enterRoom, leaveRoom, rooms } from './interior.js';
import './missions2.js';
import { SCENES } from './scenes.js';
import { initVoice } from './voice.js';
import { initStory, updateStory, startStory, pauseStory } from './story.js';
import { initCut, updateCut, startCut } from './cutscene.js';
import { initCompanion, updateCompanion, bondLine, companion } from './companion.js';
import { initFx, updateFx, fxQuality, haloSize } from './fx.js';
import { initActivities, updateActivities, side } from './activities.js';
import { initOrgan, updateOrgan, organ, chart, press, HYMNS } from './organ.js';
import { updateMissions, missionInfo, abortMission, unlocks, MISSIONS, startMission, initOffer, checkpoint } from './missions.js';
import { loadDetail } from './shade.js';
import { klar } from './natur.js';
import { Skala, lagTid } from './flyt.js';
import { LinsePass } from './linse.js';
import { oppdaterLys } from './lys.js'; import { oppdaterHellig } from './hellig.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), canvas = $('game');
let linse, composer, plain, ao = null, aoLoad = null, bloom, head, flash, slow = 0, frames = 0, fpsT = 0;
const hasSave = loadSave(); G.markers = []; G.target = null;
G.touch = matchMedia('(pointer: coarse)').matches; if (G.touch) { document.body.classList.add('touch'); if (!hasSave) G.settings.quality = 'medium'; }
if (q.has('q')) G.settings.quality = q.get('q'); if (q.has('hour')) G.hour = +q.get('hour'); if (q.has('weather')) G.settings.weather = q.get('weather');

// Skjermen tegnes med litt færre piksler når telefonen sliter (skala). Tekst og knapper er like skarpe.
const skala = new Skala(), jevn = lagTid();
function skjerm() { const r = G.renderer; r.setPixelRatio(Math.min(devicePixelRatio, quality().pr) * skala.k); r.setSize(innerWidth, innerHeight); composer.setPixelRatio(r.getPixelRatio()); composer.setSize(innerWidth, innerHeight); haloSize(r.domElement.height); }
function applyQuality() {
  const Q = quality(), r = G.renderer; if (level !== Q) skala.nullstill(); skjerm();
  if (!Q.mirror || (level !== null && level !== Q)) freeMirror(); skyQuality(Q); fxQuality(Q, r.domElement.height); G.sun.shadow.needsUpdate = true;
  // Nye shadere trengs bare når lv endres. De byttes noen få om gangen (swap), så spillet ikke hakker.
  if (level && level.lv !== Q.lv) { const set = new Set(); G.scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (!m.isShaderMaterial) set.add(m); }); swap = [...set]; } level = Q; bloom.enabled = Q.bloom; shade(Q); loadDetail();
}
// Myke skygger i kroker og under ting (N8AO). Hentes bare på høy og ultra, og tar over for det vanlige tegnepasset.
function shade(Q) {
  if (Q.ao && !aoLoad) aoLoad = import('../vendor/n8ao/N8AO.js').then(({ N8AOPass }) => { const r = G.renderer.getPixelRatio(); ao = new N8AOPass(G.scene, G.camera, innerWidth * r, innerHeight * r); ao.beautyRenderTarget.samples = 4; ao.autoDetectTransparency = false; Object.assign(ao.configuration, { gammaCorrection: false, transparencyAware: false, aoRadius: 1.5, distanceFalloff: 1, intensity: 2.2, color: new THREE.Color(0x06060c) }); composer.insertPass(ao, 0); shade(quality()); }).catch(() => {});
  if (!ao) return; linse.ao = ao; ao.enabled = !!Q.ao; plain.enabled = !Q.ao; if (Q.ao) { ao.setQualityMode(Q.ao); ao.configuration.halfRes = Q.ao === 'Medium'; }
}
function resize() { G.camera.aspect = innerWidth / innerHeight; G.camera.updateProjectionMatrix(); applyQuality(); }

async function boot() {
  await Promise.all(['40px Anton', '500 20px "Barlow Condensed"', '700 20px "Barlow Condensed"'].map((f) => document.fonts.load(f)).concat(Promise.race([klar, new Promise((ok) => setTimeout(ok, 4000))]))).catch(() => {});
  try { G.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { $('loading').textContent = 'Nettleseren din støtter ikke WebGL. Prøv en nyere Chrome, Edge, Firefox eller Safari.'; return; }
  redd(canvas, writeSave); const r = G.renderer; r.toneMapping = THREE.NoToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 4000);
  initVoice(); initSky(); buildWorld(); initParticles(); initWeather(); initFigures(); initCars(); initParking(); initPlayer(); initHud(); initInput(canvas); initChurch(); initInterior(); initSalon(); initGarage(() => enterRoom(doors.find((d) => d.key === 'bil'))); initActivities(); initCut(); initStory(); initCompanion(); initFx(); initOrgan(); initOffer(); initAvatars(LOOKS); initDyr();
  head = new THREE.SpotLight(0xffedc4, 0, 60, 0.55, 0.7, 1.1); G.scene.add(head, head.target); flash = new THREE.PointLight(0xffd890, 0, 60, 1.4); G.scene.add(flash);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); composer = new EffectComposer(r, rt); composer.renderTarget1.samples = 0; composer.renderTarget1.depthBuffer = false; // bare den som byen tegnes i, trenger kantutjevning og dybde
  plain = new RenderPass(G.scene, G.camera); composer.addPass(plain); linse = new LinsePass(); composer.addPass(linse); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.36, 0.5, 1.45); composer.addPass(bloom); composer.addPass(new GradePass());
  initBigMap($('bigmap')); addEventListener('resize', resize); resize(); updateWeather(); updateSky(G.player); updateWorldLights(); G.warm = 2; updateFx(0); precompile(); ui(); $('loading').remove(); $('title').classList.add('on'); if (!q.has('manual')) requestAnimationFrame(loop); window.__gta.ready = true;
}

// ---------- Hovedløkke ----------
let last = 0;
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (raw > 0.001) { step(jevn(raw)); watchFps(raw); varmTekstur(); } if (G.mode !== 'organ') draw(); }
let level = null, swap = [];
// Solskyggene koster like mye som en tredel av bildet. Inne skinner ikke sola, så der tegnes de ikke. På middels tegnes de annethvert bilde
// ute (skyggen og matrisen dens hører sammen, så den ligger riktig likevel). Høy og ultra tegner dem hver gang.
let skygge = 0, inneSist = null;
function skygger() { const s = G.renderer.shadowMap, inne = G.inside && G.sun.intensity === 0; s.autoUpdate = !inne && (quality().lv > 1 || !!G.cut || inneSist !== inne || (skygge = !skygge)); inneSist = inne; }
// Gjør nye ting klare for skjermkortet på forhånd, så bildet ikke stanser første gang de vises. Kalles når skjermen likevel er dekket.
G.varm = (...ting) => {
  const r = G.renderer, old = r.getRenderTarget(), off = [], T = new Set(); r.setRenderTarget(composer.readBuffer);
  for (const o of ting) { o.traverse((q) => { if (!q.visible) { off.push(q); q.visible = true; } for (const m of [].concat(q.material || [])) for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u?.value)]) if (v?.isTexture && !v.isRenderTargetTexture && v.image) T.add(v); }); r.compile(o, G.camera, G.scene); }
  for (const t of T) if (t.version > 0 && (t.image.complete ?? true)) r.initTexture(t); for (const q of off) q.visible = false; r.setRenderTarget(old);
};
// Oppløsningen kan justeres midt i en videoscene, men skiftet venter til neste klipp, så det ikke synes som et hakk.
let bytt = false, klippet = null;
function klipp() { const s = G.cut?.shot; if (bytt && s !== klippet) { bytt = false; skjerm(); } klippet = s; }
function draw() { klipp(); for (let i = 0; i < 2 && swap.length; i++) swap.pop().needsUpdate = true; renderMirror(); skygger(); linse.stillInn(); const uten = plain.enabled; if (linse.enabled) plain.enabled = false; bloom.enabled = quality().bloom || (!!G.cut && quality().lv > 0); composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; composer.render(); plain.enabled = uten; ryddMinne(ryddDeler); }
// Alle shadere lages før spillet starter, også for ting som er skjult akkurat nå (regn, tåke, lys, rom).
function precompile() { const off = []; G.renderer.setRenderTarget(composer.readBuffer); // samme fargerom som når det tegnes, ellers lages alt to ganger
  G.scene.traverse((o) => { if (!o.visible) { off.push(o); o.visible = true; } }); G.renderer.compile(G.scene, G.camera); G.renderer.setRenderTarget(null); for (const o of off) o.visible = false; }
export function step(real) {
  const playing = G.mode === 'play', dt = G.over ? real * 0.3 : real; const frozen = ['pause', 'shop', 'organ'].includes(G.mode); G.dt = frozen ? 0 : dt;
  if (G.mode === 'organ') updateOrgan();
  if (G.stage) { G.t += real; U.time.value = G.t; G.stage(real); renderPeople(); renderCars(); flushPeople(); } // prøverommet og bilsalongen lever selv om spillet står stille
  if (!frozen) {
    G.t += dt; U.time.value = G.t; G.hour = (G.hour + dt / 50 * (playing ? 1 : 0)) % 24; if (playing && Math.floor(G.hour) !== G.lastHour) { if (G.lastHour !== undefined) { sfx('bell', { x: -36, z: -36 }, 0.9); G.collection(); } G.lastHour = Math.floor(G.hour); }
    readInput(); if (playing && G.talking) { // under samtale betyr E, mellomrom og klikk «neste», ikke hopp eller rop
      I.fire = false; if (tap('use') || tap('jump') || (tap('click') && !G.touch)) I.hit.add('next'); for (const k of ['fire', 'use', 'jump', 'click']) I.hit.delete(k); }
    if (playing) { const m = tap('map'); if (tap('pause') || m) { if (m) document.querySelector('[data-tab=t-map]').click(); pause(); endInput(); return; } if (G.cut) ; else if (G.hold && !G.over) G.hold(dt); else updatePlayer(dt); }
    const film = playing && !!G.cut; if (!film) { updatePeople(dt); if (!G.inside) updateCars(dt); updateShots(dt); } updateProps(dt); updateParticles(dt); if (film) { updateCut(dt); updateInterior(dt); } else if (playing) { updateMissions(dt); updateInterior(dt); updateActivities(dt); updateGarage(dt); updateStory(dt); updateCompanion(dt); } updateFx(dt); if (!film) updateChurch(dt); G.warm -= dt;
    if (playing) { if (G.cut) G.cut.view(real); else if (G.view) G.view(real); else updateCamera(real); if (!G.cut) updateHud(real); } else { const a = G.t * 0.05 + 0.75; G.camera.position.set(-36 + Math.sin(a) * 78, 30 + Math.sin(a * 0.7) * 7, -20 + Math.cos(a) * 78); G.camera.lookAt(-36 + Math.cos(a) * 8, 17, -24); G.cam.yaw = a + Math.PI; }
    updateWeather(); if (film) G.cut?.himmel(); updateSky(playing ? G.focus : { x: -36, z: 0 }); updateWorldLights(); lights(dt); oppdaterDyr(dt); oppdaterHellig(dt); renderPeople(); if (!G.cut) drawShots(); renderCars(); flushPeople(); oppdaterLys(dt);
  }
  updateAudio(); endInput();
}
function lights(dt) {
  const c = G.car || G.cut?.lykt; if (c && G.night > 0.05) { const s = Math.sin(c.h), k = Math.cos(c.h); head.position.set(c.x + s * c.T.L * 0.42, c.y + 0.9, c.z + k * c.T.L * 0.42); head.target.position.set(c.x + s * 18, c.y - 0.6, c.z + k * 18); head.intensity = 130 * G.night; } else head.intensity = 0;
  const f = G.flash; if (f) { f.t -= dt; flash.position.set(f.x, 3, f.z); flash.intensity = Math.max(0, f.t) * 300; if (f.t <= 0) G.flash = null; } else if (G.finale) { flash.position.set(-36, 9, -8); flash.intensity = 200; } else flash.intensity = 0;
  const R = G.cut?.rim; if (R && !f) { flash.position.set(R.x, R.y, R.z); flash.color.set(R.c); flash.intensity = R.i; } else flash.color.set(0xffd890);
}
// Teksturene i byen sendes til skjermkortet én om gangen på forsiden, så det ikke hakker første gang noe dukker opp.
let tekst = null, teller = 0;
function varmTekstur() {
  if (G.mode !== 'title' && !G.cut) return; if (!tekst) { const S = new Set(); G.scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture && v.image) S.add(v); }); tekst = [...S]; }
  if (tekst.length && teller++ % 3 === 0) { const t = tekst.pop(); if (t.version > 0 && (t.image.complete ?? true)) G.renderer.initTexture(t); }
}
// Holder farten oppe: først færre piksler i små steg, og bare hvis det ikke er nok, et enklere grafikknivå.
function watchFps(raw) {
  if (q.has('q') || document.hidden || G.mode !== 'play' || raw > 0.4) { fpsT = frames = 0; skala.pause(); return; }
  if (skala.mal(raw) !== null) { if (G.cut) bytt = true; else skjerm(); } frames++; fpsT += raw; if (fpsT < 3) return; const fps = frames / fpsT; frames = fpsT = 0; slow = fps < 27 && skala.brukt ? slow + 1 : 0;
  if (slow > 1 && !G.cut && G.settings.quality !== 'low') { G.settings.quality = { ultra: 'high', high: 'medium', medium: 'low' }[G.settings.quality] || 'low'; slow = 0; applyQuality(); syncUi(); toast('Grafikk justert', 'Litt enklere grafikk for jevnere spill. Kan endres i menyen.', 3000); }
}

// ---------- Menyer ----------
function play(resume) { initAudio(); G.mode = 'play'; document.body.classList.add('playing'); for (const e of document.querySelectorAll('.panel')) e.classList.remove('on'); lock(canvas); if (!resume) { setStation(-1); G.cam.yaw = 0; G.cam.pitch = 0.1; G.player.h = 0; G.warm = 2; unlocks(); spawnBus(); dress(); spawnGarage(); startStory(); } }
function pause() { G.mode = 'pause'; document.exitPointerLock?.(); $('pause').classList.add('on'); const n = missionInfo(); $('pstat').textContent = `${rank(G.save.points)} · ${G.save.points} nåde · kr ${G.save.kr} · ${members()} i menigheten · ${G.save.books.length}/${books.length} gullsalmebøker`; $('pbond').textContent = bondLine(); $('pmis').textContent = n.active ? `${n.side ? 'Pågår' : 'Oppdrag'}: ${n.active.name}` : n.next ? `Neste oppdrag: ${n.next.name}` : 'Alle oppdrag fullført. Gå i fred.'; $('abort').hidden = !n.active; $('abort').textContent = n.side ? 'Avslutt aktiviteten' : 'Avbryt oppdrag'; drawBigMap($('bigmap'), true); pauseStory(); writeSave(); }
const GOODS = [['🧇', '10 vafler', 'Med brunost og syltetøy', 40, () => (G.save.waffles += 10)], ['🥞', 'Svele med smør', 'Full tro, umiddelbart', 30, () => (G.hp = 100)], ['🚀', '1 amen', 'Til Amen-kanonen', 120, () => (G.save.booms += 1)], ['🕯️', 'Avlatsbrev', 'Fjerner all synd. Luther er skuffet.', 95, () => { G.sin = 0; }]];
// Varene er knapper ved kassen.
G.goods = (list = GOODS) => list.map(([ic, n, d, kr, fn]) => (hellig() && ['🚀', '🎆'].includes(ic) ? { label: `🕊️ ${n}`, sub: '∞ har du', off: true, fn() {} } : { label: `${ic} ${n}`, sub: kr ? `${kr} kr` : 'gratis', fn: () => { if (G.save.kr < kr) { popup('Ikke nok kollekt. Litt pilegrimstaxi?', '#ff9f9f'); sfx('fail'); return; } G.save.kr -= kr; const r = fn(); sfx('coin'); popup(typeof r === 'string' ? r : d, '#9dffb0'); writeSave(); } }));
function syncUi() { for (const e of document.querySelectorAll('[data-set]')) e.value = G.settings[e.dataset.set]; }
function ui() {
  if (hasSave && (G.save.mission > 0 || G.save.points > 0)) { if (G.save.mission > 0) $('start').textContent = 'Fortsett'; $('new').hidden = false; }
  G.resume = () => play(true);  const kind = () => ($('kind').textContent = `Snill modus: ${G.kind ? 'på' : 'av'}`); kind(); $('kind').onclick = () => { G.settings.kind = G.kind ? 'off' : 'on'; kind(); syncUi(); writeSave(); };
  $('start').onclick = () => play(); $('new').onclick = () => { if (!$('new').dataset.sure) { $('new').dataset.sure = 1; $('new').textContent = 'Slette lagret spill? Trykk igjen'; return; } resetSave(); play(); };
  $('resume').onclick = () => play(true); $('abort').onclick = () => { abortMission(); play(true); }; $('pausebtn').onclick = () => I.hit.add('pause');
  $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()?.catch(() => {}));
  for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => { for (const e of document.querySelectorAll('[data-tab]')) e.classList.toggle('sel', e === b); for (const e of document.querySelectorAll('.tab')) e.classList.toggle('on', e.id === b.dataset.tab); if (b.dataset.tab === 't-map') drawBigMap($('bigmap')); sfx('ui'); };
  for (const e of document.querySelectorAll('[data-set]')) e.oninput = () => { const k = e.dataset.set; G.settings[k] = e.type === 'range' ? +e.value : e.value; if (k === 'quality') applyQuality(); writeSave(); }; syncUi();
  addEventListener('keydown', (e) => { if (e.repeat) return; if (G.mode === 'title' && e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') play(); else if ((G.mode === 'pause' && ['KeyP', 'KeyM'].includes(e.code)) || (G.mode === 'shop' && e.code === 'KeyE')) { if ($('offer').classList.contains('on')) { setTimeout(() => { I.hit.clear(); $('oyes').click(); }, 30); return; } e.stopImmediatePropagation(); setTimeout(() => { I.hit.clear(); play(true); }, 30); } });
  initApp(hasSave);
  document.addEventListener('visibilitychange', () => { holdAudio(document.hidden); if (document.hidden && G.mode === 'play') { pause(); writeSave(); } });
}
setInterval(() => { if (G.mode === 'play') writeSave(); }, 15000);
// Krok for testene i test/smoke.mjs.
window.__gta = { avatarer, dyr, G, side, companion, step, I, startMission, MISSIONS, makeCar, blocked, groundH, books, PLACES, render: draw, setQuality: (k) => { G.settings.quality = k; applyQuality(); syncUi(); }, STATIONS, addPeople: makePerson, organ, chart, press, HYMNS, members, doors, enterRoom, leaveRoom, rooms, randomLook, LOOKS, figureLoad, nowPlaying, audioLevel, initAudio, startCut, SCENES, openCars, openWorkshop, openWardrobe, spawnGarage, dress, startStory, checkpoint };
boot();
