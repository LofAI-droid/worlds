// Haalt de OpenStreetMap-data voor de Leuven-maquette op via de Overpass API (out geom)
// en schrijft ze als GeoJSON naar ../data/osm.geojson. De site leest alleen dat bestand.
//
//   cd leuven/gereedschap && npm install && node haal-osm.mjs
//
// Gegevens © OpenStreetMap contributors, beschikbaar onder de ODbL (openstreetmap.org/copyright).

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import osmtogeojson from 'osmtogeojson';
import proj4 from 'proj4';
import { GEBIED, LAMBERT72 } from '../gebied.js';

const hier = dirname(fileURLToPath(import.meta.url));
const UIT = join(hier, '..', 'fase1', 'osm.geojson');
const OVERPASS = process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter';

// Het gebied is een vierkant in Lambert 72 rond het middelpunt. We vragen een iets ruimere
// lat/lon-rechthoek op (het vierkant staat licht gedraaid t.o.v. het lat/lon-raster) en knippen
// daarna zelf op het vierkant.
const naarL72 = proj4('EPSG:4326', LAMBERT72);
const [E0, N0] = naarL72.forward([GEBIED.lon, GEBIED.lat]);
const marge = GEBIED.half + 60;
const hoeken = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) =>
  naarL72.inverse([E0 + a * marge, N0 + b * marge]));
const zuid = Math.min(...hoeken.map(h => h[1])), noord = Math.max(...hoeken.map(h => h[1]));
const west = Math.min(...hoeken.map(h => h[0])), oost = Math.max(...hoeken.map(h => h[0]));
const bbox = [zuid, west, noord, oost].map(v => v.toFixed(6)).join(',');

const query = `[out:json][timeout:180];
(
  way["building"](${bbox});
  relation["building"](${bbox});
  way["building:part"](${bbox});
  relation["building:part"](${bbox});
  way["highway"](${bbox});
  way["waterway"](${bbox});
  way["natural"="water"](${bbox});
  relation["natural"="water"](${bbox});
  way["leisure"="park"](${bbox});
  relation["leisure"="park"](${bbox});
);
out geom;`;

// Alleen de tags die de maquette gebruikt; de rest maakt het bestand alleen groter.
const BEWAAR = new Set([
  'building', 'building:part', 'height', 'min_height', 'building:levels', 'building:min_level',
  'roof:levels', 'roof:height', 'name', 'highway', 'area', 'width', 'lanes', 'layer', 'tunnel',
  'bridge', 'covered', 'location', 'waterway', 'natural', 'water', 'leisure', 'service',
]);

function rond(c) {
  if (typeof c[0] === 'number') return [+c[0].toFixed(7), +c[1].toFixed(7)];
  return c.map(rond);
}

// Ligt (een deel van) het object in het vierkant? Snelle toets op de omhullende rechthoek.
function binnen(geom) {
  const r = GEBIED.half + 5;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  (function loop(c) {
    if (typeof c[0] === 'number') {
      const [e, n] = naarL72.forward(c);
      x0 = Math.min(x0, e - E0); x1 = Math.max(x1, e - E0);
      y0 = Math.min(y0, n - N0); y1 = Math.max(y1, n - N0);
    } else c.forEach(loop);
  })(geom.coordinates);
  return x1 >= -r && x0 <= r && y1 >= -r && y0 <= r;
}

async function haal() {
  for (let poging = 1; poging <= 4; poging++) {
    const antw = await fetch(OVERPASS, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'leuven-maquette/1.0' },
      body: 'data=' + encodeURIComponent(query),
    });
    if (antw.ok) return antw.json();
    console.warn(`Overpass antwoordt ${antw.status}, poging ${poging}`);
    await new Promise(r => setTimeout(r, 15000 * poging));
  }
  throw new Error('Overpass bleef weigeren');
}

console.log('Overpass-query voor bbox', bbox);
const osm = await haal();
console.log(`${osm.elements.length} OSM-elementen ontvangen (data van ${osm.osm3s?.timestamp_osm_base})`);

const gj = osmtogeojson(osm, { flatProperties: true });
const kenmerken = [];
for (const f of gj.features) {
  if (!f.geometry || f.geometry.type === 'Point' || f.geometry.type === 'MultiPoint') continue;
  if (!binnen(f.geometry)) continue;
  const p = { id: f.id };
  for (const [k, v] of Object.entries(f.properties)) if (BEWAAR.has(k)) p[k] = v;
  kenmerken.push({ type: 'Feature', properties: p, geometry: { type: f.geometry.type, coordinates: rond(f.geometry.coordinates) } });
}

const uit = {
  type: 'FeatureCollection',
  bron: '© OpenStreetMap contributors, ODbL — https://www.openstreetmap.org/copyright',
  opgehaald: new Date().toISOString(),
  osm_basis: osm.osm3s?.timestamp_osm_base,
  gebied: GEBIED,
  features: kenmerken,
};
mkdirSync(dirname(UIT), { recursive: true });
writeFileSync(UIT, JSON.stringify(uit));

const tel = {};
for (const f of kenmerken) {
  const p = f.properties;
  const soort = p['building:part'] ? 'gebouwdeel' : p.building ? 'gebouw' : p.highway ? 'straat'
    : p.waterway ? 'waterloop' : p.natural === 'water' ? 'water' : p.leisure === 'park' ? 'park' : 'ander';
  tel[soort] = (tel[soort] || 0) + 1;
}
console.log('Geschreven:', UIT, tel);
