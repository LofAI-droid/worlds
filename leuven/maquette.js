// Leuven-maquette: OSM-gebouwen, straten, water en parken rond de Grote Markt en de Oude Markt.
// Alles wordt in een handvol BufferGeometries samengevoegd (weinig tekenopdrachten).
//
// Assenstelsel (meters): x = oost, y = omhoog, z = −noord, oorsprong = GEBIED-middelpunt,
// gemeten in Lambert 72 (EPSG:31370) zodat 3D GRB (fase 2) er zonder omweg op past.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import proj4 from 'proj4';
import { GEBIED, LAMBERT72 } from './gebied.js';

const H = GEBIED.half;
const param = new URLSearchParams(location.search);

// ---------------------------------------------------------------- stijl (neutraal)
const KLEUR = {
  achter: 0xeceef0,
  grond: 0xe3e0d9,
  sokkel: 0xb9b4a9,
  park: 0xc6d6b1,
  water: 0xa6c2d2,
  plein: 0xd2ccbf,
  voetpad: 0xd0ccc3,
  straat: 0xbcb8af,
  hoofdstraat: 0xa9a59c,
  muur: 0xd8d6d1,
  dak: 0xf3f2ef,
  rand: 0x6f6d69,
};

// Breedte (m) per straattype; de tag width gaat voor.
const STRAATBREEDTE = {
  motorway: 14, trunk: 13, primary: 11, secondary: 9, tertiary: 8,
  motorway_link: 7, trunk_link: 7, primary_link: 7, secondary_link: 7, tertiary_link: 6,
  unclassified: 6, residential: 6, living_street: 5, road: 6, service: 4, busway: 6,
  pedestrian: 6, footway: 2.5, path: 2, cycleway: 2.5, steps: 2.5, track: 3, bridleway: 2,
};
const HOOFDSTRATEN = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const VOETPADEN = new Set(['pedestrian', 'footway', 'path', 'cycleway', 'steps', 'bridleway', 'track']);
const WATERBREEDTE = { river: 12, canal: 10, stream: 3, ditch: 1.5, drain: 1.5 };

// Hoogtes van de vlakke lagen boven de grond (vermijdt flikkeren).
const LAAG = { park: 0.04, water: 0.08, plein: 0.10, voetpad: 0.12, straat: 0.15, hoofdstraat: 0.18 };

const STANDAARDHOOGTE = 9;
const VERDIEPING = 3;

// ---------------------------------------------------------------- projectie
const naarL72 = proj4('EPSG:4326', LAMBERT72);
const [E0, N0] = naarL72.forward([GEBIED.lon, GEBIED.lat]);
/** lon/lat → lokale [oost, noord] in meter */
function lokaal([lon, lat]) {
  const [e, n] = naarL72.forward([lon, lat]);
  return [e - E0, n - N0];
}

// ---------------------------------------------------------------- hulpjes
function getal(v) {
  if (v == null) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function ring(coords) {
  const r = [];
  for (const c of coords) {
    const p = lokaal(c);
    const v = r[r.length - 1];
    if (!v || Math.hypot(p[0] - v[0], p[1] - v[1]) > 0.01) r.push(p);
  }
  if (r.length > 1) {
    const a = r[0], b = r[r.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01) r.pop();
  }
  return r;
}
function polygonen(geom) {
  if (geom.type === 'Polygon') return [geom.coordinates.map(ring)];
  if (geom.type === 'MultiPolygon') return geom.coordinates.map(p => p.map(ring));
  return [];
}
function lijnen(geom) {
  if (geom.type === 'LineString') return [geom.coordinates.map(lokaal)];
  if (geom.type === 'MultiLineString') return geom.coordinates.map(l => l.map(lokaal));
  return [];
}
function oppervlakte(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
}
function zwaartepunt(r) {
  let x = 0, y = 0;
  for (const p of r) { x += p[0]; y += p[1]; }
  return [x / r.length, y / r.length];
}
function binnenRing([x, y], r) {
  let in_ = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_;
  }
  return in_;
}
const binnenGebied = ([x, y], m = 0) => Math.abs(x) <= H + m && Math.abs(y) <= H + m;

// Sutherland–Hodgman: knip een ring op het vierkant [−H, H]².
function knipRing(r) {
  const randen = [
    [p => p[0] >= -H, (a, b) => snij(a, b, 0, -H)],
    [p => p[0] <= H, (a, b) => snij(a, b, 0, H)],
    [p => p[1] >= -H, (a, b) => snij(a, b, 1, -H)],
    [p => p[1] <= H, (a, b) => snij(a, b, 1, H)],
  ];
  let uit = r;
  for (const [binnen, sn] of randen) {
    const in_ = uit; uit = [];
    for (let i = 0; i < in_.length; i++) {
      const a = in_[(i + in_.length - 1) % in_.length], b = in_[i];
      if (binnen(b)) { if (!binnen(a)) uit.push(sn(a, b)); uit.push(b); }
      else if (binnen(a)) uit.push(sn(a, b));
    }
    if (!uit.length) break;
  }
  return uit;
}
function snij(a, b, as, w) {
  const t = (w - a[as]) / (b[as] - a[as]);
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}
// Liang–Barsky per segment: knip een polyline op het vierkant, geeft losse stukken terug.
function knipLijn(l) {
  const stukken = [];
  let huidig = null;
  for (let i = 0; i < l.length - 1; i++) {
    const [x0, y0] = l[i], [x1, y1] = l[i + 1];
    const dx = x1 - x0, dy = y1 - y0;
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, x0 + H], [dx, H - x0], [-dy, y0 + H], [dy, H - y0]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; }
      else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { huidig = null; continue; }
    const a = [x0 + t0 * dx, y0 + t0 * dy], b = [x0 + t1 * dx, y0 + t1 * dy];
    if (!huidig || t0 > 0) { huidig = [a]; stukken.push(huidig); }
    huidig.push(b);
    if (t1 < 1) huidig = null;
  }
  return stukken.filter(s => s.length > 1);
}

function vorm(rings) {
  // THREE.Shape in het vlak (oost, noord); buitenring tegen de klok in, gaten met de klok mee.
  const [buiten, ...gaten] = rings;
  const pad = r => r.map(([x, y]) => new THREE.Vector2(x, y));
  const s = new THREE.Shape(pad(oppervlakte(buiten) > 0 ? buiten : [...buiten].reverse()));
  for (const g of gaten) if (g.length >= 3) s.holes.push(new THREE.Path(pad(oppervlakte(g) > 0 ? [...g].reverse() : g)));
  return s;
}

function kleurAttribuut(geo, kleur) {
  const n = geo.attributes.position.count, c = new Float32Array(n * 3);
  const k = new THREE.Color(kleur);
  for (let i = 0; i < n; i++) { c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
function alleenPositie(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const naam of Object.keys(g.attributes)) if (naam !== 'position') g.deleteAttribute(naam);
  return g;
}

// ---------------------------------------------------------------- gebouwen
function hoogtes(p) {
  let h = getal(p.height);
  const lv = getal(p['building:levels']), dlv = getal(p['roof:levels']) || 0;
  if (h == null && lv != null) h = (lv + dlv) * VERDIEPING;
  let min = getal(p.min_height);
  if (min == null) { const ml = getal(p['building:min_level']); min = ml != null ? ml * VERDIEPING : 0; }
  if (p.building === 'roof' || p['building:part'] === 'roof') {
    if (h == null) h = 4;
    if (!min) min = Math.max(h - 1, 2.5);
  }
  if (h == null) h = STANDAARDHOOGTE;
  if (h <= min) h = min + 1;
  return [min, h];
}

function bouwGebouwen(features) {
  const gebouwen = [], delen = [];
  for (const f of features) {
    const p = f.properties;
    if (!(p.building || p['building:part'])) continue;
    if (p.location === 'underground' || (getal(p.layer) ?? 0) < 0 || p.building === 'no') continue;
    for (const rings of polygonen(f.geometry)) {
      if (!rings[0] || rings[0].length < 3 || Math.abs(oppervlakte(rings[0])) < 1) continue;
      const m = zwaartepunt(rings[0]);
      if (!binnenGebied(m)) continue;
      const ding = { p, rings, m, id: String(f.properties.id) };
      (p['building:part'] && p['building:part'] !== 'no' ? delen : gebouwen).push(ding);
    }
  }
  // Een gebouw met building:parts tekenen we niet zelf: de delen nemen het over.
  const omhul = r => r.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)],
    [Infinity, Infinity, -Infinity, -Infinity]);
  for (const d of delen) d.b = omhul(d.rings[0]);
  const teTekenen = [...delen];
  let vervangen = 0;
  for (const g of gebouwen) {
    const b = omhul(g.rings[0]);
    const heeftDelen = delen.some(d => d.m[0] >= b[0] && d.m[0] <= b[2] && d.m[1] >= b[1] && d.m[1] <= b[3]
      && binnenRing(d.m, g.rings[0]));
    if (heeftDelen) vervangen++; else teTekenen.push(g);
  }

  const stukken = [];
  const muur = new THREE.Color(KLEUR.muur), dak = new THREE.Color(KLEUR.dak), tint = new THREE.Color();
  for (const g of teTekenen) {
    const [min, h] = hoogtes(g.p);
    let geo;
    try {
      geo = new THREE.ExtrudeGeometry(vorm(g.rings), { depth: h - min, bevelEnabled: false, steps: 1, curveSegments: 1 });
    } catch { continue; }
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, min, 0);
    geo.deleteAttribute('uv');
    // Daken licht, muren iets donkerder; per gebouw een heel kleine variatie.
    const v = (hash(g.id) - 0.5) * 0.06;
    const nrm = geo.attributes.normal, n = nrm.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const ny = nrm.getY(i);
      tint.copy(ny > 0.5 ? dak : muur).offsetHSL(0, 0, v);
      if (ny < -0.5) tint.multiplyScalar(0.7);
      c[i * 3] = tint.r; c[i * 3 + 1] = tint.g; c[i * 3 + 2] = tint.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    stukken.push(geo);
  }
  const samen = stukken.length ? mergeGeometries(stukken, false) : new THREE.BufferGeometry();
  stukken.forEach(s => s.dispose());
  return { geo: samen, aantal: teTekenen.length, vervangen };
}

// ---------------------------------------------------------------- vlakke lagen
function lint(l, breedte, y) {
  // Driehoeksstrook langs de polyline, met verstekhoeken (begrensd).
  const n = l.length, pos = [];
  const half = breedte / 2;
  const off = [];
  for (let i = 0; i < n; i++) {
    const a = l[Math.max(0, i - 1)], b = l[i], c = l[Math.min(n - 1, i + 1)];
    let d1x = b[0] - a[0], d1y = b[1] - a[1], d2x = c[0] - b[0], d2y = c[1] - b[1];
    const l1 = Math.hypot(d1x, d1y) || 1, l2 = Math.hypot(d2x, d2y) || 1;
    d1x /= l1; d1y /= l1; d2x /= l2; d2y /= l2;
    if (i === 0) { d1x = d2x; d1y = d2y; }
    if (i === n - 1) { d2x = d1x; d2y = d1y; }
    let nx = -(d1y + d2y), ny = d1x + d2x;
    const ln = Math.hypot(nx, ny);
    if (ln < 1e-6) { nx = -d1y; ny = d1x; } else { nx /= ln; ny /= ln; }
    const cos = Math.max(0.4, nx * -d1y + ny * d1x);
    off.push([nx * half / cos, ny * half / cos]);
  }
  for (let i = 0; i < n - 1; i++) {
    const [ax, ay] = l[i], [bx, by] = l[i + 1], [oax, oay] = off[i], [obx, oby] = off[i + 1];
    const L = [ax + oax, ay + oay], R = [ax - oax, ay - oay], L2 = [bx + obx, by + oby], R2 = [bx - obx, by - oby];
    // (oost, noord) → three (x, y, −z)
    for (const [x, nn] of [R, L2, L, R, R2, L2]) pos.push(x, y, -nn);
  }
  // eenvoudige ronde aansluiting: een schijfje op elk eindpunt, zodat kruispunten dicht zijn
  for (const p of [l[0], l[n - 1]]) {
    if (Math.abs(p[0]) > H - half || Math.abs(p[1]) > H - half) continue; // niet over de rand
    const st = 8;
    for (let k = 0; k < st; k++) {
      const a0 = (k / st) * Math.PI * 2, a1 = ((k + 1) / st) * Math.PI * 2;
      pos.push(p[0], y, -p[1], p[0] + Math.cos(a1) * half, y, -(p[1] + Math.sin(a1) * half),
        p[0] + Math.cos(a0) * half, y, -(p[1] + Math.sin(a0) * half));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function vlak(rings, y) {
  const geknipt = rings.map(knipRing).filter(r => r.length >= 3 && Math.abs(oppervlakte(r)) > 0.5);
  if (!geknipt.length) return null;
  // Een gat dat buiten het vierkant viel, valt weg; de buitenring moet blijven bestaan.
  if (knipRing(rings[0]).length < 3) return null;
  let geo;
  try { geo = new THREE.ShapeGeometry(vorm(geknipt), 1); } catch { return null; }
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  return alleenPositie(geo);
}

function bouwVlakken(features) {
  const stukken = [];
  // Vlakke stukken krijgen een normaal recht omhoog; de sokkel houdt zijn eigen normalen.
  const voeg = (geo, kleur, eigenNormalen = false) => {
    if (!geo) return;
    let g;
    if (eigenNormalen) { g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); }
    else {
      g = alleenPositie(geo);
      // Elke vlakke driehoek moet naar boven kijken (tegen de klok in, van boven gezien).
      const a = g.attributes.position.array;
      for (let i = 0; i < a.length; i += 9) {
        const ux = a[i + 3] - a[i], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vz = a[i + 8] - a[i + 2];
        if (uz * vx - ux * vz < 0) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
      }
      const n = new Float32Array(g.attributes.position.count * 3);
      for (let i = 1; i < n.length; i += 3) n[i] = 1;
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    }
    stukken.push(kleurAttribuut(g, kleur));
  };
  let straten = 0;
  for (const f of features) {
    const p = f.properties, gm = f.geometry;
    if (p.building || p['building:part']) continue;
    if (p.leisure === 'park') {
      for (const r of polygonen(gm)) voeg(vlak(r, LAAG.park), KLEUR.park);
    } else if (p.natural === 'water') {
      for (const r of polygonen(gm)) voeg(vlak(r, LAAG.water), KLEUR.water);
    } else if (p.waterway) {
      if (p.tunnel || p.covered === 'yes') continue; // overwelfde Dijle: niet zichtbaar
      const b = getal(p.width) ?? WATERBREEDTE[p.waterway];
      if (!b) continue;
      for (const l of lijnen(gm)) for (const s of knipLijn(l)) voeg(lint(s, b, LAAG.water), KLEUR.water);
    } else if (p.highway) {
      const t = p.highway;
      if (p.tunnel === 'yes' || (getal(p.layer) ?? 0) < 0) continue;
      if (gm.type === 'Polygon' || gm.type === 'MultiPolygon') {
        for (const r of polygonen(gm)) voeg(vlak(r, LAAG.plein), KLEUR.plein);
        continue;
      }
      let b = STRAATBREEDTE[t];
      if (!b) continue;
      if (t === 'service' && (p.service === 'driveway' || p.service === 'parking_aisle' || p.service === 'alley')) b = 3;
      const w = getal(p.width); if (w && w > 1 && w < 40) b = w;
      const soort = HOOFDSTRATEN.has(t) ? 'hoofdstraat' : VOETPADEN.has(t) ? 'voetpad' : 'straat';
      for (const l of lijnen(gm)) for (const s of knipLijn(l)) { voeg(lint(s, b, LAAG[soort]), KLEUR[soort]); straten++; }
    }
  }
  // Grond en sokkel van de maquette
  // Grond en sokkel in één doos: de bovenkant is de grond (y = 0), de zijkanten de sokkel.
  const sokkel = new THREE.BoxGeometry(2 * H, 8, 2 * H).translate(0, -4, 0);
  voeg(sokkel, KLEUR.sokkel, true);
  const sk = stukken[stukken.length - 1], kn = sk.attributes.normal, kc = sk.attributes.color;
  const grondKleur = new THREE.Color(KLEUR.grond);
  for (let i = 0; i < kn.count; i++) if (kn.getY(i) > 0.5) kc.setXYZ(i, grondKleur.r, grondKleur.g, grondKleur.b);
  const geo = mergeGeometries(stukken, false);
  stukken.forEach(s => s.dispose());
  return { geo, straten };
}

// ---------------------------------------------------------------- scène
const doek = document.getElementById('doek');
const renderer = new THREE.WebGLRenderer({ canvas: doek, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = param.get('schaduw') !== 'uit';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(KLEUR.achter);
scene.fog = new THREE.Fog(KLEUR.achter, 900, 2600);

const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 5000);

scene.add(new THREE.HemisphereLight(0xffffff, 0xc9c4ba, 1.6));
const zon = new THREE.DirectionalLight(0xffffff, 2.2);
zon.position.set(-220, 380, 160); // uit het zuidwesten
zon.castShadow = true;
zon.shadow.mapSize.set(+(param.get('schaduwkaart') || 2048), +(param.get('schaduwkaart') || 2048));
Object.assign(zon.shadow.camera, { left: -H - 40, right: H + 40, top: H + 40, bottom: -H - 40, near: 50, far: 1200 });
zon.shadow.bias = +(param.get('bias') ?? -0.0005);
zon.shadow.normalBias = +(param.get('nbias') ?? 0.3);
scene.add(zon, zon.target);

// ---------------------------------------------------------------- bediening
const orbit = new OrbitControls(camera, doek);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.minDistance = 8;
orbit.maxDistance = 1800;
orbit.screenSpacePanning = false;

let modus = 'draaien';
const vlieg = { yaw: 0, pitch: 0, toetsen: new Set(), slepen: null };

function zetModus(m) {
  modus = m;
  document.getElementById('modus').textContent = 'Modus: ' + m;
  document.querySelectorAll('#hulp [data-modus]').forEach(e => { e.hidden = e.dataset.modus !== m; });
  if (m === 'vliegen') {
    orbit.enabled = false;
    const d = new THREE.Vector3(); camera.getWorldDirection(d);
    vlieg.yaw = Math.atan2(-d.x, -d.z);
    vlieg.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
  } else {
    // nieuw draaipunt: waar de kijkrichting de grond raakt, anders 150 m vooruit
    const d = new THREE.Vector3(); camera.getWorldDirection(d);
    const t = d.y < -0.05 ? -camera.position.y / d.y : 150;
    orbit.target.copy(camera.position).addScaledVector(d, Math.min(t, 600));
    orbit.target.y = Math.max(0, orbit.target.y);
    orbit.enabled = true;
    orbit.update();
  }
}

doek.addEventListener('pointerdown', e => {
  if (modus !== 'vliegen') return;
  vlieg.slepen = { x: e.clientX, y: e.clientY, id: e.pointerId };
  doek.setPointerCapture(e.pointerId);
});
doek.addEventListener('pointermove', e => {
  if (modus !== 'vliegen' || !vlieg.slepen || vlieg.slepen.id !== e.pointerId) return;
  const dx = e.clientX - vlieg.slepen.x, dy = e.clientY - vlieg.slepen.y;
  vlieg.slepen.x = e.clientX; vlieg.slepen.y = e.clientY;
  vlieg.yaw -= dx * 0.004;
  vlieg.pitch = THREE.MathUtils.clamp(vlieg.pitch - dy * 0.004, -1.5, 1.5);
});
const stopSlepen = () => { vlieg.slepen = null; };
doek.addEventListener('pointerup', stopSlepen);
doek.addEventListener('pointercancel', stopSlepen);
doek.addEventListener('wheel', e => {
  if (modus !== 'vliegen') return;
  e.preventDefault();
  const d = new THREE.Vector3(); camera.getWorldDirection(d);
  camera.position.addScaledVector(d, -e.deltaY * 0.15);
}, { passive: false });

const VLIEGTOETSEN = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'KeyE', 'KeyC', 'ShiftLeft', 'ShiftRight']);
addEventListener('keydown', e => {
  if (e.target.closest?.('input, textarea')) return;
  if (e.code === 'KeyF' && !e.repeat) { zetModus(modus === 'draaien' ? 'vliegen' : 'draaien'); return; }
  if (e.code === 'KeyH' && !e.repeat) { toonHulp(); return; }
  if (/^Digit[1-3]$/.test(e.code)) { gaNaar(['vogel', 'grotemarkt', 'oudemarkt'][+e.code.slice(5) - 1]); return; }
  if (modus === 'vliegen' && VLIEGTOETSEN.has(e.code)) { vlieg.toetsen.add(e.code); e.preventDefault(); }
});
addEventListener('keyup', e => vlieg.toetsen.delete(e.code));
addEventListener('blur', () => vlieg.toetsen.clear());

function vliegStap(dt) {
  const t = vlieg.toetsen;
  const v = (t.has('ShiftLeft') || t.has('ShiftRight') ? 110 : 28) * dt;
  const voor = new THREE.Vector3(-Math.sin(vlieg.yaw) * Math.cos(vlieg.pitch), Math.sin(vlieg.pitch), -Math.cos(vlieg.yaw) * Math.cos(vlieg.pitch));
  const rechts = new THREE.Vector3(Math.cos(vlieg.yaw), 0, -Math.sin(vlieg.yaw));
  const p = camera.position;
  if (t.has('KeyW') || t.has('ArrowUp')) p.addScaledVector(voor, v);
  if (t.has('KeyS') || t.has('ArrowDown')) p.addScaledVector(voor, -v);
  if (t.has('KeyD') || t.has('ArrowRight')) p.addScaledVector(rechts, v);
  if (t.has('KeyA') || t.has('ArrowLeft')) p.addScaledVector(rechts, -v);
  if (t.has('Space') || t.has('KeyE')) p.y += v;
  if (t.has('KeyC')) p.y -= v;
  p.y = THREE.MathUtils.clamp(p.y, 1.7, 1500);
  p.x = THREE.MathUtils.clamp(p.x, -1500, 1500);
  p.z = THREE.MathUtils.clamp(p.z, -1500, 1500);
  camera.lookAt(p.clone().add(voor));
}

// ---------------------------------------------------------------- standpunten
const plekken = {};
function gaNaar(naam) {
  const s = plekken[naam];
  if (!s) return;
  camera.position.set(...s.oog);
  if (modus === 'vliegen') {
    camera.lookAt(...s.doel);
    zetModus('vliegen');
  } else {
    orbit.target.set(...s.doel);
    orbit.update();
  }
}
function zoekNaam(features, regex, voorkeur) {
  const kandidaten = features.filter(f => f.properties.name && regex.test(f.properties.name)
    && (!voorkeur || voorkeur(f.properties)));
  for (const f of kandidaten) {
    const ps = polygonen(f.geometry);
    if (ps.length) return zwaartepunt(ps[0][0]);
    const ls = lijnen(f.geometry);
    if (ls.length) return zwaartepunt(ls[0]);
  }
  return null;
}
function maakPlekken(features) {
  // Uit de data zelf; met vaste coördinaten als terugval.
  const vast = ll => lokaal([ll[1], ll[0]]);
  const gm = zoekNaam(features, /^Grote Markt$/i, p => p.highway) || vast([50.87875, 4.70095]);
  const stadhuis = zoekNaam(features, /stadhuis/i, p => p.building || p['building:part']) || gm;
  const om = zoekNaam(features, /^Oude Markt$/i, p => p.highway) || vast([50.87765, 4.69990]);
  const xz = ([x, n], y = 0) => [x, y, -n];
  // Grote Markt: vanuit het oosten boven de markt, met het Stadhuis en de Sint-Pieterskerk
  // links en rechts in beeld.
  const kerk = zoekNaam(features, /sint-pieterskerk/i, p => p.building || p['building:part']) || gm;
  const midden = [(stadhuis[0] + kerk[0] + gm[0]) / 3, (stadhuis[1] + kerk[1] + gm[1]) / 3];
  plekken.grotemarkt = { oog: xz([midden[0] + 130, midden[1] - 30], 70), doel: xz(midden, 5) };
  // Oude Markt: schuin van boven vanuit het zuidoosten.
  plekken.oudemarkt = { oog: xz([om[0] + 70, om[1] - 90], 80), doel: xz(om, 0) };
  plekken.vogel = { oog: [-260, 330, 360], doel: [0, 0, 0] };
}

// ---------------------------------------------------------------- hulp, info
function toonHulp(aan) {
  const h = document.getElementById('hulp');
  h.hidden = aan === undefined ? !h.hidden : !aan;
}
document.getElementById('hulp-knop').addEventListener('click', () => toonHulp());
document.getElementById('modus').addEventListener('click', () => zetModus(modus === 'draaien' ? 'vliegen' : 'draaien'));
document.querySelectorAll('[data-kijk]').forEach(b => b.addEventListener('click', () => gaNaar(b.dataset.kijk)));

const info = document.getElementById('info');
let statistiek = '';

// ---------------------------------------------------------------- laden
async function start() {
  const t0 = performance.now();
  const antw = await fetch(new URL('data/osm.geojson', import.meta.url));
  if (!antw.ok) throw new Error('data/osm.geojson niet gevonden (' + antw.status + ')');
  const data = await antw.json();
  const features = data.features;

  const gb = bouwGebouwen(features);
  gb.geo.computeBoundingSphere();
  const gebouwMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const gebouwen = new THREE.Mesh(gb.geo, gebouwMat);
  gebouwen.castShadow = gebouwen.receiveShadow = true;
  scene.add(gebouwen);

  const randen = new THREE.LineSegments(new THREE.EdgesGeometry(gb.geo, 30),
    new THREE.LineBasicMaterial({ color: KLEUR.rand, transparent: true, opacity: 0.28 }));
  randen.visible = param.get('randen') !== 'uit';
  scene.add(randen);

  const vl = bouwVlakken(features);
  const vlakken = new THREE.Mesh(vl.geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  vlakken.receiveShadow = true;
  scene.add(vlakken);

  maakPlekken(features);
  const k = (param.get('kijk') || '').split(',').map(Number);
  if (k.length === 6 && k.every(Number.isFinite)) plekken.vrij = { oog: k.slice(0, 3), doel: k.slice(3) };
  gaNaar(plekken.vrij ? 'vrij' : param.get('kijk') || 'vogel');
  if (param.get('modus') === 'vliegen') zetModus('vliegen');

  const dr = n => n.toLocaleString('nl-BE');
  const driehoeken = (gb.geo.attributes.position.count + vl.geo.attributes.position.count) / 3;
  statistiek = `${dr(gb.aantal)} gebouwen(delen) · ${dr(driehoeken | 0)} driehoeken · ${((performance.now() - t0) / 1000).toFixed(1)} s`;
  console.info('maquette', { gebouwen: gb.aantal, vervangenDoorDelen: gb.vervangen, straten: vl.straten, driehoeken, osm: data.osm_basis });
  window.maquette = { scene, camera, renderer, orbit, gebouwen, vlakken, randen, plekken, gaNaar, zetModus };
  document.getElementById('laden').remove();
}

function formaat() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', formaat);
formaat();

const klok = new THREE.Clock();
let fps = 60, infoTijd = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(klok.getDelta(), 0.1);
  if (modus === 'vliegen') vliegStap(dt); else orbit.update();
  renderer.render(scene, camera);
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  if ((infoTijd += dt) > 0.5 && statistiek) {
    infoTijd = 0;
    info.textContent = `${statistiek} · ${renderer.info.render.calls} tekenopdrachten · ${fps.toFixed(0)} fps`;
  }
});

start().catch(err => {
  console.error(err);
  const l = document.getElementById('laden');
  l.textContent = 'Laden mislukt: ' + err.message;
  l.classList.add('fout');
});
