import { G, clamp } from './util.js';
// Samspillet mellom Jonas og Lydia. Fasit: docs/HISTORIE.md
export const addBond = (n) => { G.save.bond = clamp((G.save.bond || 0) + n, 0, 100); };
export function initCompanion() {}
export function updateCompanion(dt) {} // kalles sist, så andre knapper går foran (hasPrompt)
