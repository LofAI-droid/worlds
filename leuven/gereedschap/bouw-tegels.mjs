// Fase 2, stap 3: bouwt per tegel een .glb (terrein + LOD1-gebouwen) en een .json (OSM-lagen
// voor de grondtextuur), plus tegels/index.json.
//
//   node bouw-tegels.mjs
//
// Gebouwen: contouren uit het GRB (GBG; GBA type 1, 2, 7; KNW type 7, 8, 9, 11), net zoals 3D GRB.
// Hoogte zoals 3D GRB "Gebouw LOD1 DHMV II": maaiveld = gemiddelde DTM binnen de contour
// (H_DTM_GEM), nok = 99e percentiel van de DSM binnen de contour (H_DSM_P99). De onderkant
// zakt tot de laagste DTM-waarde (H_DTM_MIN), zodat er op een helling geen spleet is.
//
// Assen (meter): x = oost, y = hoogte in m TAW, z = −noord; x en z ten opzichte van het
// middelpunt uit gebied.js, gemeten in Lambert 72. Elk tegelknooppunt staat op het midden
// van de tegel; de punten zijn relatief daartegenover (betere kwantisatie).

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import earcut from 'earcut';
import proj4 from 'proj4';
import { fromArrayBuffer } from 'geotiff';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { GEBIED, LAMBERT72 } from '../gebied.js';
import { binnenRing, binnenVeelhoek, tegelNaam, tegelsBinnenRing, TEGEL } from './tegels.mjs';

const hier = dirname(fileURLToPath(import.meta.url));
const BRON = join(hier, '..', 'bronnen');
const UIT = process.env.UIT || join(hier, '..', 'tegels');
const RASTERSTAP = 5; // m tussen de punten van het terreinraster
const KLEUREN = {
  gbg: [0.86, 0.85, 0.82], // hoofdgebouw
  gba: [0.78, 0.77, 0.74], // aanhorigheid (bijgebouw, luifel...)
  knw: [0.70, 0.70, 0.70], // kunstwerk
  dak: [0.96, 0.955, 0.94],
  sokkel: [0.72, 0.70, 0.66],
};

const l72 = proj4('EPSG:4326', LAMBERT72);
const [E0, N0] = l72.forward([GEBIED.lon, GEBIED.lat]);
const ring = JSON.parse(readFileSync(process.env.RING || join(hier, '..', 'data', 'ring.json'), 'utf8'));
const tegels = tegelsBinnenRing(ring.omhulsel);

// ------------------------------------------------------------------ rasters
async function leesRaster(pad) {
  const b = readFileSync(pad);
  const tiff = await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const im = await tiff.getImage();
  const [data] = await im.readRasters();
  const [ox, oy] = im.getOrigin(), [rx, ry] = im.getResolution();
  const nd = im.getGDALNoData();
  const w = im.getWidth(), h = im.getHeight();
  const geldig = v => v !== nd && v > -100 && v < 1000;
  return {
    w, h, ox, oy, rx, ry, data, geldig,
    /** waarde in de cel die (e, n) bevat, of null */
    cel(e, n) {
      const c = Math.floor((e - ox) / rx), r = Math.floor((n - oy) / ry);
      if (c < 0 || r < 0 || c >= w || r >= h) return null;
      const v = data[r * w + c];
      return geldig(v) ? v : null;
    },
    /** gemiddelde over een vierkant van s m rond (e, n) */
    gem(e, n, s) {
      let t = 0, k = 0;
      for (let a = -s / 2 + 0.5; a < s / 2; a += 1) for (let b = -s / 2 + 0.5; b < s / 2; b += 1) {
        const v = this.cel(e + a, n + b); if (v != null) { t += v; k++; }
      }
      return k ? t / k : null;
    },
  };
}

// ------------------------------------------------------------------ gebouwen
function contouren(g) {
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
}
function schoon(r) {
  const u = [];
  for (const p of r) { const v = u.at(-1); if (!v || Math.hypot(p[0] - v[0], p[1] - v[1]) > 0.02) u.push([p[0], p[1]]); }
  if (u.length > 1 && Math.hypot(u[0][0] - u.at(-1)[0], u[0][1] - u.at(-1)[1]) < 0.02) u.pop();
  return u;
}
function opp(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2; // > 0: tegen de klok in (oost, noord)
}
function zwaartepunt(r) {
  let a = 0, x = 0, y = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
    a += f; x += (r[j][0] + r[i][0]) * f; y += (r[j][1] + r[i][1]) * f;
  }
  if (Math.abs(a) < 1e-9) return r[0];
  return [x / (3 * a), y / (3 * a)];
}
function percentiel(arr, p) {
  const s = Float64Array.from(arr).sort();
  const k = (s.length - 1) * p, lo = Math.floor(k), hi = Math.ceil(k);
  return s[lo] + (s[hi] - s[lo]) * (k - lo);
}

/** Hoogtes per gebouw zoals 3D GRB: H_DTM_MIN, H_DTM_GEM, H_DSM_P99 */
function meetHoogte(rings, dsm, dtm) {
  const [buiten, ...gaten] = rings;
  let e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity;
  for (const [e, n] of buiten) { e0 = Math.min(e0, e); n0 = Math.min(n0, n); e1 = Math.max(e1, e); n1 = Math.max(n1, n); }
  const zs = [], gs = [];
  for (let e = Math.floor(e0) + 0.5; e < e1; e++) for (let n = Math.floor(n0) + 0.5; n < n1; n++) {
    if (!binnenVeelhoek([e, n], buiten) || gaten.some(g => binnenVeelhoek([e, n], g))) continue;
    const s = dsm.cel(e, n), t = dtm.cel(e, n);
    if (s != null) zs.push(s);
    if (t != null) gs.push(t);
  }
  // Heel kleine contouren: neem de cellen onder het zwaartepunt en de hoekpunten.
  if (zs.length < 3 || gs.length < 1) {
    for (const p of [zwaartepunt(buiten), ...buiten]) {
      const s = dsm.cel(p[0], p[1]), t = dtm.cel(p[0], p[1]);
      if (s != null) zs.push(s);
      if (t != null) gs.push(t);
    }
  }
  if (!zs.length || !gs.length) return null;
  const gem = gs.reduce((a, b) => a + b, 0) / gs.length;
  return { min: Math.min(...gs), gem, p99: percentiel(zs, 0.99), cellen: zs.length };
}

class Bouwer {
  constructor(heeftKleur, heeftUV) { this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; this.k = heeftKleur; this.u = heeftUV; }
  punt(x, y, z, nx, ny, nz, kleur, uv) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz);
    if (this.k) this.c.push(...kleur);
    if (this.u) this.uv.push(...uv);
    return this.p.length / 3 - 1;
  }
  get leeg() { return this.i.length === 0; }
}

/** Voegt een extrusie toe: contour in (x, −z)-vlak = (oost, noord) lokaal t.o.v. het tegelmidden. */
function extrudeer(b, rings, onder, boven, kleurMuur) {
  const [buiten, ...gaten] = rings.map(schoon).filter(r => r.length >= 3);
  if (!buiten) return 0;
  const ringen = [opp(buiten) > 0 ? buiten : [...buiten].reverse(),
    ...gaten.map(g => opp(g) > 0 ? [...g].reverse() : g)];
  // dak
  const plat = [], gatIdx = [];
  for (const r of ringen) { if (plat.length) gatIdx.push(plat.length / 2); for (const [x, y] of r) plat.push(x, y); }
  const tri = earcut(plat, gatIdx, 2);
  const basis = b.p.length / 3;
  for (let k = 0; k < plat.length; k += 2) b.punt(plat[k], boven, -plat[k + 1], 0, 1, 0, KLEUREN.dak);
  for (let k = 0; k < tri.length; k += 3) {
    // tegen de klok in in (oost, noord) = van boven gezien voorkant naar boven
    const [p, q, r] = [tri[k], tri[k + 1], tri[k + 2]];
    const ccw = (plat[2 * q] - plat[2 * p]) * (plat[2 * r + 1] - plat[2 * p + 1])
      - (plat[2 * q + 1] - plat[2 * p + 1]) * (plat[2 * r] - plat[2 * p]) > 0;
    b.i.push(basis + p, basis + (ccw ? q : r), basis + (ccw ? r : q));
  }
  // muren: buitenring tegen de klok in, gaten met de klok mee → normaal wijst steeds naar buiten
  for (const r of ringen) {
    for (let k = 0; k < r.length; k++) {
      const [ax, ay] = r[k], [bx, by] = r[(k + 1) % r.length];
      const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
      if (l < 0.05) continue;
      const nx = dy / l, nz = dx / l; // normaal (oost, noord) = (dy, −dx) → three (x, z) = (dy, dx)
      const a = b.punt(ax, onder, -ay, nx, 0, nz, kleurMuur), c = b.punt(bx, onder, -by, nx, 0, nz, kleurMuur);
      const d = b.punt(bx, boven, -by, nx, 0, nz, kleurMuur), e = b.punt(ax, boven, -ay, nx, 0, nz, kleurMuur);
      b.i.push(a, c, d, a, d, e);
    }
  }
  return tri.length / 3 + ringen.reduce((s, r) => s + 2 * r.length, 0);
}

// ------------------------------------------------------------------ OSM-lagen voor de grondtextuur
const STRAAT = {
  motorway: 14, trunk: 13, primary: 11, secondary: 9, tertiary: 8, motorway_link: 7, trunk_link: 7,
  primary_link: 7, secondary_link: 7, tertiary_link: 6, unclassified: 6, residential: 6, living_street: 5,
  road: 6, busway: 6, service: 4, pedestrian: 5, footway: 2.2, path: 1.8, cycleway: 2.2, steps: 2.2,
  track: 3, bridleway: 2,
};
const HOOFD = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link',
  'primary_link', 'secondary_link', 'tertiary_link']);
const VOET = new Set(['pedestrian', 'footway', 'path', 'cycleway', 'steps', 'bridleway', 'track']);
const WATERLOOP = { river: 12, canal: 10, stream: 3, ditch: 1.5, drain: 1.5 };

function getal(v) { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; }

function osmKlassen(features) {
  const lijnen = [], vlakken = [];
  const naar = c => l72.forward(c);
  const vlak = (soort, g, orde) => {
    const ps = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of ps) vlakken.push({ soort, orde, rings: p.map(r => r.map(naar)) });
  };
  const lijn = (soort, g, breedte, orde) => {
    const ls = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of ls) lijnen.push({ soort, breedte, orde, pts: l.map(naar) });
  };
  for (const f of features) {
    const p = f.properties, g = f.geometry;
    const isVlak = /Polygon/.test(g.type);
    if (p.highway) {
      if (p.tunnel === 'yes' || (getal(p.layer) ?? 0) < 0 || p.location === 'underground') continue;
      if (isVlak) { vlak(VOET.has(p.highway) ? 'plein' : 'straatvlak', g, 5); continue; }
      let b = STRAAT[p.highway]; if (!b) continue;
      if (p.highway === 'service' && /driveway|parking_aisle|alley/.test(p.service || '')) b = 3;
      const w = getal(p.width); if (w && w > 1 && w < 40) b = w;
      const soort = HOOFD.has(p.highway) ? 'hoofdstraat' : VOET.has(p.highway) ? 'voetpad' : 'straat';
      lijn(soort, g, b, soort === 'hoofdstraat' ? 9 : soort === 'straat' ? 8 : 7);
    } else if (p.waterway) {
      if (p.tunnel || p.covered === 'yes') continue;
      if (isVlak) { vlak('water', g, 4); continue; }
      const b = getal(p.width) ?? WATERLOOP[p.waterway]; if (!b) continue;
      lijn('water', g, b, 4);
    } else if (p.natural === 'water') vlak('water', g, 4);
    else if (p.railway) lijn('spoor', g, 4, 6);
    else if (p.amenity === 'parking') vlak('parking', g, 3);
    else if (p.natural === 'wood' || p.landuse === 'forest') vlak('bos', g, 2);
    else if (p.leisure === 'pitch' || p.leisure === 'playground') vlak('sport', g, 3);
    else if (p.leisure || p.landuse || p.natural) vlak('groen', g, 1);
  }
  return { lijnen, vlakken };
}

// Rechthoek-toets op de omhullende (snel filteren per tegel).
function omhul(pts) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  return [a, b, c, d];
}
const raakt = (bb, e0, n0, e1, n1, m) => bb[2] >= e0 - m && bb[0] <= e1 + m && bb[3] >= n0 - m && bb[1] <= n1 + m;

// ------------------------------------------------------------------ glb schrijven
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function schrijfGlb(pad, delen, midden, naam) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(naam);
  const knoop = doc.createNode(naam).setTranslation(midden);
  scene.addChild(knoop);
  for (const [deelNaam, b] of Object.entries(delen)) {
    if (!b || b.leeg) continue;
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.p)).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.n)).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(
        b.p.length / 3 > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i)).setBuffer(buffer))
      .setMaterial(doc.createMaterial(deelNaam).setRoughnessFactor(0.95).setMetallicFactor(0));
    if (b.k) prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.c)).setBuffer(buffer));
    if (b.u) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(b.uv)).setBuffer(buffer));
    const mesh = doc.createMesh(deelNaam).addPrimitive(prim);
    knoop.addChild(doc.createNode(deelNaam).setMesh(mesh));
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizeColor: 8, quantizeNormal: 8, quantizePosition: 14 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const bin = await io.writeBinary(doc);
  writeFileSync(pad, bin);
  return bin.length;
}

// ------------------------------------------------------------------ hoofdlus
if (existsSync(UIT)) for (const f of readdirSync(UIT)) rmSync(join(UIT, f));
mkdirSync(UIT, { recursive: true });

// Grondlagen: OSM als data/osm-centrum.geojson er is, anders de GRB-lagen uit bronnen/grond
// (wegbaan, watervlak, spoorbaan).
const osmPad = process.env.OSM || join(hier, '..', 'data', 'osm-centrum.geojson');
const GRONDBRON = existsSync(osmPad) && process.env.GROND !== 'grb' ? 'osm' : 'grb';
const osm = GRONDBRON === 'osm' ? JSON.parse(readFileSync(osmPad, 'utf8')) : { features: [] };
const { lijnen, vlakken } = osmKlassen(osm.features);
for (const o of lijnen) o.bb = omhul(o.pts);
for (const o of vlakken) o.bb = omhul(o.rings[0]);
console.log(`Grondlagen uit ${GRONDBRON.toUpperCase()}; ${tegels.length} tegels`);

function grbGrond(naam) {
  const d = JSON.parse(readFileSync(join(BRON, 'grond', naam + '.json'), 'utf8'));
  const uit = [];
  const voeg = (soort, g, orde) => {
    const ps = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of ps) uit.push({ soort, orde, rings: p });
  };
  for (const o of d.WTZ) voeg('water', o.g, 4);
  for (const o of d.SBN) voeg('spoor', o.g, 6);
  for (const o of d.WBN) voeg(o.p.TYPE === 1 ? 'kruispunt' : 'straat', o.g, 8);
  return uit.sort((a, b) => a.orde - b.orde);
}

const index = {
  versie: 1,
  grond: GRONDBRON,
  bron: [
    ...(GRONDBRON === 'osm' ? ['Straten, water en groen: © OpenStreetMap contributors (ODbL)']
      : ['Wegbaan, watervlak en spoor: GRB, Digitaal Vlaanderen']),
    'Gebouwen: GRB (Grootschalig Referentie Bestand Vlaanderen), Digitaal Vlaanderen',
    'Hoogtes en terrein: Digitaal Hoogtemodel Vlaanderen II (DSM en DTM 1 m), Digitaal Vlaanderen',
  ],
  gemaakt: new Date().toISOString(),
  osm_basis: osm.osm_basis,
  oorsprong: { lambert72: [+E0.toFixed(2), +N0.toFixed(2)], ...GEBIED },
  tegel: TEGEL,
  ring: ring.omhulsel.map(([e, n]) => [+(e - E0).toFixed(1), +(-(n - N0)).toFixed(1)]),
  tegels: [],
};

// Standpunten: zwaartepunt van de genoemde pleinen (voetgangersvlak of lijn met die naam).
const PLEKNAMEN = { grotemarkt: /^Grote Markt$/i, oudemarkt: /^Oude Markt$/i, ladeuzeplein: /^(Mgr\.? |Monseigneur )?Ladeuzeplein$/i,
  martelarenplein: /^Martelarenplein$/i };
const plekken = {};
if (GRONDBRON === 'grb') {
  // zwaartepunt van alle wegasvertices met die straatnaam
  const som = {};
  for (const t of tegels) {
    const d = JSON.parse(readFileSync(join(BRON, 'grond', tegelNaam(t) + '.json'), 'utf8'));
    for (const o of d.Wegsegment) for (const [sleutel, re] of Object.entries(PLEKNAMEN)) {
      if (![o.p.LSTRNM, o.p.RSTRNM].some(n => n && re.test(n)) || !o.g) continue;
      const s = som[sleutel] ??= { e: 0, n: 0, k: 0, gezien: new Set() };
      if (s.gezien.has(o.p.UIDN)) continue;
      s.gezien.add(o.p.UIDN);
      for (const [e, n] of o.g.coordinates) { s.e += e; s.n += n; s.k++; }
    }
  }
  for (const [sleutel, s] of Object.entries(som)) plekken[sleutel] = { e: s.e / s.k, n: s.n / s.k };
}
for (const [sleutel, re] of Object.entries(PLEKNAMEN)) {
  if (GRONDBRON === 'grb') break;
  const kand = osm.features.filter(f => f.properties.name && re.test(f.properties.name) && f.properties.highway);
  const vlak = kand.find(f => /Polygon/.test(f.geometry.type));
  const f = vlak || kand[0];
  if (!f) { console.warn('plek niet gevonden:', sleutel); continue; }
  const pts = (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.type === 'MultiPolygon'
    ? f.geometry.coordinates[0][0] : f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.coordinates[0]).map(c => l72.forward(c));
  const z = vlak ? zwaartepunt(pts) : pts[Math.floor(pts.length / 2)];
  plekken[sleutel] = { e: z[0], n: z[1] };
}
index.plekken = {};

let totaalGebouwen = 0, totaalBytes = 0, zonderHoogte = 0;
for (const t of tegels) {
  const naam = tegelNaam(t);
  const [e0, n0, e1, n1] = [t.i * TEGEL, t.j * TEGEL, (t.i + 1) * TEGEL, (t.j + 1) * TEGEL];
  const me = (e0 + e1) / 2, mn = (n0 + n1) / 2;
  const midden = [me - E0, 0, -(mn - N0)];
  const dsm = await leesRaster(join(BRON, 'dhmv', `${naam}-DSM.tif`));
  const dtm = await leesRaster(join(BRON, 'dhmv', `${naam}-DTM.tif`));
  const grb = JSON.parse(readFileSync(join(BRON, 'grb', naam + '.json'), 'utf8'));

  // --- terrein (raster van RASTERSTAP m), met een sokkelrand rondom
  const N = TEGEL / RASTERSTAP + 1;
  const terrein = new Bouwer(false, true);
  const hgt = new Float32Array(N * N);
  let som = 0, k = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const v = dtm.gem(e0 + c * RASTERSTAP, n0 + r * RASTERSTAP, 3);
    hgt[r * N + c] = v ?? NaN; if (v != null) { som += v; k++; }
  }
  const gemTerrein = k ? som / k : 30;
  for (let q = 0; q < hgt.length; q++) if (Number.isNaN(hgt[q])) hgt[q] = gemTerrein;
  const H = (c, r) => hgt[Math.min(N - 1, Math.max(0, r)) * N + Math.min(N - 1, Math.max(0, c))];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const nx = (H(c - 1, r) - H(c + 1, r)) / (2 * RASTERSTAP), nn = (H(c, r - 1) - H(c, r + 1)) / (2 * RASTERSTAP);
    const l = Math.hypot(nx, 1, nn);
    const e = e0 + c * RASTERSTAP - me, n = n0 + r * RASTERSTAP - mn;
    terrein.punt(e, H(c, r), -n, nx / l, 1 / l, -nn / l, null, [c / (N - 1), 1 - r / (N - 1)]);
  }
  for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
    const a = r * N + c, b = a + 1, d = a + N, e = d + 1;
    terrein.i.push(a, b, e, a, e, d);
  }
  let laagste = Infinity; for (const v of hgt) laagste = Math.min(laagste, v);
  const sokkelOnder = Math.floor(laagste) - 6;
  const sokkel = new Bouwer(true, false);
  const rand = [];
  for (let c = 0; c < N - 1; c++) rand.push([c, 0, c + 1, 0, 0, -1]);           // zuid: normaal naar −noord = +z
  for (let r = 0; r < N - 1; r++) rand.push([N - 1, r, N - 1, r + 1, 1, 0]);     // oost
  for (let c = N - 1; c > 0; c--) rand.push([c, N - 1, c - 1, N - 1, 0, 1]);    // noord
  for (let r = N - 1; r > 0; r--) rand.push([0, r, 0, r - 1, -1, 0]);           // west
  for (const [c0, r0, c1, r1, ne, nn] of rand) {
    const x0 = e0 + c0 * RASTERSTAP - me, y0 = n0 + r0 * RASTERSTAP - mn, x1 = e0 + c1 * RASTERSTAP - me, y1 = n0 + r1 * RASTERSTAP - mn;
    const a = sokkel.punt(x0, sokkelOnder, -y0, ne, 0, -nn, KLEUREN.sokkel), b = sokkel.punt(x1, sokkelOnder, -y1, ne, 0, -nn, KLEUREN.sokkel);
    const c = sokkel.punt(x1, H(c1, r1), -y1, ne, 0, -nn, KLEUREN.sokkel), d = sokkel.punt(x0, H(c0, r0), -y0, ne, 0, -nn, KLEUREN.sokkel);
    sokkel.i.push(a, b, c, a, c, d);
  }

  // --- gebouwen (alleen die waarvan het zwaartepunt in deze tegel en binnen de ring ligt)
  const gebouwen = new Bouwer(true, false);
  let aantal = 0, maxH = 0, driehoeken = 0;
  const kies = [
    ...grb.GBG.map(o => [o, KLEUREN.gbg]),
    ...grb.GBA.filter(o => [1, 2, 7].includes(o.p.TYPE)).map(o => [o, KLEUREN.gba]),
    ...grb.KNW.filter(o => [7, 8, 9, 11].includes(o.p.TYPE)).map(o => [o, KLEUREN.knw]),
  ];
  for (const [o, kleur] of kies) {
    for (const poly of contouren(o.g)) {
      const buiten = schoon(poly[0]);
      if (buiten.length < 3 || Math.abs(opp(buiten)) < 2) continue;
      const z = zwaartepunt(buiten);
      if (z[0] < e0 || z[0] >= e1 || z[1] < n0 || z[1] >= n1) continue;
      if (!binnenRing(z, ring.omhulsel)) continue;
      const h = meetHoogte(poly, dsm, dtm);
      let onder, boven;
      if (h) { onder = h.min - 0.3; boven = Math.max(h.p99, h.gem + 2.5); }
      else { zonderHoogte++; onder = gemTerrein - 0.3; boven = gemTerrein + 9; }
      const lokaal = poly.map(r => r.map(([e, n]) => [e - me, n - mn]));
      driehoeken += extrudeer(gebouwen, lokaal, onder, boven, kleur);
      aantal++; maxH = Math.max(maxH, boven);
    }
  }

  // --- OSM-lagen voor de textuur, in tegelcoördinaten (meter vanaf de zuidwesthoek, 0.1 m)
  const M = 10; // marge in m, zodat lijnen over de rand netjes doorlopen
  const r1 = v => Math.round(v * 10) / 10;
  const tex = {
    l: lijnen.filter(o => raakt(o.bb, e0, n0, e1, n1, M + o.breedte))
      .sort((a, b) => a.orde - b.orde)
      .map(o => [o.soort, o.breedte, o.pts.flatMap(([e, n]) => [r1(e - e0), r1(n - n0)])]),
    v: (GRONDBRON === 'grb' ? grbGrond(naam) : vlakken.filter(o => raakt(o.bb, e0, n0, e1, n1, M)))
      .sort((a, b) => a.orde - b.orde)
      .map(o => [o.soort, o.rings.map(r => r.flatMap(([e, n]) => [r1(e - e0), r1(n - n0)]))]),
  };
  writeFileSync(join(UIT, naam + '.json'), JSON.stringify(tex));
  for (const [sleutel, q] of Object.entries(plekken)) {
    if (q.e < e0 || q.e >= e1 || q.n < n0 || q.n >= n1) continue;
    index.plekken[sleutel] = [+(q.e - E0).toFixed(1), +(-(q.n - N0)).toFixed(1), +(dtm.gem(q.e, q.n, 5) ?? gemTerrein).toFixed(1)];
  }

  const bytes = await schrijfGlb(join(UIT, naam + '.glb'), { terrein, sokkel, gebouwen }, midden, naam);
  const jsonBytes = Buffer.byteLength(JSON.stringify(tex));
  totaalGebouwen += aantal; totaalBytes += bytes + jsonBytes;
  index.tegels.push({
    naam, i: t.i, j: t.j,
    midden: [+midden[0].toFixed(2), +midden[2].toFixed(2)],
    hoogte: [+laagste.toFixed(1), +Math.max(maxH, laagste).toFixed(1)],
    terrein: +gemTerrein.toFixed(1),
    gebouwen: aantal, driehoeken: driehoeken + 2 * (N - 1) * (N - 1),
    bytes: bytes + jsonBytes,
  });
  console.log(`${naam}: ${aantal} gebouwen, ${(bytes / 1024).toFixed(0)} KB glb + ${(jsonBytes / 1024).toFixed(0)} KB osm`);
}
writeFileSync(join(UIT, 'index.json'), JSON.stringify(index));
console.log(`\nKlaar: ${index.tegels.length} tegels, ${totaalGebouwen} gebouwen (${zonderHoogte} zonder gemeten hoogte), `
  + `${(totaalBytes / 1048576).toFixed(2)} MB`);
