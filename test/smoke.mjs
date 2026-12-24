// Spiller gjennom spillet uten å tegne bildene. Kjør: node test/smoke.mjs
// Krever Playwright. Hvert scenario får sin egen side, og alle går parallelt.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/')('playwright'); }
const root = fileURLToPath(new URL('..', import.meta.url)), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => { try { const p = normalize(decodeURI(q.url.split('?')[0])), f = await readFile(join(root, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': types[extname(p) || '.html'] || 'application/octet-stream' }); r.end(f); } catch { r.writeHead(404); r.end(); } }); await new Promise((r) => srv.listen(0, r));
const url = `http://localhost:${srv.address().port}/?manual&q=low&weather=clear`;

const helpers = () => {
  const g = window.__gta, G = g.G; const T = (window.T = { sec: 0 });
  T.run = (s, each) => { for (let i = 0; i < s * 30; i++) { each?.(); g.step(1 / 30); T.sec += 1 / 30; } };
  T.until = (fn, max, each, what) => { for (let i = 0; i < max * 30; i++) { if (fn()) return; each?.(); g.step(1 / 30); T.sec += 1 / 30; } throw new Error('Tidsavbrudd: ' + what + ' | ' + document.getElementById('objective').textContent + ' | ' + document.getElementById('big').textContent); };
  T.tp = (o, x, z) => { o.x = x; o.z = z; o.y = g.groundH(x, z) + 0.05; o.vx = o.vz = o.vy = 0; };
  T.assert = (c, m) => { if (!c) throw new Error(m); };
  // Følger rosa markør, går inn og ut av bil og hopper over dialog.
  T.follow = () => { if (G.talking) { g.I.hit.add('use'); return; } const t = G.target; if (!t || G.over) return; const f = G.focus; if (Math.hypot(t.x - f.x, t.z - f.z) > (t.r || 1.5) * 0.7) T.tp(f, t.x, t.z + (t.r ? 0 : 1.2)); if (/ut|kjærlighet|korset|kors|anker|hjerte|Bring|kollekt|Rist/i.test(document.getElementById('objective').textContent) && G.car) g.I.hit.add('enter'); };
};
const scenarios = {
  'Oppdrag 1–3': () => {
    const { G } = __gta, T = window.T, v = () => G.cars.find((c) => c.keep);
    T.until(() => G.mission === 0, 5, null, 'start oppdrag 1'); T.until(() => G.talking, 5, null, 'samtale'); const said = document.querySelector('#dialog span').textContent; T.run(30); T.assert(document.querySelector('#dialog span').textContent === said, 'replikken byttet av seg selv'); T.until(() => !G.talking && G.target, 30, T.follow, 'dialog'); T.tp(G.player, v().x, v().z + 1.6); __gta.I.hit.add('enter'); T.run(0.1); T.assert(G.car === v(), 'kom ikke inn i bilen');
    T.until(() => /Halleluja/.test(document.getElementById('objective').textContent), 60, T.follow, 'møte Bodil');
    const bless = () => { T.follow(); if (Math.random() < 0.05) { const q = G.people.find((p) => p.kind === 'ped' && !p.blessed); if (q) { T.tp(G.player, q.x, q.z - 2); G.cam.yaw = 0; } } __gta.I.hit.add('fire'); }; T.until(() => G.save.mission === 1, 90, bless, 'oppdrag 1 ferdig'); T.tp(G.player, -36, -10); T.run(3); T.assert(G.mission === null, 'oppdrag 2 startet av seg selv');
    T.tp(G.player, 0, 100); T.run(5); T.tp(G.player, -36, -10); T.until(() => G.mission === 1, 5, null, 'start oppdrag 2');
    const waf = () => { T.follow(); if (G.talking || !G.target) return; T.tp(G.player, G.target.x, G.target.z - 5); G.cam.yaw = 0; G.cam.pitch = 0.1; __gta.I.hit.add('fire'); }; T.until(() => G.save.mission === 2, 150, waf, 'oppdrag 2 ferdig');
    T.tp(G.player, 0, 100); T.run(5); T.tp(G.player, -36, -10); T.until(() => G.mission === 2, 5, null, 'start oppdrag 3'); const bus = () => G.cars.find((c) => c.type === 'buss');
    T.until(() => G.car === bus() && bus(), 40, () => { T.follow(); if (!G.talking && bus()) { T.tp(G.player, bus().x, bus().z + 1.8); __gta.I.hit.add('enter'); } }, 'inn i bussen'); T.until(() => G.save.mission === 3, 120, T.follow, 'oppdrag 3 ferdig'); return `kr ${G.save.kr}, ${G.save.points} nåde`;
  },
  'Oppdrag 4–6': () => {
    const { G } = __gta, T = window.T; G.save.mission = 3; T.tp(G.player, 0, 100); T.run(1); T.tp(G.player, -36, -10); T.until(() => G.mission === 3, 6, null, 'start oppdrag 4');
    T.until(() => G.save.mission === 4, 160, () => { T.follow(); if (G.talking) return; if (Math.random() < 0.06) { const q = G.people.find((p) => p.kind === 'ped' && !p.blessed); if (q) { T.tp(G.player, q.x, q.z - 2); G.cam.yaw = 0; } } __gta.I.hit.add('fire'); }, 'oppdrag 4 ferdig');
    T.tp(G.player, 0, 100); T.run(5); T.tp(G.player, -36, -10); T.until(() => G.mission === 4, 5, null, 'start oppdrag 5');
    let k = 0; T.until(() => G.save.mission === 5, 200, () => { G.safe = 1; const c = G.cars.find((q) => q.type === 'kalv'); if (!G.talking && !G.car && !G.onRam) { const b = G.cars.find((q) => q.type === 'testament' && q.keep); if (b) { T.tp(G.player, b.x, b.z + 1.8); __gta.I.hit.add('enter'); } } else if (c?.driver === 'mammon' && !G.talking && G.onRam) { if (!G.car) { const b = G.cars.find((q) => q.type === 'testament'); if (b) { T.tp(G.player, b.x, b.z + 1.8); __gta.I.hit.add('enter'); } } else if (k++ % 45 === 0) { const s = Math.sin(c.h), q = Math.cos(c.h); T.tp(G.car, c.x - s * 6, c.z - q * 6); G.car.h = c.h; G.car.vx = s * 30; G.car.vz = q * 30; G.car.hp = 100; } } else T.follow(); }, 'oppdrag 5 ferdig');
    T.tp(G.player, 0, 100); T.run(5); T.tp(G.player, -36, -10); T.until(() => G.mission === 5, 5, null, 'start oppdrag 6'); T.until(() => G.save.mission === 6, 120, () => { G.safe = 1; G.caught = 0; T.follow(); }, 'oppdrag 6 ferdig'); T.run(1); T.assert(G.cars.some((c) => c.type === 'lam' && c.keep), 'Lam-borghini mangler'); return `kr ${G.save.kr}`;
  },
  'Synd, skriftemål og dåp': () => {
    const { G, I } = __gta, T = window.T; G.save.mission = 6; T.tp(G.player, 0, 60); T.run(3); G.sin = 2; T.until(() => G.cars.some((c) => c.driver === 'verge'), 20, null, 'vergebil'); T.until(() => G.people.some((p) => p.kind === 'verge'), 90, () => { G.sin = Math.max(G.sin, 2); }, 'verge til fots'); T.until(() => /SKRIFTEMÅL/.test(document.getElementById('big').textContent), 60, () => { G.sin = Math.max(G.sin, 2); G.hp = 100; if (G.player.state !== 'fall') T.nop; }, 'tatt'); T.until(() => !G.over, 10, null, 'gjenoppstå'); T.run(1); T.assert(G.sin === 0 && Math.abs(G.player.x + 52) < 6, 'feil sted etter skriftemål');
    G.sin = 3; T.tp(G.player, 350, 60); T.until(() => /DØPT/.test(document.getElementById('big').textContent), 5, null, 'dåp'); T.until(() => !G.over, 10, null, 'opp av vannet'); T.assert(G.sin === 0, 'synd ble ikke vasket bort'); T.run(3); T.assert(G.player.x < 315 && G.player.y > -0.9, 'står fortsatt i vannet');
    G.sin = 2; G.sinTimer = 0; T.tp(G.player, 0, -470); T.run(40); T.assert(G.sin < 1, 'synd forsvinner ikke: ' + G.sin); return 'ok';
  },
  'Trafikk og kjøring': () => {
    const { G, I, makeCar } = __gta, T = window.T; G.save.mission = 6; T.tp(G.player, 0, 40); let sum = 0, n = 0, off = 0; const c0 = new Map(); T.run(60, () => { for (const c of G.cars) if (c.driver === 'npc') { sum += Math.hypot(c.vx, c.vz); n++; const r = (v) => Math.abs(((v + 288 + 36) % 72) - 36); if (Math.min(r(c.x), r(c.z)) > 7.5) off++; } }); const avg = sum / n; T.assert(avg > 4, 'trafikken står: ' + avg); T.assert(off / n < 0.05, 'trafikk utenfor vei: ' + off / n);
    const s = [];
    for (const t of ['valfart', 'testament', 'lam', 'buss']) { G.cars.slice().forEach((c) => { if (c.driver !== 'player' && Math.abs(c.x) < 12) T.tp(c, 200 + Math.random() * 60, 306); }); const c = makeCar(t, 0, 280, Math.PI); T.tp(G.player, 2, 280); T.run(0.1); I.hit.add('enter'); T.run(0.1); T.assert(G.car === c, 'ikke i ' + t); let m = 0; for (let i = 0; i < 240; i++) { G.cars.forEach((q) => { if (q !== c && Math.abs(q.x) < 5) T.tp(q, 200, 306); }); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); T.run(1 / 30); m = Math.max(m, Math.hypot(c.vx, c.vz)); } dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); s.push(`${t} ${Math.round(m * 3.6)} km/t`); T.assert(m > 15, t + ' er for treg: ' + m); c.vx = c.vz = 0; T.run(0.2); c.vx = c.vz = 0; I.hit.add('enter'); T.run(2.5); T.tp(c, 250, 306); c.x += Math.random(); }
    const c = makeCar('lam', 226, -252, Math.PI / 2); T.tp(G.player, 226, -250); T.run(0.1); I.hit.add('enter'); T.run(0.1); c.vx = 30; let air = 0, top = 0; T.run(5, () => { air = Math.max(air, c.air); top = Math.max(top, c.y); }); T.assert(top > 8 && air > 0.8, `hoppet virker ikke: ${top} ${air}`); s.push(`hopp ${top.toFixed(1)} m, ${air.toFixed(1)} s`);
    return `snittfart ${avg.toFixed(1)} m/s, ${s.join(', ')}`;
  },
  'Meny, butikk, våpen, taxi': async () => {
    const { G, I, PLACES } = __gta, T = window.T; G.save.mission = 6; const $ = (i) => document.getElementById(i); T.tp(G.player, PLACES.remi.x, PLACES.remi.z); T.run(0.2); I.hit.add('use'); T.run(0.1); T.assert(G.mode === 'shop', 'butikk åpnet ikke'); const w = G.save.waffles; document.querySelector('.good').click(); T.assert(G.save.waffles === w + 10, 'kjøp feilet'); $('shopclose').click(); T.assert(G.mode === 'play', 'butikk lukket ikke'); I.hit.add('pause'); T.run(0.1); T.assert(G.mode === 'pause', 'pause'); $('resume').click();
    T.tp(G.player, 0, 60); T.run(4); for (let i = 0; i < 4; i++) { G.weapon = i; for (let k = 0; k < 20; k++) { const q = G.people.find((p) => p.kind === 'ped' && !p.blessed && p.state === 'walk'); if (q && k % 5 === 0) { T.tp(G.player, q.x, q.z - 3); G.cam.yaw = 0; } I.hit.add('fire'); T.run(0.1); } } T.assert(G.save.blessed > 0, 'ingen velsignet'); I.hit.add('swap'); T.run(0.1); T.assert(G.player.name === 'Lydia', 'bytte'); G.sin = 0;
    const c = __gta.makeCar('valfart', 0, 90, 0); T.tp(G.player, 2, 90); T.run(0.1); I.hit.add('enter'); T.run(0.1); for (let i = 0; i < 6; i++) { I.hit.add('radio'); T.run(0.5); } const kr = G.save.kr; I.hit.add('taxi'); T.run(0.1); T.until(() => G.save.kr > kr + 40, 60, () => { G.sin = 0; T.follow(); }, 'taxitur'); I.hit.add('taxi'); T.run(1); T.assert(!G.target, 'taxi avsluttet ikke'); return `kr ${G.save.kr}, velsignet ${G.save.blessed}`;
  },
};
const only = process.argv[2]; const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
await Promise.all(Object.entries(scenarios).filter(([n]) => !only || n.includes(only)).map(async ([name, fn]) => {
  const t0 = Date.now(), ctx = await browser.newContext({ viewport: { width: 320, height: 200 } }), p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.stack.split('\n').slice(0, 4).join('\n')));
  try { await p.goto(url); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 60000 }); await p.click('#start'); await p.evaluate(helpers); const r = await p.evaluate(`(${fn})()`); if (errs.length) throw new Error(errs[0]); console.log(`✓ ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s): ${r}`); } catch (e) { bad++; console.log(`✗ ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s): ${(e.message || e).slice(0, 700)}\n${errs[0] || ''}`); }
  await ctx.close();
})); await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
