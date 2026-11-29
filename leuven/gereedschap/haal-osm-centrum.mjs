// Fase 2, stap 1: de ring (R23) en de OSM-lagen (straten, water, groen) voor het centrum.
//
//   NODE_USE_ENV_PROXY=1 node haal-osm-centrum.mjs [overpass-url]
//
// Schrijft ../data/ring.json (gebied binnen de ring, Lambert 72) en
// ../data/osm-centrum.geojson (WGS84, alleen de nodige tags).
// Gegevens © OpenStreetMap contributors, ODbL.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import osmtogeojson from 'osmtogeojson';
import proj4 from 'proj4';
import { GEBIED, LAMBERT72 } from '../gebied.js';

const hier = dirname(fileURLToPath(import.meta.url));
const DATA = join(hier, '..', 'data');
const SERVERS = process.argv[2] ? [process.argv[2]] : [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const l72 = proj4('EPSG:4326', LAMBERT72);

const DEADLINE = Date.now() + 110 * 60 * 1000;
async function overpass(query, label) {
  for (let ronde = 1; Date.now() < DEADLINE; ronde++) {
    for (const url of SERVERS) {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 120000);
        const antw = await fetch(url, {
          method: 'POST', signal: ctl.signal,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'leuven-maquette/1.0' },
          body: 'data=' + encodeURIComponent(query),
        });
        const tekst = antw.ok ? await antw.text() : '';
        clearTimeout(t);
        if (antw.ok) { console.log(`  ${label}: ok via ${new URL(url).host} (ronde ${ronde})`); return JSON.parse(tekst); }
        console.warn(`  ${label}: ${new URL(url).host} ${antw.status}`);
      } catch (e) { console.warn(`  ${label}: ${new URL(url).host} ${e.cause?.code || e.name}`); }
    }
    await new Promise(r => setTimeout(r, 30000));
  }
  throw new Error('geen enkele Overpass-server antwoordde voor ' + label);
}

// Bewaart elk gelukt antwoord, zodat een volgende run verder gaat waar de vorige stopte.
const CACHE = join(hier, '..', 'bronnen', 'osm');
mkdirSync(CACHE, { recursive: true });
async function overpassBewaard(naam, query) {
  const pad = join(CACHE, naam + '.json');
  if (existsSync(pad)) return JSON.parse(readFileSync(pad, 'utf8'));
  const j = await overpass(query, naam);
  writeFileSync(pad, JSON.stringify(j));
  return j;
}

function bboxLL(e0, n0, e1, n1) {
  const h = [[e0, n0], [e1, n0], [e1, n1], [e0, n1]].map(p => l72.inverse(p));
  return [Math.min(...h.map(p => p[1])), Math.min(...h.map(p => p[0])),
    Math.max(...h.map(p => p[1])), Math.max(...h.map(p => p[0]))].map(v => v.toFixed(6)).join(',');
}

// Convex omhulsel (monotone chain) in Lambert 72.
function omhulsel(punten) {
  const p = [...punten].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const onder = [], boven = [];
  for (const q of p) { while (onder.length >= 2 && x(onder.at(-2), onder.at(-1), q) <= 0) onder.pop(); onder.push(q); }
  for (const q of p.reverse()) { while (boven.length >= 2 && x(boven.at(-2), boven.at(-1), q) <= 0) boven.pop(); boven.push(q); }
  return onder.slice(0, -1).concat(boven.slice(0, -1));
}

// --- 1. de ring
const [E0, N0] = l72.forward([GEBIED.lon, GEBIED.lat]);
console.log('Ring R23 ophalen');
const ringOsm = await overpassBewaard('ring', `[out:json][timeout:120];
way["highway"]["ref"~"(^|;)R23(;|$)"](${bboxLL(E0 - 2500, N0 - 2500, E0 + 2500, N0 + 2500)});
out geom;`);
const punten = [];
for (const w of ringOsm.elements) for (const g of w.geometry || []) punten.push(l72.forward([g.lon, g.lat]));
if (punten.length < 50) throw new Error('ring niet gevonden (' + punten.length + ' punten)');
const hull = omhulsel(punten).map(([e, n]) => [+e.toFixed(1), +n.toFixed(1)]);
const ex = hull.map(p => p[0]), ny = hull.map(p => p[1]);
const ring = {
  bron: '© OpenStreetMap contributors (ODbL): omhulsel van de wegen met ref R23',
  crs: 'EPSG:31370',
  omhulsel: hull,
  bbox: [Math.min(...ex), Math.min(...ny), Math.max(...ex), Math.max(...ny)],
};
console.log(`  ${ringOsm.elements.length} wegen, omhulsel met ${hull.length} hoeken, bbox`, ring.bbox.map(Math.round));

// --- 2. OSM-lagen binnen de bbox van de ring (+ marge), in stukken van ~700 m
const m = 80;
const [b0, b1, b2, b3] = [ring.bbox[0] - m, ring.bbox[1] - m, ring.bbox[2] + m, ring.bbox[3] + m];
const STUK = 700;
const ni = Math.ceil((b2 - b0) / STUK), nj = Math.ceil((b3 - b1) / STUK);
const elementen = new Map();
let basis = null;
console.log(`OSM-lagen ophalen in ${ni * nj} stukken`);
for (let a = 0; a < ni; a++) for (let b = 0; b < nj; b++) {
  const bb = bboxLL(b0 + a * STUK, b1 + b * STUK, Math.min(b2, b0 + (a + 1) * STUK), Math.min(b3, b1 + (b + 1) * STUK));
  const deel = await overpassBewaard(`lagen_${a}_${b}`, `[out:json][timeout:120];
(
  way["highway"](${bb});
  way["waterway"](${bb});
  way["natural"~"^(water|wood|scrub|grassland)$"](${bb});
  relation["natural"="water"](${bb});
  way["leisure"~"^(park|garden|pitch|playground)$"](${bb});
  relation["leisure"="park"](${bb});
  way["landuse"~"^(grass|forest|meadow|cemetery|recreation_ground|village_green|allotments)$"](${bb});
  relation["landuse"~"^(grass|forest|meadow|cemetery)$"](${bb});
  way["amenity"="parking"](${bb});
  way["railway"~"^(rail|light_rail)$"](${bb});
);
out geom;`);
  basis = deel.osm3s?.timestamp_osm_base || basis;
  for (const el of deel.elements) elementen.set(el.type + el.id, el);
}
const osm = { elements: [...elementen.values()], osm3s: { timestamp_osm_base: basis } };
console.log(`  ${osm.elements.length} elementen (data van ${basis})`);

const BEWAAR = new Set(['highway', 'area', 'width', 'layer', 'tunnel', 'bridge', 'covered', 'service', 'name',
  'waterway', 'natural', 'water', 'leisure', 'landuse', 'amenity', 'railway', 'surface', 'location']);
const rond = c => typeof c[0] === 'number' ? [+c[0].toFixed(7), +c[1].toFixed(7)] : c.map(rond);
const gj = osmtogeojson(osm, { flatProperties: true });
const features = [];
for (const f of gj.features) {
  if (!f.geometry || /Point/.test(f.geometry.type)) continue;
  const p = { id: f.id };
  for (const [k, v] of Object.entries(f.properties)) if (BEWAAR.has(k)) p[k] = v;
  features.push({ type: 'Feature', properties: p, geometry: { type: f.geometry.type, coordinates: rond(f.geometry.coordinates) } });
}
mkdirSync(DATA, { recursive: true });
writeFileSync(join(DATA, 'ring.json'), JSON.stringify(ring, null, 1));
writeFileSync(join(DATA, 'osm-centrum.geojson'), JSON.stringify({
  type: 'FeatureCollection',
  bron: '© OpenStreetMap contributors, ODbL — https://www.openstreetmap.org/copyright',
  opgehaald: new Date().toISOString(), osm_basis: osm.osm3s?.timestamp_osm_base, features,
}));
console.log(`Geschreven: data/ring.json, data/osm-centrum.geojson (${features.length} objecten)`);
