// Historien: datoer, grunner, telefonmeldinger, «Historien så langt» og åpningen. Fasit: docs/HISTORIE.md
import { G, writeSave } from './util.js';
import { objective, toast, setPin } from './hud.js';
import { sfx } from './audio.js';
import { makeCar, removeCar } from './cars.js';
import { groundH } from './world.js';
import { addBond } from './companion.js';
import { startCut } from './cutscene.js';
import { readyVoices } from './voice.js';
import { visListe, updateListe, listeOppe, pauseListe, initListe } from './liste.js';
import { SCENES } from './scenes.js';
import { missionInfo } from './missions.js';

const $ = (id) => document.getElementById(id), B = 'Biskop Bodil', L = 'Lydia', M = 'Magnus';
const HOME = 'Den rosa markøren står ved Kollektivet', KIRK = 'Bodil er foran Allmennkirken';
// Én dag per oppdrag. why står på oppdragskortet, recap og msgs i «Historien», goal er målet fram til oppdraget begynner.
export const DAYS = [
  { ch: 'Kapittel 1: Hjem', date: '1. des', hour: 23.75, bond: 8, goal: `Bodil venter i kirken. ${HOME}`, why: 'Kirken rives på julaften. Bodil vet mer enn hun skriver.', recap: 'Jonas kom hjem etter sju år. Kirken rives på julaften, og kjøperen heter Mammon. Jonas ble med «til søndag».', msgs: [[B, 'Kirkekaffe på fredag. Vi mangler bare syltetøy. Alt syltetøy.']] },
  { date: '4. des', hour: 12.1, bond: 10, goal: `Kirkekaffen er i fare. ${KIRK}`, why: 'Uten kirkekaffe slutter byen å møtes, og da er kirken lett å rive.', recap: 'Mammon kjøpte alt syltetøyet, så dere bar kaffen ut til folk. Jonas husket navnet på Gunvor (91). Lydia la merke til det.', msgs: [[L, 'Koret øver mandag klokka fire. Hvis du fortsatt er her på mandag.']] },
  { date: '7. des', hour: 15.8, bond: 10, goal: `Koret venter på skyss. ${KIRK}`, why: 'Bystyret må få høre at kirken er i bruk.', recap: 'Jonas ble over søndag. Han hørte koret synge låta Lydia skrev, og verset hun la til mens hun ventet.', msgs: [[B, 'Bystyret stemmer torsdag kveld. Kom litt før. Tomme for vafler eller amen? Amen-Nation, inne på Bedehuset.']] },
  { date: '10. des', hour: 19.1, bond: 12, goal: `Bystyret stemmer i kveld. ${KIRK}`, why: 'I kveld stemmer bystyret over rivingen.', recap: 'Byen møtte opp, og rivingen ble utsatt med elleve mot ti stemmer. Jonas sa at han blir til jul. En gullbil sto og så på.', msgs: [[L, 'Vi må snakke om noe. Ikke på melding.'], [B, 'KOLLEKTEN ER BORTE. KOM.']] },
  { ch: 'Kapittel 2: Den tredje', date: '13. des', hour: 17.4, bond: -15, goal: `Kollekten er stjålet. ${KIRK}`, why: 'Kollekten er alt kirken eier. Og i gullbilen sitter mannen som vil rive den.', recap: 'I gullbilen satt Magnus, trommisen de mistet. Lydia hadde visst det siden i høst. Hun ringte Jonas i et halvt år, og han svarte aldri.', msgs: [[B, 'Barna mine. Det finnes et papir. Kom begge to, også hvis dere ikke snakker sammen.']] },
  { date: '16. des', hour: 16.8, bond: 22, goal: `Bodil har funnet en utvei. ${KIRK}`, why: 'Gavebrevet fra 1316 er det eneste papiret som kan stoppe rivingen.', recap: 'Ved hjertet i Edens hage sa de unnskyld. Gavebrevet stoppet rivingen, og Magnus kom hjem med kake. Men banken vil ha 2,4 millioner før julaften klokka fem.', msgs: [[L, 'Vi holder konsert. Hele byen betaler. Si at det er en god idé.'], [M, 'Er fjorden kald i desember? Spør for en venn.']] },
  { ch: 'Kapittel 3: Veien til jul', date: '18. des', hour: 12.9, bond: 6, goal: `Planlegg julekonserten. ${KIRK}`, why: 'De som døpes, tar med seg familien på konserten. Og bandet mangler en trommis.', recap: 'Fem ble døpt i fjorden. Så kom den sjette ut i vannet, i dress. Magnus Monsen er tilbake, og trommene står der han forlot dem.', msgs: [[M, 'Er dressen vaskbar? Spør for en våt mann.'], [B, '212 billetter solgt! Og et lite problem med ull.']] },
  { date: '19. des', hour: 11.1, bond: 10, goal: `Krybbespillet mangler sauer. ${KIRK}`, why: 'Krybbespillet trenger sauer, og krybbespillet fyller kirken med barnefamilier.', recap: 'Fire sauer gikk i folden. Jonas hentet den femte på toppen av Himmelspretten, og bar den hjem. Han fikk ull i øyet.', msgs: [[M, 'I morgen er siste hele dag med gullbilen. Husker dere mopedene?']] },
  { date: '20. des', hour: 13.8, bond: 7, goal: `Hent julestjerna. ${KIRK}`, why: 'Stjerna skal vise hele byen veien til konserten.', recap: 'De kjørte om kapp som da de var sytten. Magnus bremset for et ekorn og fikk holde den ene taggen. Så ringte telefonen til Jonas. «Ingen», sa han.', msgs: [[B, '640 billetter! Noen har forresten tatt Jesusbarnet.']] },
  { date: '21. des', hour: 16.2, bond: 3, goal: `Krybba på Torget er tom. ${KIRK}`, why: 'Uten Jesusbarnet blir det ikke noe krybbespill.', recap: 'Dokka var ikke stjålet, bare tatt med hjem for å få genser. Oslo ringte Jonas med platekontrakt og en bussbillett. «Feil nummer», sa han til Lydia.', msgs: [['Nordlys Plater', 'Billetten din: Nådevik–Oslo, 24. desember klokka 17.00. Gleder oss! Tone'], [B, 'Vaflene står på Arkebrygga. Det gjør måkene også.']] },
  { date: '22. des', hour: 11.3, bond: 8, goal: `Vaflene er i fare. ${KIRK}`, why: 'Vaflene er halve inntekten på julaften.', recap: 'Vaflene ble reddet. Så falt billetten ut av jakka til Jonas. Lydia ba ham bli, for første gang. Han svarte ikke.', msgs: [[B, 'Generalprøven er avlyst. Birger har satt seg på noe igjen.'], [L, 'Klokka fem.']] },
  { date: '24. des', hour: 19.5, bond: 20, goal: `Det er julaften. ${KIRK}`, why: 'Klokka fem kommer banken. Da må alt være klart.', recap: 'Jonas lot bussen gå. Treenigheten spilte sammen igjen, og kirken ble reddet med en bukseknapp. Han sa det han skulle ha sagt for sju år siden.', msgs: [[L, 'Øving torsdag. Vi er tre. Ta med kake.']] },
];
const DONE = 'Byen er din. Gå i fred, eller bare gå en tur', INTRO = 'Sju års stillhet, og så en nattbuss. Lydia ventet på panseret til Valfarten.';
let queue = [], wait = 0, show = 0, hintT = 0, hint = '';

export function initStory() {
  initListe();
  $('sway').onclick = () => { const m = G.markers.find((q) => q.name); if (m) setPin(m); G.resume(); };
  $('sagain').onclick = () => { G.resume(); startCut(SCENES.opening); };
  $('stour').onclick = () => { G.resume(); startCut(SCENES.byen); };
  $('phone').onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); show = 0.01; };
  G.storyDone = finished; G.storyStart = begun;
}
// Alt åpningen fører til, skjer her, så det blir likt om den ble sett eller hoppet over.
function handover() {
  const [a, b] = [G.player, G.duo[1 - G.active]]; for (const [p, x] of [[a, -125.5], [b, -123.6]]) Object.assign(p, { x, z: 66.2, y: groundH(x, 66.2), vx: 0, vy: 0, vz: 0, h: 0, state: 'idle', car: null });
  G.cam.yaw = 0; G.cam.pitch = 0.12; for (const c of [...G.cars]) if (!c.keep && c.driver !== 'player' && Math.hypot(c.x + 126, c.z - 68) < 8) removeCar(c);
  if (!G.cars.some((c) => c.ours)) { const c = makeCar('valfart', -126, 68, Math.PI / 2, { color: 0x7a2f2a, keep: { x: -126, z: 68 } }); c.ours = true; }
  G.hour = 23.75; G.lastHour = 23; G.save.seen.opening = 1; writeSave(); startCut(SCENES.byen, velkommen); // omvisningen kan hoppes over for seg selv
}
function velkommen() {
  hint = null; push([[B, 'Er dere hjemme? Stikk innom kirken når det passer. Jeg har noe å fortelle.']], 3); // bare denne ene meldingen, så spilleren får se byen i fred
}
export function startStory() { queue = []; show = 0; hint = ''; readyVoices(); if (!G.save.seen.opening) startCut(SCENES.opening, handover); }
function push(list, delay = 4.5) { queue.push(...list); wait = delay; }
function begun(i) { queue = []; show = 0; $('phone').classList.remove('on'); G.date = DAYS[i].date; }
function finished(i, replay) { if (replay) return; const d = DAYS[i]; addBond(d.bond); push(d.msgs); visListe(i + 1); }

export function updateStory(dt) {
  const run = missionInfo().active, busy = !!run || G.talking || G.mission != null || !!G.hold || G.over; document.body.classList.toggle('telling', busy); updateListe(dt, busy);
  // Én tekst om gangen: først meldingene, så et kort tips som går bort av seg selv. Hele målet står under «Historien» i pausemenyen.
  if (busy) hint = null; else if (show > 0 || queue.length) { if (hintT > 0) { hintT = 0; objective(''); } } else { const t = DAYS[G.save.mission] ? 'Rosa markør: neste oppdrag, når du vil' : ''; if (hint !== t) { hint = t; hintT = 6; objective(t); } else if (hintT > 0 && (hintT -= dt) <= 0) objective(''); }
  if (show > 0) { if ((show -= dt) <= 0) { $('phone').classList.remove('on'); wait = 0.8; } return; }
  if (busy || listeOppe() || !queue.length || (wait -= dt) > 0) return;
  const [who, text] = queue.shift(); $('pfrom').textContent = `Melding fra ${who}`; $('ptext').textContent = text; $('phone').classList.add('on'); sfx('ui'); show = 6 + text.length * 0.07;
}

export function pauseStory() {
  pauseListe();
  const n = G.save.mission, d = DAYS[n], act = missionInfo(); $('sgoal').textContent = act.active && !act.side ? `Nå: ${$('objective').textContent || act.active.name}` : d ? `Når du vil: ${d.goal}.` : `${DONE}.`; $('sway').hidden = !!act.active || !d; $('sagain').hidden = $('stour').hidden = !!act.active;
  const box = $('slist'); box.textContent = ''; const el = (t, x, to = box) => { const e = document.createElement(t); e.textContent = x; to.append(e); return e; };
  const row = (date, text, msgs = []) => { const r = el('div', ''); el('time', date, r); const s = el('span', text, r); for (const [w, t] of msgs) { const m = el('q', '', s); el('em', `${w}: `, m); m.append(t); } };
  DAYS.forEach((q, i) => { if (i > n) return; if (q.ch && (i < n || i === 0 || n === i)) el('h3', q.ch); if (!i) row(q.date, INTRO, [[B, 'Er dere hjemme? Stikk innom kirken når det passer. Jeg har noe å fortelle.']]); if (i < n) row(q.date, q.recap, q.msgs); else row(q.date, q.why); });
}
