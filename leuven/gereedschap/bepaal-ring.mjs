// Fase 2: het gebied binnen de ring, uit de GRB-wegassen (Wegsegment) van de vesten.
//
//   node bepaal-ring.mjs
//
// Leest ../bronnen/grond/*.json (zie haal-grb.mjs) en schrijft ../data/ring.json: het convexe
// omhulsel (Lambert 72) van de wegassen van de Leuvense ring (R23).
// Bron: GRB, Digitaal Vlaanderen.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = dirname(fileURLToPath(import.meta.url));
const GROND = join(hier, '..', 'bronnen', 'grond');

// De straten die samen de ring vormen.
const RING = /^(Tiensevest|Diestsevest|Mechelsevest|Stadsvest|Edouard Remyvest|Erasme Ruelensvest|Léon Schreursvest|Tervuursevest|Naamsevest|Geldenaaksevest|Vuurkruisenlaan)$/;

function omhulsel(punten) {
  const p = [...punten].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const onder = [], boven = [];
  for (const q of p) { while (onder.length >= 2 && x(onder.at(-2), onder.at(-1), q) <= 0) onder.pop(); onder.push(q); }
  for (const q of p.reverse()) { while (boven.length >= 2 && x(boven.at(-2), boven.at(-1), q) <= 0) boven.pop(); boven.push(q); }
  return onder.slice(0, -1).concat(boven.slice(0, -1));
}

const punten = [], gezien = new Set(), lengte = {};
for (const f of readdirSync(GROND)) {
  const d = JSON.parse(readFileSync(join(GROND, f), 'utf8'));
  for (const o of d.Wegsegment) {
    const naam = [o.p.LSTRNM, o.p.RSTRNM].find(n => n && RING.test(n));
    if (!naam || gezien.has(o.p.WS_OIDN) || !o.g) continue;
    gezien.add(o.p.WS_OIDN);
    const c = o.g.coordinates;
    for (let i = 0; i < c.length; i++) {
      punten.push([c[i][0], c[i][1]]);
      if (i) lengte[naam] = (lengte[naam] || 0) + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
    }
  }
}
const hull = omhulsel(punten).map(([e, n]) => [+e.toFixed(1), +n.toFixed(1)]);
const ex = hull.map(p => p[0]), ny = hull.map(p => p[1]);
let opp = 0;
for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) opp += (hull[j][0] - hull[i][0]) * (hull[j][1] + hull[i][1]);
mkdirSync(join(hier, '..', 'data'), { recursive: true });
writeFileSync(join(hier, '..', 'data', 'ring.json'), JSON.stringify({
  bron: 'GRB (Digitaal Vlaanderen): convex omhulsel van de wegassen van de vesten (R23)',
  crs: 'EPSG:31370',
  straten: Object.fromEntries(Object.entries(lengte).map(([k, v]) => [k, Math.round(v)])),
  omhulsel: hull,
  bbox: [Math.min(...ex), Math.min(...ny), Math.max(...ex), Math.max(...ny)],
}, null, 1));
console.log(`${gezien.size} wegsegmenten, omhulsel met ${hull.length} hoeken, ${(Math.abs(opp) / 2e6).toFixed(2)} km²`);
console.log('bbox', [Math.min(...ex), Math.min(...ny), Math.max(...ex), Math.max(...ny)].map(Math.round));
console.log(lengte);
