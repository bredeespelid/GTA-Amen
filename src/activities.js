// Sideaktiviteter: ting man kan gjøre når som helst, utenom oppdragene.
// Vaffelboden, billøpene og fiskingen ligger i hver sin fil.
import * as THREE from 'three';
import { G, dist } from './util.js';
import { canvasTex } from './gfx.js';
import { groundH } from './world.js';
import { SIDE, prompt, choose, hasPrompt } from './hud.js';
import { tap } from './input.js';
import { abortMission } from './missions.js';
import { initSide } from './side.js';
import { initStall, waffle } from './waffles.js';
import { initRace, race } from './race.js';
import { initFishing, fishing } from './fishing.js';
import { initBible, bible } from './bible.js';
import { initLys, lys } from './lys.js';
import { initPave, pave } from './pave.js';

export const side = { waffle, race, fishing, bible, lys, pave, spots: SIDE };
G.abortSide = () => abortMission();
export function initActivities() { G.hideRings = () => SIDE.forEach((s) => { s.sign.visible = s.ring.visible = false; });
  initSide(); initStall(); initRace(); initFishing(); initBible(); initLys(); initPave();
  for (const s of SIDE) {
    const map = canvasTex(128, 128, (g) => { g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = s.color; g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); g.font = '66px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(s.icon, 64, 70); });
    s.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false })); s.sign.scale.setScalar(1.25); G.scene.add(s.sign);
    s.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.8, depthWrite: false })); s.ring.scale.setScalar(s.r); s.ring.position.set(s.x, groundH(s.x, s.z) + 0.16, s.z); G.scene.add(s.ring);
  }
}
export function updateActivities() { pave.vent(); // kalles hvert bilde i vanlig spill, når ingen meny er åpen
  const free = (G.mission ?? null) === null && !G.inside, opptatt = (G.mission ?? -1) >= 0 && !G.inside, f = G.focus;
  for (const s of SIDE) {
    if (opptatt && (!s.når || s.når())) { // midt i et oppdrag: skiltet står der, men stedet må vente
      s.sign.visible = true; s.ring.visible = false; s.sign.position.set(s.x, groundH(s.x, s.z) + (s.up || 3.4), s.z); if (!G.car && !hasPrompt() && !G.talking && dist(f, s) < s.r) prompt(`${s.name}: gjør ferdig oppdraget først`); continue;
    }
    if (!(s.sign.visible = s.ring.visible = free && (!s.når || s.når()))) continue; // når: stedet åpner først senere i historien
    s.sign.position.set(s.x, groundH(s.x, s.z) + (s.up || 3.4) + Math.sin(G.t * 2) * 0.15, s.z);
    if (G.over || G.player.state === 'fall' || dist(f, s) > s.r || Math.abs(f.y - groundH(s.x, s.z)) > 2) continue;
    if (G.sin >= 1) prompt('Rist av deg kirkevergene først'); else if (G.car && Math.abs(G.car.f) > 3) prompt('Stopp bilen'); else if (G.car && !s.drive) prompt(G.touch ? '«Bil»: Gå ut av bilen først' : '[F] Gå ut av bilen først'); else if (s.menu) choose(s.menu(), s.title); else { prompt(`[E] ${s.ask}`); if (tap('use')) s.open(); }
  }
}
