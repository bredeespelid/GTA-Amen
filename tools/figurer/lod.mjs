// Forenkler trekantnett med meshoptimizer. Leser og skriver JSON: { pos, nor, uv, idx, mal } → { idx }
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [dir, inn, ut, grov] = process.argv.slice(2), { MeshoptSimplifier: S } = await import(pathToFileURL(path.resolve(dir, 'node_modules/meshoptimizer/meshopt_simplifier.js')).href); await S.ready;
const J = JSON.parse(fs.readFileSync(inn)); fs.writeFileSync(ut, JSON.stringify(J.map((j) => { const n = j.pos.length / 3, at = new Float32Array(n * 5); for (let i = 0; i < n; i++) at.set([j.nor[i * 3], j.nor[i * 3 + 1], j.nor[i * 3 + 2], j.uv[i * 2] * 4, j.uv[i * 2 + 1] * 4], i * 5);
  return [...S.simplifyWithAttributes(new Uint32Array(j.idx), new Float32Array(j.pos), 3, at, 5, [0.6, 0.6, 0.6, 1, 1], null, j.mal * 3, grov ? 0.3 : 0.08, [])[0]]; })));
