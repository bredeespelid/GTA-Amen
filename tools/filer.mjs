// Lager filer.json: et fingeravtrykk av hver store fil. sw.js bruker det til å vite hva telefonen alt har. Kjør: node tools/filer.mjs etter endringer i mappene under.
import { createHash } from 'node:crypto'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const rot = fileURLToPath(new URL('..', import.meta.url));
export function liste() {
  const ut = {}, gå = (d) => { for (const f of readdirSync(rot + d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = d + '/' + f.name; if (f.isDirectory()) gå(p); else if (!/\.(md|txt)$|LICENSE/i.test(p)) ut[p] = createHash('sha1').update(readFileSync(rot + p)).digest('hex').slice(0, 10); } };
  for (const d of ['voice', 'figurer', 'biler', 'dyr', 'tekstur', 'musikk', 'vendor']) gå(d); return ut;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const l = liste(); writeFileSync(rot + 'filer.json', JSON.stringify(l) + '\n'); console.log(Object.keys(l).length + ' filer'); }
