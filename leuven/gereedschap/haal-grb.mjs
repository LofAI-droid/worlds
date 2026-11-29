// Fase 2, stap 2: GRB-gebouwcontouren (WFS) en DHMV II-hoogtemodellen (WCS) per tegel.
//
//   NODE_USE_ENV_PROXY=1 node haal-grb.mjs
//
// Leest ../data/ring.json, bepaalt de tegels (250 × 250 m, Lambert 72) die het gebied binnen
// de ring raken, en bewaart per tegel in ../bronnen/ (niet in git):
//   grb/<tegel>.json      GBG, GBA en KNW uit https://geo.api.vlaanderen.be/GRB/wfs
//   dhmv/<tegel>-DSM.tif  DHMVII_DSM_1m  (oppervlaktemodel, 1 m)
//   dhmv/<tegel>-DTM.tif  DHMVII_DTM_1m  (terreinmodel, 1 m)
//   grond/<tegel>.json    WBN (wegbaan), WTZ (watervlak), SBN (spoorbaan), Wegsegment (wegas met straatnaam)
// Wat er al staat, wordt niet opnieuw opgehaald.
//
// Bron: Grootschalig Referentie Bestand Vlaanderen en Digitaal Hoogtemodel Vlaanderen II,
// Digitaal Vlaanderen (Modellicentie Gratis Hergebruik).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import proj4 from 'proj4';
import { GEBIED, LAMBERT72 } from '../gebied.js';
import { tegelsBinnenRing, TEGEL, tegelNaam } from './tegels.mjs';

const hier = dirname(fileURLToPath(import.meta.url));
const BRON = join(hier, '..', 'bronnen');
mkdirSync(join(BRON, 'grb'), { recursive: true });
mkdirSync(join(BRON, 'dhmv'), { recursive: true });
mkdirSync(join(BRON, 'grond'), { recursive: true });

// Met data/ring.json: de tegels binnen de ring. Zonder: een ruim vak rond het middelpunt
// (de ring past erin), zodat dit script niet op OSM hoeft te wachten.
const ringPad = join(hier, '..', 'data', 'ring.json');
let tegels;
if (existsSync(ringPad)) {
  tegels = tegelsBinnenRing(JSON.parse(readFileSync(ringPad, 'utf8')).omhulsel);
} else {
  const [E0, N0] = proj4('EPSG:4326', LAMBERT72).forward([GEBIED.lon, GEBIED.lat]);
  const R = 1700;
  tegels = [];
  for (let i = Math.floor((E0 - R) / TEGEL); i <= Math.floor((E0 + R) / TEGEL); i++)
    for (let j = Math.floor((N0 - R) / TEGEL); j <= Math.floor((N0 + R) / TEGEL); j++) tegels.push({ i, j });
}
console.log(`${tegels.length} tegels van ${TEGEL} m`);

const WFS = 'https://geo.api.vlaanderen.be/GRB/wfs';
const WCS = 'https://geo.api.vlaanderen.be/DHMV/wcs';
const MARGE = 30; // m rond de tegel voor de rasters (gebouwen die over de rand lopen)

async function haal(url, soort) {
  for (let p = 1; p <= 5; p++) {
    try {
      const antw = await fetch(url, { headers: { 'User-Agent': 'leuven-maquette/1.0' } });
      if (antw.ok) return Buffer.from(await antw.arrayBuffer());
      console.warn(`  ${soort}: ${antw.status}, poging ${p}`);
    } catch (e) { console.warn(`  ${soort}: ${e.cause?.code || e.message}, poging ${p}`); }
    await new Promise(r => setTimeout(r, 3000 * p));
  }
  throw new Error(soort + ' bleef mislukken: ' + url);
}

// Het WCS-antwoord is multipart/related: een GML-deel en dan de GeoTIFF. Knip de TIFF eruit.
function tiffUit(buf) {
  for (const magic of [[0x49, 0x49, 0x2a, 0x00], [0x4d, 0x4d, 0x00, 0x2a]]) {
    const i = buf.indexOf(Buffer.from(magic));
    if (i >= 0) {
      let eind = buf.length;
      const grens = buf.lastIndexOf(Buffer.from('\r\n--wcs'));
      if (grens > i) eind = grens;
      return buf.subarray(i, eind);
    }
  }
  throw new Error('geen TIFF in het WCS-antwoord');
}

async function doeTegel(t) {
  const naam = tegelNaam(t);
  const [e0, n0, e1, n1] = [t.i * TEGEL, t.j * TEGEL, (t.i + 1) * TEGEL, (t.j + 1) * TEGEL];
  const grbPad = join(BRON, 'grb', naam + '.json');
  if (!existsSync(grbPad)) {
    const lagen = {};
    for (const laag of ['GBG', 'GBA', 'KNW']) {
      const url = `${WFS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=GRB:${laag}`
        + `&bbox=${e0},${n0},${e1},${n1},urn:ogc:def:crs:EPSG::31370&outputFormat=application/json&count=10000`;
      const gj = JSON.parse((await haal(url, laag + ' ' + naam)).toString());
      lagen[laag] = gj.features.map(f => ({ p: f.properties, g: f.geometry }));
    }
    writeFileSync(grbPad, JSON.stringify(lagen));
  }
  // Grondlagen voor de textuur: wegvlakken, watervlakken, spoor, en de wegassen (straatnamen).
  const grondPad = join(BRON, 'grond', naam + '.json');
  if (!existsSync(grondPad)) {
    const lagen = {};
    for (const laag of ['WBN', 'WTZ', 'SBN', 'Wegsegment']) {
      const url = `${WFS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=GRB:${laag}`
        + `&bbox=${e0},${n0},${e1},${n1},urn:ogc:def:crs:EPSG::31370&outputFormat=application/json&count=10000`;
      const gj = JSON.parse((await haal(url, laag + ' ' + naam)).toString());
      lagen[laag] = gj.features.map(f => ({ p: f.properties, g: f.geometry }));
    }
    writeFileSync(grondPad, JSON.stringify(lagen));
  }
  for (const soort of ['DSM', 'DTM']) {
    const pad = join(BRON, 'dhmv', `${naam}-${soort}.tif`);
    if (existsSync(pad)) continue;
    const url = `${WCS}?service=WCS&version=2.0.1&request=GetCoverage&coverageId=DHMVII_${soort}_1m&format=image/tiff`
      + `&subset=x(${e0 - MARGE},${e1 + MARGE})&subset=y(${n0 - MARGE},${n1 + MARGE})`;
    writeFileSync(pad, tiffUit(await haal(url, soort + ' ' + naam)));
  }
}

let klaar = 0;
const rij = [...tegels];
await Promise.all([1, 2, 3].map(async () => {
  while (rij.length) {
    const t = rij.shift();
    await doeTegel(t);
    if (++klaar % 10 === 0 || klaar === tegels.length) console.log(`  ${klaar}/${tegels.length}`);
  }
}));
console.log('Klaar: bronnen/grb en bronnen/dhmv');
