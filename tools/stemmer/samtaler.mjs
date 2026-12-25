// Replikkene i samtalene, øyeblikkene og småpraten mellom Jonas og Lydia, i den rekkefølgen de bør spilles inn.
import { readFileSync, writeFileSync } from 'fs'; globalThis.document = { getElementById: () => null };
const R = '/home/user/GTA-Amen/src/', { TALKS, SMALL } = await import(R + 'talks.js'), { REMARKS } = await import(R + 'remarks.js'), id = (w, t) => { let h = 2166136261; for (const c of `${w}|${t}`) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const L = [], add = (scene, w, text) => { if (/[♪]/.test(text) || !/[a-zæøå]/i.test(text)) return; const who = w[0].toLowerCase(); L.push({ id: id(who, text), scene, who, text, feel: /\?$/.test(text) ? 'undrer' : /!/.test(text) ? 'glad' : 'varm' }); };
for (const t of TALKS) { for (const s of t.t) add('prat', s[0], s.slice(3)); for (const a of t.a) for (const s of a[1]) add('prat', s[0], s.slice(3)); }
for (const m of readFileSync(R + 'moments.js', 'utf8').matchAll(/\[\d, '(Lydia|Jonas)', '((?:\\.|[^'\\])*)'\]/g)) add('prat', m[1], m[2].replace(/\\'/g, "'"));
for (const w of ['L', 'J']) for (const s of SMALL[w].flat()) add('prat', w, s); for (const r of Object.values(REMARKS)) for (const w of ['L', 'J']) for (const s of r[w] || []) add('prat', w, s);
const old = JSON.parse(readFileSync('linjer.json')).filter((l) => l.scene !== 'prat'), seen = new Set(old.map((l) => l.id)), out = L.filter((l) => !seen.has(l.id) && seen.add(l.id));
writeFileSync('linjer.json', JSON.stringify([...old, ...out])); console.log(old.length, '+', out.length, 'replikker,', out.reduce((a, l) => a + l.text.length, 0), 'tegn'); console.log(out.filter((l) => /\d|[A-ZÆØÅ]{2,}/.test(l.text)).map((l) => l.text).join('\n'));
