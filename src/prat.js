// Replikker som sies mens spilleren styrer, eller rett før og etter en scene. Fasit: docs/MANUS-NY.md. j Jonas, l Lydia, b Bodil, m Magnus.
// Teksten står her og ikke inne i oppdragene, så stemmene kan leses inn på nøyaktig samme ord.
export const PRAT = {
  telefon: [['l', 'Telefonen din ringer.'], ['j', 'Det er bare Oslo.'], ['l', 'Skal du ikke ta den?'], ['j', 'Den pleier å gi seg.'], ['l', 'Ja. Det er sånn det går når ingen svarer.']],
  sånne: [['m', 'Gjelder dette for sånne som meg også?'], ['b', 'Særlig for sånne som deg.']],
  trommis: [['l', 'Oslo igjen?'], ['j', 'De gir seg ikke.'], ['l', 'Trommis har vi, i hvert fall. Én ned.']],
  hjelp: [['l', 'Jeg klarer ikke alle alene.'], ['j', 'Hva sa du?'], ['l', 'Du hørte det. Hjelp meg.'], ['j', 'Si det én gang til.'], ['l', 'Nei.']],
};
export const HVEM = { j: 'Jonas', l: 'Lydia', b: 'Biskop Bodil', m: 'Magnus' };
export const replikker = (id) => PRAT[id].map(([k, t]) => [HVEM[k], t]); // slik say() i oppdragene vil ha dem
