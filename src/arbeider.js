// Egen tråd for tungt regnearbeid. Bestillingene kommer fra traad.js.
import { sy } from './sy.js';
import { smell } from './motorlyd.js';
const deler = new Map();
onmessage = ({ data: m }) => {
  if (m.glem) { deler.delete(m.glem); return; } if (m.del) { deler.set(m.del, m.d); return; } let ut = null, gi = [];
  try { if (m.X) { ut = sy(deler.get(m.h), deler.get(m.k), m.X); gi = [ut.P, ut.N, ut.U, ut.S, ut.W, ut.D, ...ut.I].map((a) => a.buffer); } else { ut = smell(m.sr, m.id, m.hard); gi = [ut.buffer]; } } catch (e) { console.warn('Tråden: ' + e.message); }
  postMessage({ nr: m.nr, ut }, gi);
};
