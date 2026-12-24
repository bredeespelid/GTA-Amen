import { G, clamp, wrap, dist, pick } from './util.js';
import { roadPos, blocked, groundH, PLACES } from './world.js';
import { puff } from './gfx.js';
import { bubble } from './hud.js';
import { sfx } from './audio.js';

// Makkeren kjører. Vi legger en rute i høyre kjørefelt langs gatene og følger den med vanlig bilfysikk.
const LANE = 3.3, STEP = 2, N = 9;
const D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør, vest
const node = (i, j) => ({ x: roadPos(i), z: roadPos(j) });
const clear = (a, b, w = 1.3) => { const l = dist(a, b), nx = -(b.z - a.z) / (l || 1), nz = (b.x - a.x) / (l || 1); for (let s = 0; s <= l; s += 1) { const x = a.x + ((b.x - a.x) * s) / (l || 1), z = a.z + ((b.z - a.z) * s) / (l || 1); for (const o of [-w, 0, w]) if (blocked(x + nx * o, z + nz * o, 0.6)) return false; } return true; };

// Der på gata man stopper for å gå til stedet. Den ligger på en kant i veinettet: fra node a, u meter langs retningen.
function spots(p) {
  if (p.z < -300) return [{ x: 0, z: clamp(p.z, -446, -300), smal: true }];
  const L = [], cx = clamp(p.x, roadPos(0), roadPos(8)), cz = clamp(p.z, roadPos(0), roadPos(8)), i = clamp(Math.floor(cx / 72 + 4), 0, 7), j = clamp(Math.floor(cz / 72 + 4), 0, 7), off = (v, a) => clamp(v, roadPos(a) + 14, roadPos(a + 1) - 14);
  for (const a of [i, i + 1]) L.push({ x: roadPos(a), z: off(cz, j), v: 1, i: a, j }); for (const b of [j, j + 1]) L.push({ x: off(cx, i), z: roadPos(b), v: 0, i, j: b }); return L;
}
export function plan(car, target) {
  // Start: nærmeste gate med fri vei. Vi vil helst fortsette i den retningen bilen peker.
  const start = spots(car).map((s) => ({ s, d: dist(s, car) + (clear(car, s) ? 0 : 60) })).sort((a, b) => a.d - b.d)[0].s, goal = spots(target).map((s) => ({ s, d: dist(s, target) + (clear(target, s, 0.3) ? 0 : 45) })).sort((a, b) => a.d - b.d)[0].s;
  const hd = [Math.sin(car.h), Math.cos(car.h)], turn = (d) => (1 - (D[d][0] * hd[0] + D[d][1] * hd[1])) * 22;
  const ends = (s) => (s.v ? [{ i: s.i, j: s.j, d: 0 }, { i: s.i, j: s.j + 1, d: 2 }] : [{ i: s.i, j: s.j, d: 3 }, { i: s.i + 1, j: s.j, d: 1 }]);
  // Korteste vei gjennom kryssene, der tilstanden er kryss og retning. U-svinger er ikke lov.
  const cost = new Map(), from = new Map(), Q = [], K = (i, j, d) => (i * N + j) * 4 + d, push = (i, j, d, c, p) => { const k = K(i, j, d); if (c < (cost.get(k) ?? 1e9)) { cost.set(k, c); from.set(k, p); Q.push([c, i, j, d]); } };
  if (start.smal) push(4, 0, 2, start.z * -1 - 288, -1); else for (const e of ends(start)) push(e.i, e.j, e.d, dist(start, node(e.i, e.j)) + turn(e.d), -1);
  // Målet nås fra naborkrysset i en av de to retningene langs gata
  const enter = goal.smal ? [{ i: 4, j: 0, d: 0 }] : ends(goal).map((e) => ({ i: e.i - D[e.d][0], j: e.j - D[e.d][1], d: e.d }));
  const same = !start.smal && !goal.smal && start.v === goal.v && start.i === goal.i && start.j === goal.j, both = start.smal && goal.smal; let best = null;
  while (Q.length) {
    Q.sort((a, b) => a[0] - b[0]); const [c, i, j, d] = Q.shift(), k = K(i, j, d); if (c > cost.get(k)) continue; if (best && c > best.c) break;
    for (const e of enter) if (e.i === i && e.j === j && (e.d - d + 4) % 4 !== 2) { const w = c + dist(node(i, j), goal); if (!best || w < best.c) best = { c: w, k, d: e.d }; }
    for (const t of [0, 1, 3]) { const q = (d + t) % 4, a = i + D[q][0], b = j + D[q][1]; if (a < 0 || a > 8 || b < 0 || b > 8) continue; push(a, b, q, c + 72 + (t ? 12 : 0), k); }
  }
  let V = [], dirs = [];
  const along = both ? (goal.z < start.z ? 0 : 2) : same ? (start.v ? (goal.z < start.z ? 0 : 2) : goal.x < start.x ? 3 : 1) : null;
  if (along !== null && (both || dist(start, goal) > 25) && turn(along) < 30) { V = [start, goal]; dirs = [along]; } else {
    const ks = []; for (let k = best.k; k !== -1; k = from.get(k)) ks.unshift(k); V = [start, ...ks.map((k) => node(Math.floor(k / 4 / N), Math.floor(k / 4) % N)), goal]; dirs = [...ks.map((k) => k % 4), best.d];
  }
  // Skyv ruta inn i høyre felt. Høyre for retningen (dx, dz) er (-dz, dx).
  const R = (d) => ({ x: -D[d][1] * LANE, z: D[d][0] * LANE }), pts = V.map((p, i) => { const a = dirs[Math.max(0, i - 1)], b = dirs[Math.min(dirs.length - 1, i)], r = R(a), q = a === b ? { x: 0, z: 0 } : R(b); return { x: p.x + r.x + q.x, z: p.z + r.z + q.z }; });
  return round([{ x: car.x, z: car.z }, ...pts.slice(0, 1).map((p) => ({ x: p.x + D[dirs[0]][0] * 5, z: p.z + D[dirs[0]][1] * 5 })), ...pts.slice(1)]);
}
function round(V) { // punkter for hver andre meter, med avrundede svinger
  const P = [], line = (a, b) => { const d = dist(a, b), n = Math.max(1, Math.round(d / STEP)); for (let k = 0; k < n; k++) P.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); }; let at = V[0];
  for (let k = 1; k < V.length - 1; k++) {
    const a = V[k - 1], b = V[k], c = V[k + 1], la = dist(a, b), lc = dist(b, c); if (la < 0.5 || lc < 0.5) continue; const u = { x: (b.x - a.x) / la, z: (b.z - a.z) / la }, w = { x: (c.x - b.x) / lc, z: (c.z - b.z) / lc }; if (u.x * w.x + u.z * w.z > 0.97) { line(at, b); at = b; continue; }
    const right = u.x * w.z - u.z * w.x > 0, r = Math.min(right ? 6 : 9, la * 0.45, lc * 0.45), s = { x: b.x - u.x * r, z: b.z - u.z * r }, e = { x: b.x + w.x * r, z: b.z + w.z * r }; line(at, s); const n = Math.max(2, Math.round((r * 1.6) / STEP)); for (let q = 0; q < n; q++) { const t = q / n, i = 1 - t; P.push({ x: i * i * s.x + 2 * i * t * b.x + t * t * e.x, z: i * i * s.z + 2 * i * t * b.z + t * t * e.z, bend: 1 }); } at = e;
  }
  line(at, V.at(-1)); P.push(V.at(-1)); let s = 0; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = dist(a, b) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; if (i) s += dist(P[i - 1], p); p.s = s; }); let d = 999; for (let i = P.length - 1; i >= 0; i--) { d = P[i].bend ? 0 : d + dist(P[i], P[Math.min(P.length - 1, i + 1)]); P[i].turn = d; }
  return P;
}
export function chauffeur(car, target, calm) { const A = { P: plan(car, target), i: 0, lat: 0, off: 0, wait: 0, stuck: 0, rev: 0, best: 0, idle: 0, resets: 0, v: calm ? 13 : 16, target, done: false, stop: false }; car.auto = (c, dt) => brain(c, A, dt); car.route = A; return A; }
export const release = (car) => { car.auto = null; car.route = null; };
function brain(c, A, dt) {
  const P = A.P; let b = A.i; for (let k = Math.max(0, A.i - 3); k <= Math.min(P.length - 1, A.i + 14); k++) if (dist(P[k], c) < dist(P[b], c)) b = k; A.i = b;
  const p = P[b], end = P.at(-1).s - p.s, f = c.f || 0, s = Math.sin(c.h), k = Math.cos(c.h); G.safe = Math.max(G.safe, 0.3);
  let want = Math.min(A.v, Math.sqrt(42 + 11 * Math.max(0, p.turn - 4)), Math.sqrt(9 * Math.max(0, end - 2))); if (A.stop) want = 0; let off = end < 16 ? 1.4 : 0, block = false;
  // Hold avstand til biler foran, og kjør pent rundt dem som står
  for (const o of G.cars) {
    if (o === c || Math.abs(o.x - c.x) > 34 || Math.abs(o.z - c.z) > 34 || Math.abs(o.y - c.y) > 2) continue; const dx = o.x - c.x, dz = o.z - c.z, fw = dx * p.tx + dz * p.tz, vo = o.vx * p.tx + o.vz * p.tz, gap = fw - (o.T.L + c.T.L) / 2; if (fw < 1 || fw > 9 + f * 1.5) continue;
    const at = P[Math.min(P.length - 1, b + Math.round(fw / STEP))], q = (o.x - at.x) * -at.tz + (o.z - at.z) * at.tx; if (Math.abs(q - A.lat) > (o.T.W + c.T.W) / 2 + 0.5) continue;
    if (Math.abs(vo) < 1.2 && Math.hypot(o.vx, o.vz) < 1.5 && (!o.driver || A.wait > 2.2)) { off = q > 1.4 && !o.driver ? q - 3.2 : q - 3.4; if (off < -5.6) off = q + 3.4; if (gap < 5 && Math.abs(q - A.lat) < 1.9) want = Math.min(want, 4); } else { want = Math.min(want, Math.max(0, vo + (gap - 4) * 0.8)); block = true; }
  }
  for (const q of G.people) { if (q.car || q.hidden || q.kind === 'duo') continue; const dx = q.x - c.x, dz = q.z - c.z, fw = dx * s + dz * k, l = dx * k - dz * s; if (fw < 0 || fw > c.T.L / 2 + 3 + f * 0.9 || Math.abs(l) > 1.7) continue; want = Math.min(want, fw < c.T.L / 2 + 2.5 ? 0 : 3.5); block = true; if (A.wait > 1.4 && q.grounded && q.state !== 'fall') { const e = Math.sign(l || 1); q.x += k * e * dt * 5; q.z -= s * e * dt * 5; if (!(q.hopT > G.t)) { q.hopT = G.t + 5; sfx('honk', c); bubble(q, pick(['Oi, unnskyld!', 'Etter dere!', 'God tur!'])); } } }
  A.wait = block && f < 1 ? A.wait + dt : Math.max(0, A.wait - dt * 0.6);
  A.lat += clamp(off - A.lat, -dt * 3, dt * 3); const t = P[Math.min(P.length - 1, b + Math.max(2, Math.round((4.5 + Math.abs(f) * 0.42) / STEP)))], tx = t.x - t.tz * A.lat, tz = t.z + t.tx * A.lat, a = wrap(Math.atan2(tx - c.x, tz - c.z) - c.h); c.str = clamp(-a * 2.6, -1, 1); if (Math.abs(a) > 0.7) want = Math.min(want, 5.5); c.hand = false;
  if (A.rev > 0) { A.rev -= dt; c.thr = 0; c.brk = 0.7; c.str = Math.abs(a) > 0.4 ? -Math.sign(c.str) : 0; } else {
    const e = want - f; c.thr = clamp(e * 0.35, 0, 0.8); c.brk = e < -0.8 && f > 0.6 ? clamp(-e * 0.16, 0, 1) : 0; if (want < 0.5 && f < 1.5) { c.thr = c.brk = 0; c.vx *= 0.86; c.vz *= 0.86; }
    if (want > 1.5 && Math.abs(f) < 0.6) { A.stuck += dt; if (A.stuck > 1.2) { A.rev = 1.1; A.stuck = 0; } } else A.stuck = 0;
  }
  // Helt fast? Da løftes bilen stille tilbake på veien.
  if (p.s > A.best + 2) { A.best = p.s; A.idle = 0; } else A.idle += dt; if (!A.stop && end > 6 && (A.idle > 13 || c.y < -2)) { const n = P[Math.min(P.length - 1, b + 4)]; if (!G.cars.some((o) => o !== c && dist(o, n) < 6)) { Object.assign(c, { x: n.x, z: n.z, y: groundH(n.x, n.z), h: Math.atan2(n.tx, n.tz), vx: 0, vz: 0, yaw: 0 }); A.idle = A.lat = 0; A.resets++; for (let q = 0; q < 12; q++) puff(c.x, c.y + 1, c.z, { color: 0xffe08a, vy: 3, spread: 4, life: 0.8, size: 0.2, glow: 1.5 }); } }
  if ((A.stop || end < 4.5) && Math.abs(f) < 0.7) { A.done = true; c.vx = c.vz = 0; }
}
// Steder det er verdt å bli kjørt til. Rekkefølgen følger tid på døgnet.
export const DRIVES = () => { const f = G.focus, night = G.hour > 19 || G.hour < 6, L = night ? ['beach', 'ark', 'stave', 'home', 'church', 'square', 'park', 'bedehus'] : ['square', 'ark', 'nadesen', 'stave', 'park', 'bedehus', 'church', 'home', 'beach']; return L.map((k) => ({ id: k, ...PLACES[k] })).filter((p) => dist(p, f) > 90); };
