// Alt som skal gjøre spillet jevnt: glidende tid mellom bildene, og oppløsning som tilpasser seg maskinen.

// Skjermen viser bildene i fast takt, men tiden mellom dem måles litt ujevnt. Midtverdien av de siste gir glidende bevegelse, og avviket tas igjen litt etter litt.
export function lagTid() {
  const tider = []; let rest = 0;
  return (raw) => {
    if (raw > 0.1) { tider.length = 0; rest = 0; return 0.05; } tider.push(raw); if (tider.length > 11) tider.shift(); const m = [...tider].sort((a, b) => a - b)[tider.length >> 1];
    rest = Math.max(-0.1, Math.min(0.1, rest + raw - m)); const gi = Math.max(-m * 0.08, Math.min(m * 0.08, rest)); rest -= gi; return Math.min(m + gi, 0.05);
  };
}

// Sier hvor stor del av oppløsningen bildet skal tegnes i, fra 1 ned til 0,64. Svarer med et tall når det skal endres, ellers null.
const STEG = 0.12, MINST = 0.64, rund = (x) => Math.round(x * 100) / 100;
export class Skala {
  constructor() { this.nullstill(); }
  nullstill() { this.k = this.tak = 1; this.sek = this.n = this.treg = this.rask = this.laas = this.start = 0; this.vent = 1; this.opp = false; }
  pause() { this.sek = this.n = 0; }
  get brukt() { return this.k <= MINST || this.laas > 0; } // færre piksler hjelper ikke mer
  sett(k) { this.k = rund(k); this.vent = 1; this.treg = this.rask = 0; return this.k; }
  mal(raw) {
    this.sek += raw; this.n++; this.laas -= raw; if (this.sek < 1.5) return null; const fps = this.n / this.sek; this.pause(); if (this.vent-- > 0) return null; this.vent = 0; // det første målet etter en endring teller ikke
    this.treg = fps < 50 ? this.treg + 1 : 0; this.rask = fps > 57 ? this.rask + 1 : 0;
    if (this.treg > 1 && this.laas <= 0) {
      if (this.k === 1) this.start = fps; else if (this.k <= 0.76 && fps < this.start * 1.1) { this.laas = 300; this.tak = 1; this.opp = false; return this.sett(1); } // noe annet bremser, for eksempel strømsparing. Da får bildet være skarpt.
      if (this.k > MINST) { const ny = rund(this.k - STEG); if (this.opp) this.tak = ny; this.opp = false; return this.sett(ny); }
    } else if (this.rask > 11 && this.k < this.tak) { this.opp = true; return this.sett(Math.min(this.tak, this.k + STEG)); }
    return null;
  }
}
