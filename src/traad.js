// Tungt regnearbeid gjøres i en egen tråd (arbeider.js), så bildet aldri venter: figurer med nye klær og motorlyder.
// Får vi ikke lage tråden, er harTråd() usann, og arbeidet gjøres på vanlig måte.
let tråd = null, nr = 0; const svar = new Map(), sendt = new Set(), DEL = ['n', 'kvinne', 'pos', 'nor', 'uv', 'si', 'sw', 'del', 'ledd', 'krage', 'i0', 'i1', 'i2'];
try {
  tråd = new Worker(new URL('./arbeider.js', import.meta.url), { type: 'module' }); const dø = (e) => { e?.preventDefault?.(); tråd = null; for (const f of svar.values()) f(null); svar.clear(); };
  tråd.onerror = dø; tråd.onmessageerror = dø; tråd.onmessage = ({ data }) => { const f = svar.get(data.nr); svar.delete(data.nr); f?.(data.ut); };
} catch { tråd = null; }
const be = (m) => new Promise((ok) => { if (!tråd) { ok(null); return; } svar.set((m.nr = ++nr), ok); tråd.postMessage(m); });
export const harTråd = () => !!tråd;
export const glem = (id) => { if (sendt.delete(id)) tråd?.postMessage({ glem: id }); };
// Delene sendes bare én gang. Etterpå holder det med navnet.
export function syBak(hid, H, kid, K, X) { for (const [id, q] of [['h-' + hid, H], ['k-' + kid, K]]) if (!sendt.has(id)) { sendt.add(id); const d = {}; for (const n of DEL) d[n] = q[n]?.slice ? q[n].slice() : q[n]; tråd.postMessage({ del: id, d }, DEL.map((n) => d[n]?.buffer).filter(Boolean)); } return be({ h: 'h-' + hid, k: 'k-' + kid, X: { L: X.L } }); }
export const smellBak = (sr, id, hard) => be({ sr, id, hard });
