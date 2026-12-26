// Tar vare på filene på telefonen, så spillet starter raskere neste gang og virker uten nett.
// Store filer (stemmer, figurer, biler) hentes bare på nytt når fingeravtrykket i filer.json er endret.
// Koden hentes alltid fra nettet først, så ingen blir sittende med en gammel utgave.
const DATA = 'gudspel-data', KODE = 'gudspel-kode', rot = new URL('./', self.location).href; let liste = null;
const sti = (u) => { u = new URL(u); return u.href.startsWith(rot) ? u.pathname.slice(new URL(rot).pathname.length) : null; };
const legg = async (navn, key, svar) => { if (svar.status === 200 && !svar.redirected) try { await (await caches.open(navn)).put(key, svar.clone()); } catch { /* fullt lager */ } return svar; };
const nøkkel = (p, h) => rot + p + '?h=' + h;
async function hentListe() {
  const c = await caches.open(KODE);
  try { const r = await fetch(rot + 'filer.json', { cache: 'no-cache' }); if (r.ok) { await legg(KODE, rot + 'filer.json', r); const l = await r.json(); rydd(l); return l; } } catch { /* uten nett */ }
  const r = await c.match(rot + 'filer.json'); return r ? r.json() : {};
}
async function rydd(l) { const c = await caches.open(DATA); for (const q of await c.keys()) { const u = new URL(q.url); if (l[sti(q.url)] !== u.searchParams.get('h')) await c.delete(q); } }
async function data(p) {
  const h = (await (liste ||= hentListe()))[p]; if (!h) return null; const k = nøkkel(p, h), c = await caches.open(DATA);
  return (await c.match(k)) || legg(DATA, k, await fetch(rot + p, { cache: 'no-cache' }));
}
async function kode(q, p) { const k = rot + (p || ''); try { return await legg(KODE, k, await fetch(q)); } catch (e) { const r = await (await caches.open(KODE)).match(k); if (r) return r; throw e; } }
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const q = e.request, p = sti(q.url); if (q.method !== 'GET' || p === null || q.headers.has('range')) return;
  if (q.mode === 'navigate') liste = hentListe();
  e.respondWith(/^(voice|figurer|biler|dyr|tekstur|musikk|vendor)\//.test(p) ? data(p).then((r) => r || kode(q, p)) : kode(q, p === 'index.html' ? '' : p));
});
// Første besøk: filene som ble hentet før denne tok over, tas vare på i ro og mak.
self.addEventListener('message', (e) => { if (Array.isArray(e.data)) e.waitUntil((async () => { for (const u of e.data) { const p = sti(u); if (p === null) continue; try { if (!(await data(p))) await kode(new Request(u), p === 'index.html' ? '' : p); } catch { /* prøves igjen neste gang */ } } })()); });
