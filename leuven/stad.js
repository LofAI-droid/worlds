// Leuven binnen de ring: LOD1-gebouwen (GRB + DHMV II) op het echte terrein, met straten,
// water en groen uit OpenStreetMap als grondtextuur. Tegels van 250 m laden naargelang de
// afstand tot de camera.
//
// Assen (meter): x = oost, y = hoogte in m TAW, z = −noord; x en z ten opzichte van het
// middelpunt in gebied.js, gemeten in Lambert 72 (EPSG:31370).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const param = new URLSearchParams(location.search);
const BASIS = new URL('tegels/', location.href);
const mobiel = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- stijl (neutraal)
const KLEUR = {
  lucht: 0xe9edf1,
  grond: '#e5e2da',
  groen: '#cbdab6', bos: '#b7cca2', sport: '#d2deba', parking: '#d7d4cc',
  water: '#a9c5d6', plein: '#dcd6ca', straatvlak: '#c6c2ba',
  voetpad: '#d4d0c7', straat: '#bebab1', kruispunt: '#bebab1', hoofdstraat: '#aca89f', spoor: '#9d988f',
  rand: 0x6f6d69,
};
const TEXTUUR = +(param.get('textuur') || (mobiel ? 512 : 1024));
const STRAAL = { min: 650, extra: 400 }; // laadstraal rond het focuspunt; daarbuiten + extra: weg

// ---------------------------------------------------------------- scène
const doek = document.getElementById('doek');
const renderer = new THREE.WebGLRenderer({ canvas: doek, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobiel ? 1.5 : 2));
renderer.shadowMap.enabled = param.get('schaduw') !== 'uit';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.background = new THREE.Color(KLEUR.lucht);
scene.fog = new THREE.Fog(KLEUR.lucht, 2600, 7500);

const camera = new THREE.PerspectiveCamera(50, 1, 1, 9000);

scene.add(new THREE.HemisphereLight(0xffffff, 0xc4bfb4, 1.5));
const zon = new THREE.DirectionalLight(0xffffff, 2.3);
const ZONRICHTING = new THREE.Vector3(-0.45, 0.78, 0.43).normalize(); // uit het zuidwesten, hoog
zon.castShadow = renderer.shadowMap.enabled;
zon.shadow.mapSize.set(mobiel ? 2048 : 4096, mobiel ? 2048 : 4096);
const SCHADUW = 420;
Object.assign(zon.shadow.camera, { left: -SCHADUW, right: SCHADUW, top: SCHADUW, bottom: -SCHADUW, near: 10, far: 2400 });
zon.shadow.bias = -0.0004;
zon.shadow.normalBias = 0.8;
scene.add(zon, zon.target);

const MAT = {
  gebouw: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
  sokkel: new THREE.MeshLambertMaterial({ vertexColors: true }),
  rand: new THREE.LineBasicMaterial({ color: KLEUR.rand, transparent: true, opacity: 0.22 }),
};

// ---------------------------------------------------------------- bediening (zoals fase 1)
const orbit = new OrbitControls(camera, doek);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.minDistance = 10;
orbit.maxDistance = 5000;
orbit.screenSpacePanning = false;

let modus = 'draaien';
const vlieg = { yaw: 0, pitch: 0, toetsen: new Set(), slepen: null };

function zetModus(m) {
  modus = m;
  document.getElementById('modus').textContent = 'Modus: ' + m;
  document.querySelectorAll('#hulp [data-modus]').forEach(e => { e.hidden = e.dataset.modus !== m; });
  const d = new THREE.Vector3(); camera.getWorldDirection(d);
  if (m === 'vliegen') {
    orbit.enabled = false;
    vlieg.yaw = Math.atan2(-d.x, -d.z);
    vlieg.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
  } else {
    const grond = grondHoogte(camera.position.x, camera.position.z) ?? 30;
    const t = d.y < -0.05 ? (grond - camera.position.y) / d.y : 200;
    orbit.target.copy(camera.position).addScaledVector(d, Math.min(t, 1500));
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
  vlieg.yaw -= (e.clientX - vlieg.slepen.x) * 0.004;
  vlieg.pitch = THREE.MathUtils.clamp(vlieg.pitch - (e.clientY - vlieg.slepen.y) * 0.004, -1.5, 1.5);
  vlieg.slepen.x = e.clientX; vlieg.slepen.y = e.clientY;
});
const stopSlepen = () => { vlieg.slepen = null; };
doek.addEventListener('pointerup', stopSlepen);
doek.addEventListener('pointercancel', stopSlepen);
doek.addEventListener('wheel', e => {
  if (modus !== 'vliegen') return;
  e.preventDefault();
  const d = new THREE.Vector3(); camera.getWorldDirection(d);
  camera.position.addScaledVector(d, -e.deltaY * 0.3);
}, { passive: false });

const VLIEGTOETSEN = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'KeyE', 'KeyC', 'ShiftLeft', 'ShiftRight']);
const PLEKTOETSEN = ['vogel', 'grotemarkt', 'oudemarkt', 'ladeuzeplein', 'martelarenplein'];
addEventListener('keydown', e => {
  if (e.target.closest?.('input, textarea')) return;
  if (e.code === 'KeyF' && !e.repeat) { zetModus(modus === 'draaien' ? 'vliegen' : 'draaien'); return; }
  if (e.code === 'KeyH' && !e.repeat) { toonHulp(); return; }
  const cijfer = /^Digit([1-5])$/.exec(e.code);
  if (cijfer) { gaNaar(PLEKTOETSEN[+cijfer[1] - 1]); return; }
  if (modus === 'vliegen' && VLIEGTOETSEN.has(e.code)) { vlieg.toetsen.add(e.code); e.preventDefault(); }
});
addEventListener('keyup', e => vlieg.toetsen.delete(e.code));
addEventListener('blur', () => vlieg.toetsen.clear());

function vliegStap(dt) {
  const t = vlieg.toetsen;
  const hoogte = Math.max(10, camera.position.y - (grondHoogte(camera.position.x, camera.position.z) ?? 0));
  const snel = t.has('ShiftLeft') || t.has('ShiftRight');
  const v = (snel ? 4 : 1) * THREE.MathUtils.clamp(hoogte * 0.6, 22, 250) * dt;
  const voor = new THREE.Vector3(-Math.sin(vlieg.yaw) * Math.cos(vlieg.pitch), Math.sin(vlieg.pitch), -Math.cos(vlieg.yaw) * Math.cos(vlieg.pitch));
  const rechts = new THREE.Vector3(Math.cos(vlieg.yaw), 0, -Math.sin(vlieg.yaw));
  const p = camera.position;
  if (t.has('KeyW') || t.has('ArrowUp')) p.addScaledVector(voor, v);
  if (t.has('KeyS') || t.has('ArrowDown')) p.addScaledVector(voor, -v);
  if (t.has('KeyD') || t.has('ArrowRight')) p.addScaledVector(rechts, v);
  if (t.has('KeyA') || t.has('ArrowLeft')) p.addScaledVector(rechts, -v);
  if (t.has('Space') || t.has('KeyE')) p.y += v;
  if (t.has('KeyC')) p.y -= v;
  const grond = grondHoogte(p.x, p.z);
  if (grond != null) p.y = Math.max(p.y, grond + 1.7);
  p.y = Math.min(p.y, 4000);
  camera.lookAt(p.clone().add(voor));
}

// ---------------------------------------------------------------- tegels
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const tegels = new Map();
let index = null;
let geladenBytes = 0;
const status = { bezig: 0 };
const omlaag = new THREE.Raycaster();
omlaag.ray.direction.set(0, -1, 0);

function tekenTextuur(data) {
  const S = TEXTUUR, s = S / index.tegel;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = KLEUR.grond;
  g.fillRect(0, 0, S, S);
  const px = (x, y) => [x * s, (index.tegel - y) * s];
  for (const [soort, rings] of data.v) {
    g.beginPath();
    for (const r of rings) for (let k = 0; k < r.length; k += 2) {
      const [x, y] = px(r[k], r[k + 1]);
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.fillStyle = KLEUR[soort] || KLEUR.groen;
    g.fill('evenodd');
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [soort, breedte, pts] of data.l) {
    g.beginPath();
    for (let k = 0; k < pts.length; k += 2) {
      const [x, y] = px(pts[k], pts[k + 1]);
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = KLEUR[soort] || KLEUR.straat;
    g.lineWidth = Math.max(1, breedte * s);
    if (soort === 'spoor') g.setLineDash([3 * s, 2 * s]); else g.setLineDash([]);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false; // UV v = 0 ligt aan de noordrand (bovenkant van het canvas)
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

async function laadTegel(t) {
  t.toestand = 'laden';
  status.bezig++;
  try {
    let buf, data;
    if (index.verpakt) {
      // Eén .json per tegel met de glb als base64 (voor hosts die geen .glb serveren).
      const antw = await fetch(new URL(t.naam + '.json', BASIS));
      if (!antw.ok) throw new Error('tegel ' + t.naam + ' niet gevonden');
      const tekst = await antw.text();
      geladenBytes += tekst.length;
      data = JSON.parse(tekst);
      buf = Uint8Array.from(atob(data.glb), c => c.charCodeAt(0)).buffer;
    } else {
      const [glbAntw, jsonAntw] = await Promise.all([
        fetch(new URL(t.naam + '.glb', BASIS)), fetch(new URL(t.naam + '.json', BASIS))]);
      if (!glbAntw.ok || !jsonAntw.ok) throw new Error('tegel ' + t.naam + ' niet gevonden');
      buf = await glbAntw.arrayBuffer();
      data = await jsonAntw.json();
      geladenBytes += buf.byteLength + (+jsonAntw.headers.get('content-length') || 0);
    }
    if (t.toestand !== 'laden') return; // intussen weer te ver
    const gltf = await loader.parseAsync(buf, '');
    const groep = gltf.scene;
    const tex = tekenTextuur(data);
    groep.traverse(o => {
      if (!o.isMesh) return;
      if (o.name.startsWith('terrein')) {
        o.material = new THREE.MeshLambertMaterial({ map: tex });
        o.receiveShadow = true;
        t.terreinMesh = o;
      } else if (o.name.startsWith('gebouwen')) {
        o.material = MAT.gebouw;
        o.castShadow = o.receiveShadow = true;
        if (param.get('randen') !== 'uit') {
          const r = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), MAT.rand);
          r.raycast = () => {};
          o.add(r);
        }
        t.driehoeken = o.geometry.index ? o.geometry.index.count / 3 : 0;
      } else if (o.name.startsWith('sokkel')) {
        o.material = MAT.sokkel;
      }
    });
    t.groep = groep;
    t.textuur = tex;
    scene.add(groep);
    groep.updateMatrixWorld(true);
    t.toestand = 'klaar';
  } catch (e) {
    console.warn(e);
    t.toestand = 'fout';
  } finally {
    status.bezig--;
  }
}

function ruimOp(t) {
  if (t.groep) {
    scene.remove(t.groep);
    t.groep.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material !== MAT.gebouw && o.material !== MAT.sokkel && o.material !== MAT.rand) o.material.dispose();
    });
    t.textuur?.dispose();
  }
  t.groep = t.terreinMesh = t.textuur = null;
  t.toestand = 'leeg';
}

function focusPunt() {
  if (modus === 'draaien') return orbit.target;
  const d = new THREE.Vector3(); camera.getWorldDirection(d);
  return camera.position.clone().addScaledVector(new THREE.Vector3(d.x, 0, d.z).normalize(), 150);
}

let volgendeBeheer = 0;
function beheerTegels(nu) {
  if (!index || nu < volgendeBeheer) return;
  volgendeBeheer = nu + 250;
  const f = focusPunt();
  const hoogte = camera.position.y - (grondHoogte(camera.position.x, camera.position.z) ?? 30);
  const straal = Math.max(STRAAL.min, Math.min(3500, hoogte * 2.2 + camera.position.distanceTo(f) * 0.6));
  const kandidaten = [];
  for (const t of tegels.values()) {
    t.afstand = Math.hypot(t.midden[0] - f.x, t.midden[1] - f.z);
    if (t.afstand > straal + STRAAL.extra && t.toestand === 'klaar') ruimOp(t);
    else if (t.afstand > straal + STRAAL.extra && t.toestand === 'laden') t.toestand = 'leeg';
    else if (t.afstand <= straal && t.toestand === 'leeg') kandidaten.push(t);
  }
  kandidaten.sort((a, b) => a.afstand - b.afstand);
  while (status.bezig < 4 && kandidaten.length) laadTegel(kandidaten.shift());
  // schaduw volgt het focuspunt
  zon.target.position.set(f.x, f.y, f.z);
  zon.position.copy(f).addScaledVector(ZONRICHTING, 1000);
}

function grondHoogte(x, z) {
  if (!index) return null;
  const e = x + index.oorsprong.lambert72[0], n = -z + index.oorsprong.lambert72[1];
  const t = tegels.get(`${Math.floor(e / index.tegel)}_${Math.floor(n / index.tegel)}`);
  if (!t) return null;
  if (t.terreinMesh) {
    omlaag.ray.origin.set(x, 5000, z);
    const hit = omlaag.intersectObject(t.terreinMesh, false)[0];
    if (hit) return hit.point.y;
  }
  return t.terrein_gem;
}

// ---------------------------------------------------------------- standpunten
const plekken = {};
function gaNaar(naam) {
  const s = plekken[naam];
  if (!s) return;
  const grond = s.grond ?? grondHoogte(s.doel[0], s.doel[2]) ?? 30;
  camera.position.set(s.oog[0], grond + s.oog[1], s.oog[2]);
  const doel = new THREE.Vector3(s.doel[0], grond + s.doel[1], s.doel[2]);
  if (modus === 'vliegen') { camera.lookAt(doel); zetModus('vliegen'); }
  else { orbit.target.copy(doel); orbit.update(); }
  volgendeBeheer = 0;
}
function maakPlekken() {
  const p = index.plekken || {};
  const bij = (naam, dx, h, dz, doelH = 0) => {
    const q = p[naam];
    if (!q) return;
    plekken[naam] = { oog: [q[0] + dx, h, q[1] + dz], doel: [q[0], doelH, q[1]], grond: q[2] };
  };
  bij('grotemarkt', 170, 160, 170, 10);
  bij('oudemarkt', 90, 85, 110, 3);
  bij('ladeuzeplein', -120, 80, 110, 5);
  bij('martelarenplein', -150, 90, -60, 5);
  const xs = index.ring.map(q => q[0]), zs = index.ring.map(q => q[1]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const breed = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
  plekken.vogel = { oog: [mx - breed * 0.3, breed * 0.5, mz + breed * 0.5], doel: [mx, 0, mz], grond: 30 };
  // knoppen zonder plek verbergen
  document.querySelectorAll('[data-kijk]').forEach(b => { b.hidden = !plekken[b.dataset.kijk]; });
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

// ---------------------------------------------------------------- start
async function start() {
  const antw = await fetch(new URL('index.json', BASIS));
  if (!antw.ok) throw new Error('tegels/index.json niet gevonden (' + antw.status + ')');
  index = await antw.json();
  for (const t of index.tegels) tegels.set(t.naam, { ...t, terrein_gem: t.terrein, toestand: 'leeg' });
  maakPlekken();
  // bronvermelding volgens de gebruikte grondlagen
  if (index.grond === 'grb') {
    document.getElementById('bron').innerHTML = 'Gebouwen, wegen, water en hoogtes: GRB en DHMV II, '
      + '<a href="https://www.vlaanderen.be/digitaal-vlaanderen" target="_blank" rel="noopener">Digitaal Vlaanderen</a>';
  }
  const k = (param.get('kijk') || '').split(',').map(Number);
  if (k.length === 6 && k.every(Number.isFinite)) plekken.vrij = { oog: k.slice(0, 3), doel: k.slice(3), grond: 0 };
  gaNaar(plekken.vrij ? 'vrij' : plekken[param.get('kijk')] ? param.get('kijk') : 'vogel');
  if (param.get('modus') === 'vliegen') zetModus('vliegen');
  window.stad = { scene, camera, renderer, orbit, tegels, index, plekken, gaNaar, zetModus, status, grondHoogte };
  document.getElementById('laden').remove();
}

function formaat() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', formaat);
formaat();

const klok = new THREE.Clock();
let fps = 60, infoTijd = 0;
renderer.setAnimationLoop(nu => {
  const dt = Math.min(klok.getDelta(), 0.1);
  if (modus === 'vliegen') vliegStap(dt); else orbit.update();
  beheerTegels(nu);
  renderer.render(scene, camera);
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  if ((infoTijd += dt) > 0.5 && index) {
    infoTijd = 0;
    let klaar = 0, gebouwen = 0, drh = 0;
    for (const t of tegels.values()) if (t.toestand === 'klaar') { klaar++; gebouwen += t.gebouwen; drh += t.driehoeken || 0; }
    info.textContent = `${klaar}/${tegels.size} tegels · ${gebouwen.toLocaleString('nl-BE')} gebouwen · `
      + `${Math.round(drh / 1000)}k driehoeken · ${(geladenBytes / 1048576).toFixed(1)} MB · `
      + `${renderer.info.render.calls} tekenopdrachten · ${fps.toFixed(0)} fps`;
  }
});

start().catch(err => {
  console.error(err);
  const l = document.getElementById('laden');
  l.textContent = 'Laden mislukt: ' + err.message;
  l.classList.add('fout');
});
