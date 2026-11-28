// Forest Village Open — een race door het sprookjesbos.
// De speler kiest een racer (watermeloen of boomstronk), de computer bestuurt de andere.
// Alles behalve de twee racers wordt hier met three.js opgebouwd (procedurele texturen op canvas).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Pad, KNOP } from './pad.js';

// ---------- basis ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const MIST = new THREE.Color('#9fb27a');
scene.background = MIST.clone();
scene.fog = new THREE.Fog(MIST, 30, 170);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

scene.add(new THREE.HemisphereLight('#fff1c8', '#2f4a1f', 1.3));
const zon = new THREE.DirectionalLight('#ffe2a6', 2.6);
zon.castShadow = true;
zon.shadow.mapSize.set(2048, 2048);
Object.assign(zon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 });
zon.shadow.bias = -0.0005;
scene.add(zon, zon.target);
const ZON_OFFSET = new THREE.Vector3(-30, 60, -45); // licht valt van voren-boven door het bladerdak

// ---------- hulp ----------
const rnd = mulberry(7);
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
function canvasTex(w, h, teken, herhaal = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  teken(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...herhaal); t.anisotropy = 8;
  return t;
}
function vlekken(g, w, h, n, kleuren, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = kleuren[(rnd() * kleuren.length) | 0];
    g.globalAlpha = 0.25 + rnd() * 0.5;
    g.beginPath(); g.arc(rnd() * w, rnd() * h, rmin + rnd() * (rmax - rmin), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

// ---------- texturen ----------
const texKassei = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3b3a2c'; g.fillRect(0, 0, w, h);
  const rij = 42;
  for (let y = 0; y < h + rij; y += rij) {
    const schuif = ((y / rij) % 2) * 26;
    for (let x = -60; x < w + 60; x += 46 + rnd() * 14) {
      const k = 70 + rnd() * 50, gr = k + 6 + rnd() * 18;
      g.fillStyle = `rgb(${k * .92 | 0},${gr | 0},${k * .7 | 0})`;
      g.beginPath(); g.ellipse(x + schuif, y, 20 + rnd() * 6, 16 + rnd() * 4, rnd() * .5, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,240,200,.12)'; g.beginPath(); g.ellipse(x + schuif - 4, y - 5, 10, 6, 0, 0, 7); g.fill();
    }
  }
  vlekken(g, w, h, 160, ['#4e6b2a', '#62802f', '#2d3d1a'], 2, 9); // mos tussen de stenen
}, [1, 1]);
const texMos = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3f5a24'; g.fillRect(0, 0, w, h);
  vlekken(g, w, h, 900, ['#4f6e2b', '#2f4519', '#5f7d33', '#6b5a33', '#36502a'], 4, 26);
  vlekken(g, w, h, 300, ['#83a447', '#a3b85a'], 1, 4);
}, [90, 90]);
const texSchors = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#4a3522'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = ['#2e2015', '#5e452c', '#3a2a1b'][i % 3]; g.lineWidth = 2 + rnd() * 6;
    g.beginPath(); let x = rnd() * w; g.moveTo(x, 0);
    for (let y = 0; y <= h; y += 32) { x += (rnd() - .5) * 14; g.lineTo(x, y); }
    g.stroke();
  }
  vlekken(g, w, h, 120, ['#4c6a28', '#5d7c30'], 3, 14);
}, [2, 2]);
const texBlad = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#3c6a26'; g.fillRect(0, 0, w, h);
  vlekken(g, w, h, 500, ['#2e5a1c', '#4f8a2e', '#6aa63a', '#244a17', '#8bbd4a'], 3, 12);
}, [2, 2]);
const texWater = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#3f7f86'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(220,255,240,${.15 + rnd() * .35})`; g.lineWidth = 1 + rnd() * 2;
    const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 24 + rnd() * 20, y); g.stroke();
  }
}, [3, 14]);
const texMuur = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e4d6b4'; g.fillRect(0, 0, w, h);
  vlekken(g, w, h, 120, ['#d4c29a', '#efe3c6', '#c8b58c'], 4, 18);
  g.fillStyle = '#4a3220';
  g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
  g.save(); g.translate(w / 2, h / 2); g.rotate(.75); g.fillRect(-180, -6, 360, 12); g.rotate(-1.5); g.fillRect(-180, -6, 360, 12); g.restore();
});
const texRiet = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8a6a3a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { g.strokeStyle = ['#6d5029', '#a8854c', '#7a5c30'][i % 3]; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 4, y + 18); g.stroke(); }
  vlekken(g, w, h, 40, ['#5d7a30'], 4, 14);
}, [3, 2]);

function bordTex(tekst, breed = 1024, hoog = 256, opties = {}) {
  return canvasTex(breed, hoog, (g, w, h) => {
    g.fillStyle = opties.grond || '#d9c29a'; g.fillRect(0, 0, w, h);
    vlekken(g, w, h, 90, ['#c4a978', '#e8d6b0', '#b89a68'], 6, 30);
    g.strokeStyle = '#4a3220'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = opties.inkt || '#3a2410'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const regels = tekst.split('\n');
    const grootte = Math.min(h / (regels.length + .6), (w * 1.7) / Math.max(...regels.map((r) => r.length)));
    g.font = `bold ${grootte | 0}px Georgia, serif`;
    regels.forEach((r, i) => g.fillText(r, w / 2, h / 2 + (i - (regels.length - 1) / 2) * grootte * 1.05));
  });
}

// ---------- materialen ----------
const matKassei = new THREE.MeshStandardMaterial({ map: texKassei, roughness: .9 });
const matSchors = new THREE.MeshStandardMaterial({ map: texSchors, roughness: 1 });
const matBlad = new THREE.MeshStandardMaterial({ map: texBlad, roughness: .9 });
const matHout = new THREE.MeshStandardMaterial({ color: '#c9a274', map: texSchors, roughness: .9 });

// ---------- parcours ----------
const SPOOR = [
  [0, 20], [0, -10], [0, -40], [14, -66], [-8, -92], [12, -118], [-10, -144], [8, -170],   // chicanes
  [-2, -198], [-12, -232], [-16, -262], [-20, -292],                                         // naar de brug
  [-8, -330], [22, -356], [56, -366],                                                        // naar de pitstop
  [88, -356], [108, -330], [116, -296],                                                      // pitstop
  [112, -258], [118, -222], [116, -186], [116, -150], [116, -120],                           // bosdorp en finish
];
const curve = new THREE.CatmullRomCurve3(SPOOR.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const N = 1400;
const LENGTE = curve.getLength();
const STAP = LENGTE / N;
const P = curve.getSpacedPoints(N);
const T = [], NRM = [];
for (let i = 0; i <= N; i++) {
  const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)];
  const t = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
  T.push(t); NRM.push(new THREE.Vector3(-t.z, 0, t.x)); // links
}
const idxBij = (x, z) => { let best = 0, bd = 1e9; for (let i = 0; i <= N; i += 2) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
const sNaarI = (s) => clamp(Math.round(s / STAP), 0, N);

const I_START = idxBij(0, 0);
const I_BRUG = idxBij(-17, -270);
const I_PIT = idxBij(100, -345);
const I_DORP = idxBij(114, -270);
const I_FINISH = idxBij(116, -150);
const BRUG_HALF = 7; // meter, halve lengte van de brug
const STUKKEN = [
  { van: I_START + 30, naam: 'The Chicanes of Gnarled Root' },
  { van: I_BRUG - 90, naam: 'The Log Bridge Crossing' },
  { van: I_PIT - 70, naam: 'The Potion Pit Stop' },
  { van: I_DORP - 20, naam: 'Forest Village Open' },
];

const WEG = 3.2; // halve breedte van de weg (m)
function halfBreedte(i) {
  const d = Math.abs(i - I_BRUG) * STAP;
  return d < BRUG_HALF + 2 ? 2.4 : d < BRUG_HALF + 10 ? lerp(2.4, WEG, (d - BRUG_HALF - 2) / 8) : WEG;
}
function bodemHoogte(i) {
  const d = Math.abs(i - I_BRUG) * STAP;
  return d < BRUG_HALF ? 0.42 : d < BRUG_HALF + 3 ? lerp(0.42, 0, (d - BRUG_HALF) / 3) : 0;
}

// weg als lint (niet over de brug, daar liggen boomstammen)
function lint(van, tot, breedteFn, y, mat, vSchaal) {
  const pos = [], uv = [], idx = [];
  for (let i = van; i <= tot; i++) {
    const hw = breedteFn(i), p = P[i], n = NRM[i];
    pos.push(p.x + n.x * hw, y, p.z + n.z * hw, p.x - n.x * hw, y, p.z - n.z * hw);
    uv.push(0, i * STAP / vSchaal, hw * 2 / vSchaal, i * STAP / vSchaal);
    if (i < tot) { const k = (i - van) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m;
}
const brugVan = I_BRUG - Math.round(BRUG_HALF / STAP), brugTot = I_BRUG + Math.round(BRUG_HALF / STAP);
lint(0, brugVan + 2, halfBreedte, 0.02, matKassei, 4);
lint(brugTot - 2, N, halfBreedte, 0.02, matKassei, 4);

// grond
const grond = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: texMos, roughness: 1 }));
grond.rotation.x = -Math.PI / 2; grond.position.set(60, 0, -200); grond.receiveShadow = true; scene.add(grond);

// startlijn en finishlijn
function plat(m, i) { // vlak dwars over de weg leggen
  const g = new THREE.Group(); m.rotation.x = -Math.PI / 2; g.add(m);
  g.position.set(P[i].x, .04, P[i].z); g.rotation.y = Math.atan2(T[i].x, T[i].z); scene.add(g);
}
function lijn(i, kleur) {
  plat(new THREE.Mesh(new THREE.PlaneGeometry(WEG * 2, .7), new THREE.MeshStandardMaterial({ color: kleur, roughness: .8 })), i);
}
lijn(I_START, '#f3efe2');
{ // geblokte finish
  const tex = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f3efe2'; g.fillRect(x * 16, y * 16, 16, 16); } });
  plat(new THREE.Mesh(new THREE.PlaneGeometry(WEG * 2, 1.25), new THREE.MeshStandardMaterial({ map: tex })), I_FINISH);
}

// ---------- beek en brug ----------
const naarWegRuw = (x, z) => { let bd = 1e9; for (let i = 0; i <= N; i += 3) bd = Math.min(bd, (P[i].x - x) ** 2 + (P[i].z - z) ** 2); return Math.sqrt(bd); };
const beek = [];
{
  const c = P[I_BRUG], n = NRM[I_BRUG];
  for (const kant of [-1, 1]) {
    const helft = [];
    for (let s = 0; s <= 150; s += 3) {
      const t = T[I_BRUG];
      const x = c.x + n.x * s * kant + t.x * Math.sin(s * .045) * 7;
      const z = c.z + n.z * s * kant + t.z * Math.sin(s * .045) * 7;
      if (s > 15) { const j = idxBij(x, z); if (Math.abs(j - I_BRUG) > 60 && Math.hypot(P[j].x - x, P[j].z - z) < 14) break; }
      helft.push(new THREE.Vector3(x, 0, z));
    }
    if (kant < 0) beek.push(...helft.reverse()); else beek.push(...helft.slice(1));
  }
  const pos = [], uv = [], idx = [];
  const BW = 4.6;
  for (let i = 0; i < beek.length; i++) {
    const a = beek[Math.max(0, i - 1)], b = beek[Math.min(beek.length - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(b, a).normalize(), nn = new THREE.Vector3(-t.z, 0, t.x);
    const w = BW * (0.85 + 0.25 * Math.sin(i * .7));
    pos.push(beek[i].x + nn.x * w, .05, beek[i].z + nn.z * w, beek[i].x - nn.x * w, .05, beek[i].z - nn.z * w);
    uv.push(0, i * .35, 1, i * .35);
    if (i < beek.length - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    if (i % 2 === 0) for (const kant of [-1, 1]) { // stenen op de oever
      if (naarWegRuw(beek[i].x + nn.x * (w + .3) * kant, beek[i].z + nn.z * (w + .3) * kant) < 7) continue;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(.5 + rnd() * .7, 0), new THREE.MeshStandardMaterial({ color: '#6f7262', roughness: 1 }));
      st.position.set(beek[i].x + nn.x * (w + .3) * kant, .1, beek[i].z + nn.z * (w + .3) * kant);
      st.scale.y = .6; st.rotation.set(rnd() * 3, rnd() * 3, 0); st.castShadow = true; scene.add(st);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  texWater.repeat.set(1, 1);
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texWater, roughness: .15, metalness: .1, color: '#bfe8e0' })));

  // boomstammen dwars over de beek
  const stam = new THREE.CylinderGeometry(.2, .2, 5.4, 8); stam.rotateZ(Math.PI / 2);
  const hoek = Math.atan2(T[I_BRUG].x, T[I_BRUG].z);
  for (let s = -BRUG_HALF - 1; s <= BRUG_HALF + 1; s += .44) {
    const i = sNaarI(I_BRUG * STAP + s);
    const m = new THREE.Mesh(stam, matHout);
    m.position.set(P[i].x, bodemHoogte(i) - .18 + rnd() * .04, P[i].z);
    m.rotation.y = hoek + (rnd() - .5) * .08; m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  for (const kant of [-1, 1]) { // leuningen
    const a = P[brugVan - 3], b = P[brugTot + 3];
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, len, 8), matHout);
    m.position.set((a.x + b.x) / 2 + NRM[I_BRUG].x * 2.8 * kant, .85, (a.z + b.z) / 2 + NRM[I_BRUG].z * 2.8 * kant);
    m.rotation.set(Math.PI / 2, 0, 0); m.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), hoek);
    m.castShadow = true; scene.add(m);
    for (let s = -BRUG_HALF - 2; s <= BRUG_HALF + 2; s += 3) {
      const i = sNaarI(I_BRUG * STAP + s);
      const paal = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, 1.2, 6), matHout);
      paal.position.set(P[i].x + NRM[i].x * 2.8 * kant, .4, P[i].z + NRM[i].z * 2.8 * kant); paal.castShadow = true; scene.add(paal);
    }
  }
}
const nabijBeek = (x, z, r) => beek.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < r * r);

// ---------- bomen ----------
function naarWeg(x, z) { // kleinste afstand tot de middellijn
  let bd = 1e9; for (let i = 0; i <= N; i += 4) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) bd = d; } return Math.sqrt(bd);
}
{
  const stamGeo = new THREE.CylinderGeometry(.55, 1.1, 1, 9, 4, true); stamGeo.translate(0, .5, 0);
  { const p = stamGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + Math.sin(i * 1.7) * .12 * (1 - y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } stamGeo.computeVertexNormals(); }
  const kroonGeo = new THREE.IcosahedronGeometry(1, 1);
  { const p = kroonGeo.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(1 + (Math.sin(v.x * 5) + Math.cos(v.z * 4)) * .1); p.setXYZ(i, v.x, v.y, v.z); } kroonGeo.computeVertexNormals(); }
  const wortelGeo = new THREE.CylinderGeometry(.12, .3, 1, 6); wortelGeo.translate(0, .5, 0); wortelGeo.rotateZ(Math.PI / 2 - .35);
  const MAX = 900;
  const stammen = new THREE.InstancedMesh(stamGeo, matSchors, MAX);
  const kronen = new THREE.InstancedMesh(kroonGeo, matBlad, MAX * 3);
  const wortels = new THREE.InstancedMesh(wortelGeo, matSchors, MAX * 3);
  stammen.castShadow = kronen.castShadow = true; stammen.receiveShadow = kronen.receiveShadow = true;
  let ns = 0, nk = 0, nw = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const kleur = new THREE.Color();
  for (let poging = 0; poging < 9000 && ns < MAX; poging++) {
    const i = (rnd() * N) | 0;
    const kant = rnd() < .5 ? -1 : 1, afst = 7.5 + rnd() ** 1.6 * 55;
    const x = P[i].x + NRM[i].x * afst * kant + (rnd() - .5) * 8, z = P[i].z + NRM[i].z * afst * kant + (rnd() - .5) * 8;
    const dw = naarWeg(x, z);
    if (dw < 7.5 || nabijBeek(x, z, 7)) continue;
    if (Math.abs(i - I_DORP - 120) < 150 && dw < 22) continue; // ruimte voor de huisjes
    const dik = .7 + rnd() * .9 + (dw < 14 ? .5 : 0), hoog = 7 + rnd() * 9;
    sc.set(dik, hoog, dik); q.setFromEuler(e.set((rnd() - .5) * .12, rnd() * 6, (rnd() - .5) * .12));
    stammen.setMatrixAt(ns++, m.compose(ps.set(x, 0, z), q, sc));
    for (let k = 0; k < 3; k++) {
      const r = 2.6 + rnd() * 2.4 * dik;
      ps.set(x + (rnd() - .5) * 3.5, hoog + (rnd() - .3) * 2.5, z + (rnd() - .5) * 3.5);
      kronen.setMatrixAt(nk, m.compose(ps, q.setFromEuler(e.set(rnd(), rnd(), rnd())), sc.set(r, r * .75, r)));
      kronen.setColorAt(nk++, kleur.setHSL(.24 + rnd() * .08, .45 + rnd() * .2, .32 + rnd() * .14));
    }
    for (let k = 0; k < 3; k++) { // knoestige wortels
      q.setFromEuler(e.set(0, rnd() * 6.3, 0));
      wortels.setMatrixAt(nw++, m.compose(ps.set(x, 0, z), q, sc.set(1.4 + rnd() * 1.2 * dik, dik, dik)));
    }
  }
  stammen.count = ns; kronen.count = nk; wortels.count = nw;
  scene.add(stammen, kronen, wortels);
}

// ---------- kristallen, paddenstoelen en lantaarns ----------
const gloeiers = [];
{
  const kristal = new THREE.OctahedronGeometry(.35, 0); kristal.scale(1, 2.4, 1);
  const kleuren = ['#7dffb0', '#ff9ad5', '#9fe8ff', '#c6ff6a'];
  for (let i = 40; i < N; i += 18 + ((rnd() * 18) | 0)) {
    const kant = rnd() < .5 ? -1 : 1, afst = halfBreedte(i) + 1.5 + rnd() * 3;
    const x = P[i].x + NRM[i].x * afst * kant, z = P[i].z + NRM[i].z * afst * kant;
    if (nabijBeek(x, z, 6)) continue;
    const k = kleuren[(rnd() * kleuren.length) | 0];
    const mat = new THREE.MeshStandardMaterial({ color: k, emissive: k, emissiveIntensity: 1.2, roughness: .2, transparent: true, opacity: .9 });
    for (let j = 0; j < 3; j++) {
      const c = new THREE.Mesh(kristal, mat);
      c.position.set(x + (rnd() - .5) * 1.2, .3, z + (rnd() - .5) * 1.2);
      c.rotation.set((rnd() - .5) * .8, rnd() * 3, (rnd() - .5) * .8); c.scale.setScalar(.6 + rnd() * .8);
      scene.add(c);
    }
    gloeiers.push({ mat, fase: rnd() * 6 });
  }
  // paddenstoelen
  const steel = new THREE.CylinderGeometry(.08, .11, .5, 6); steel.translate(0, .25, 0);
  const hoed = new THREE.SphereGeometry(.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); hoed.translate(0, .45, 0);
  const matSteel = new THREE.MeshStandardMaterial({ color: '#efe6d0' });
  const matHoed = new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: .5 });
  for (let i = 20; i < N; i += 11) {
    if (rnd() < .5) continue;
    const kant = rnd() < .5 ? -1 : 1, afst = halfBreedte(i) + 1 + rnd() * 6;
    const x = P[i].x + NRM[i].x * afst * kant, z = P[i].z + NRM[i].z * afst * kant;
    const g = new THREE.Group(); g.add(new THREE.Mesh(steel, matSteel), new THREE.Mesh(hoed, matHoed));
    g.position.set(x, 0, z); g.scale.setScalar(.6 + rnd() * 1.2); scene.add(g);
  }
  // lantaarns aan palen
  const matLamp = new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffb84a', emissiveIntensity: 2 });
  let licht = 0;
  for (let i = 60; i < N; i += 55) {
    if (Math.abs(i - I_BRUG) < 25) continue;
    const kant = (i / 55) % 2 ? 1 : -1, afst = halfBreedte(i) + 1.2;
    const x = P[i].x + NRM[i].x * afst * kant, z = P[i].z + NRM[i].z * afst * kant;
    const paal = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 3.4, 6), matHout); paal.position.set(x, 1.7, z); paal.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 1), matHout);
    arm.position.set(x - NRM[i].x * .45 * kant, 3.3, z - NRM[i].z * .45 * kant); arm.lookAt(x, 3.3, z);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), matLamp);
    lamp.position.set(x - NRM[i].x * .9 * kant, 2.95, z - NRM[i].z * .9 * kant);
    scene.add(paal, arm, lamp);
    if (i > I_DORP - 60 && licht < 4) { const pl = new THREE.PointLight('#ffb84a', 14, 14, 1.6); pl.position.copy(lamp.position); scene.add(pl); licht++; }
  }
}

// ---------- borden ----------
function bord(i, kant, tekst, breed = 3, hoog = 1, schuin = 0) {
  const afst = halfBreedte(i) + 1.6;
  const x = P[i].x + NRM[i].x * afst * kant, z = P[i].z + NRM[i].z * afst * kant;
  const g = new THREE.Group();
  const plank = new THREE.Mesh(new THREE.BoxGeometry(breed, hoog, .1), [matHout, matHout, matHout, matHout, new THREE.MeshStandardMaterial({ map: bordTex(tekst) }), matHout]);
  plank.position.y = 1.5; plank.rotation.z = schuin; plank.castShadow = true;
  const paal = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1.5, 6), matHout); paal.position.y = .75;
  g.add(plank, paal); g.position.set(x, 0, z);
  g.lookAt(x - T[i].x * 10, 0, z - T[i].z * 10); // naar de aankomende racers
  scene.add(g);
}
bord(I_START + 70, 1, 'GNARLED PASS\nSLOW DOWN', 2.8, 1.1, .08);
bord(I_START + 190, -1, 'GNARLED PASS', 2.6, .8, -.06);
bord(I_PIT - 40, 1, 'PIT STOP →', 2.4, .8);

function spandoek(i, tekst, hoogte = 5.2, breed = null) {
  const hw = halfBreedte(i) + 1.4, w = breed || hw * 2 - .4;
  const g = new THREE.Group();
  for (const kant of [-1, 1]) {
    const paal = new THREE.Mesh(new THREE.CylinderGeometry(.14, .18, hoogte + .6, 7), matHout);
    paal.position.set(kant * hw, (hoogte + .6) / 2, 0); paal.castShadow = true; g.add(paal);
  }
  const doek = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4.2), new THREE.MeshStandardMaterial({ map: bordTex(tekst, 1024, 244), side: THREE.DoubleSide }));
  doek.position.y = hoogte; doek.castShadow = true; g.add(doek);
  g.position.copy(P[i]); g.lookAt(P[i].x - T[i].x, 0, P[i].z - T[i].z);
  scene.add(g); return g;
}
spandoek(I_BRUG - Math.round((BRUG_HALF + 10) / STAP), 'STREAM CROSSING\n— NO OVERTAKING —', 4.4, 7.5);
spandoek(I_FINISH, 'FOREST VILLAGE OPEN\nFINISH LINE — WINNERS\' CIRCLE', 6, 12);
spandoek(I_START + 4, 'START', 4.6, 6);

// ---------- pitstop: holle boom als poort met groene toverdrank ----------
const pit = { i: I_PIT, aan: [] };
{
  const g = new THREE.Group();
  const hw = halfBreedte(I_PIT) + 1.2;
  const boog = new THREE.Mesh(new THREE.TorusGeometry(hw + .6, 1.3, 10, 24, Math.PI), matSchors);
  boog.position.y = .2; boog.castShadow = true; g.add(boog);
  const mos = new THREE.Mesh(new THREE.TorusGeometry(hw + .6, 1.36, 8, 20, Math.PI * .7), new THREE.MeshStandardMaterial({ color: '#5b8a2c', map: texBlad }));
  mos.position.y = .2; mos.rotation.z = Math.PI * .15; mos.scale.set(1, 1, .7); mos.position.z = .3; g.add(mos);
  const matDrank = new THREE.MeshStandardMaterial({ color: '#8dff6a', emissive: '#4dff3a', emissiveIntensity: 2, transparent: true, opacity: .85 });
  for (let k = 0; k < 7; k++) {
    const a = .25 + k * .4;
    const fles = new THREE.Mesh(new THREE.SphereGeometry(.3 + rnd() * .2, 10, 8), matDrank);
    fles.position.set(Math.cos(a) * (hw + 1.5), Math.sin(a) * (hw + 1.5) + .4, 0); g.add(fles);
    const hals = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .4, 6), matDrank); hals.position.copy(fles.position).y += .4; g.add(hals);
  }
  const bordje = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.6), new THREE.MeshStandardMaterial({ map: bordTex("PIT STOP\nALCHEMIST'S FUEL", 1024, 330, { grond: '#2f5a24', inkt: '#d6ffc0' }), emissive: '#2a5a1a', emissiveIntensity: .6 }));
  bordje.position.set(0, hw + 2.8, .8); g.add(bordje);
  const pl = new THREE.PointLight('#7dff5a', 30, 22, 1.5); pl.position.set(0, 3, 2); g.add(pl);
  // gloeiende strook op de weg
  const strook = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 1.4, 5), new THREE.MeshStandardMaterial({ color: '#8dff6a', emissive: '#5dff3a', emissiveIntensity: 1.5, transparent: true, opacity: .55, depthWrite: false }));
  strook.rotation.x = -Math.PI / 2; strook.position.set(0, .06, -3); g.add(strook);
  pit.strook = strook; pit.licht = pl;
  // goblin-alchemist naast de poort
  const goblin = new THREE.Group();
  const huid = new THREE.MeshStandardMaterial({ color: '#7fa65a' });
  const lijf = new THREE.Mesh(new THREE.CapsuleGeometry(.35, .5, 4, 8), new THREE.MeshStandardMaterial({ color: '#4a6a3a' })); lijf.position.y = .7;
  const kop = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 10), huid); kop.position.y = 1.4;
  for (const k of [-1, 1]) { const oor = new THREE.Mesh(new THREE.ConeGeometry(.1, .45, 6), huid); oor.position.set(k * .38, 1.45, 0); oor.rotation.z = -k * 1.2; goblin.add(oor); }
  const ketel = new THREE.Mesh(new THREE.CylinderGeometry(.45, .35, .6, 12), new THREE.MeshStandardMaterial({ color: '#2b2b2b', metalness: .6, roughness: .4 })); ketel.position.set(.8, .3, .2);
  const brouwsel = new THREE.Mesh(new THREE.CircleGeometry(.42, 14), matDrank); brouwsel.rotation.x = -Math.PI / 2; brouwsel.position.set(.8, .61, .2);
  goblin.add(lijf, kop, ketel, brouwsel); goblin.position.set(hw + 2.6, 0, 1.5); goblin.rotation.y = -.6; g.add(goblin);
  pit.goblin = goblin;
  g.position.copy(P[I_PIT]); g.lookAt(P[I_PIT].x - T[I_PIT].x, 0, P[I_PIT].z - T[I_PIT].z);
  scene.add(g);
}

// ---------- bosdorp: vakwerkhuisjes, kraampjes en publiek ----------
const publiek = [];
{
  const matMuur = new THREE.MeshStandardMaterial({ map: texMuur, roughness: .95 });
  const matDak = new THREE.MeshStandardMaterial({ map: texRiet, roughness: 1 });
  const matRaam = new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffae3a', emissiveIntensity: 1.4 });
  const dakGeo = new THREE.ConeGeometry(1, 1, 4, 1); dakGeo.rotateY(Math.PI / 4);
  for (let i = I_DORP; i < I_FINISH + 120 && i < N; i += 34) {
    for (const kant of [-1, 1]) {
      if (rnd() < .2) continue;
      const afst = 12 + rnd() * 5;
      const x = P[i].x + NRM[i].x * afst * kant, z = P[i].z + NRM[i].z * afst * kant;
      const b = 5 + rnd() * 2, d = 5 + rnd() * 2, h = 3.4 + rnd() * 1.6;
      const huis = new THREE.Group();
      const romp = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), matMuur); romp.position.y = h / 2;
      const dak = new THREE.Mesh(dakGeo, matDak); dak.scale.set(b * .82, 3 + rnd() * 1.5, d * .82); dak.position.y = h + dak.scale.y / 2 - .1;
      romp.castShadow = dak.castShadow = romp.receiveShadow = true;
      huis.add(romp, dak);
      for (const rx of [-b / 4, b / 4]) { const raam = new THREE.Mesh(new THREE.PlaneGeometry(.8, .9), matRaam); raam.position.set(rx, h * .6, d / 2 + .01); huis.add(raam); }
      const deur = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.8), new THREE.MeshStandardMaterial({ color: '#4a2f1a' })); deur.position.set(0, .9, d / 2 + .01); huis.add(deur);
      huis.position.set(x, 0, z); huis.lookAt(P[i].x, 0, P[i].z); scene.add(huis);
    }
  }
  // kraampjes vlak voor de finish
  const kraam = (i, kant, tekst) => {
    const afst = halfBreedte(i) + 3.6;
    const g = new THREE.Group();
    const tafel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1, 1.4), matHout); tafel.position.y = .5; tafel.castShadow = true;
    const luifel = new THREE.Mesh(new THREE.BoxGeometry(3.6, .1, 2), new THREE.MeshStandardMaterial({ color: '#b5453a' })); luifel.position.set(0, 2.5, -.2); luifel.rotation.x = .25;
    for (const k of [-1.6, 1.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.5, 6), matHout); p.position.set(k, 1.25, .5); g.add(p); }
    const naam = new THREE.Mesh(new THREE.PlaneGeometry(3, .7), new THREE.MeshStandardMaterial({ map: bordTex(tekst, 1024, 240), side: THREE.DoubleSide })); naam.position.set(0, 2, .72);
    g.add(tafel, luifel, naam);
    g.position.set(P[i].x + NRM[i].x * afst * kant, 0, P[i].z + NRM[i].z * afst * kant);
    g.lookAt(P[i].x, 0, P[i].z); scene.add(g);
  };
  kraam(I_FINISH - 40, 1, 'ELVEN GLORY');
  kraam(I_FINISH - 25, -1, 'IRONBEARD CUP');
  // gnomen, goblins en dwergen langs de weg
  const huiden = ['#e8b98f', '#c98f65', '#8fb26a', '#d9a27a'];
  const kleren = ['#3f6b2a', '#7a3b2a', '#2f4f6b', '#6b4a2b', '#5a2f5a'];
  const mutsen = ['#b5302a', '#c8622a', '#2f6b3a', '#6b2f6b', '#8a6a2a'];
  for (let i = I_DORP + 30; i < I_FINISH + 40 && i < N; i += 4) {
    for (const kant of [-1, 1]) {
      if (rnd() < .45) continue;
      const afst = halfBreedte(i) + 1.6 + rnd() * 2.5;
      const g = new THREE.Group();
      const s = .7 + rnd() * .35;
      const lijf = new THREE.Mesh(new THREE.CapsuleGeometry(.28, .35, 3, 8), new THREE.MeshStandardMaterial({ color: kleren[(rnd() * 5) | 0] })); lijf.position.y = .5;
      const kop = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), new THREE.MeshStandardMaterial({ color: huiden[(rnd() * 4) | 0] })); kop.position.y = 1.05;
      g.add(lijf, kop);
      if (rnd() < .6) { const muts = new THREE.Mesh(new THREE.ConeGeometry(.24, .7, 8), new THREE.MeshStandardMaterial({ color: mutsen[(rnd() * 5) | 0] })); muts.position.y = 1.5; muts.rotation.z = (rnd() - .5) * .4; g.add(muts); }
      if (rnd() < .4) { const baard = new THREE.Mesh(new THREE.ConeGeometry(.2, .45, 8), new THREE.MeshStandardMaterial({ color: rnd() < .5 ? '#eee' : '#8a4a2a' })); baard.position.set(0, .8, .14); baard.rotation.x = Math.PI; g.add(baard); }
      for (const k of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .35, 2, 6), lijf.material); arm.position.set(k * .32, .85, 0); arm.rotation.z = k * 2.6; g.add(arm); g.userData[k < 0 ? 'l' : 'r'] = arm; }
      g.scale.setScalar(s); g.traverse((o) => { o.castShadow = true; });
      g.position.set(P[i].x + NRM[i].x * afst * kant, 0, P[i].z + NRM[i].z * afst * kant);
      g.lookAt(P[i].x, 0, P[i].z);
      scene.add(g); publiek.push({ g, i, fase: rnd() * 6, s });
    }
  }
}

// ---------- racers ----------
const RACERS = {
  watermeloen: { naam: 'Watermeloen', kleur: '#4fc36a', vmax: 16.5, acc: 10, draai: 2.5, stijl: 'kruip', kracht: 'spuit', laad: 5, krachtNaam: '💦 Spuiten' },
  boomstronk: { naam: 'Boomstronk', kleur: '#c27a3a', vmax: 17.8, acc: 8, draai: 2.05, stijl: 'hup', kracht: 'tak', laad: 3.5, krachtNaam: '🌿 Tak gooien' },
};
const modellen = {};
const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/');
const loader = new GLTFLoader().setDRACOLoader(draco);
const laden = Promise.all(Object.keys(RACERS).map((k) => new Promise((ok, fout) => loader.load(`${k}.glb`, (g) => {
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  modellen[k] = g.scene; ok();
}, undefined, fout))));

function maakRacer(soort, ai) {
  const def = RACERS[soort];
  const wortel = new THREE.Group(), kantel = new THREE.Group();
  kantel.add(modellen[soort]); wortel.add(kantel); scene.add(wortel);
  return { soort, def, ai, wortel, kantel, x: 0, z: 0, hoek: 0, v: 0, i: I_START, s: I_START * STAP, fase: 0, boost: 0, draaiV: 0,
    gefinisht: false, eindtijd: 0, rij: 0, y: 0, hupV: 0, afkoel: 3, stun: 0, duwX: 0, duwZ: 0, spuit: 0, naastWeg: 0 };
}

let speler = null, tegen = null, racers = [];
function plaatsOpStart() {
  racers.forEach((r, k) => {
    const i = I_START - 6, kant = k === 0 ? 1 : -1;
    r.x = P[i].x + NRM[i].x * 1.5 * kant; r.z = P[i].z + NRM[i].z * 1.5 * kant;
    r.hoek = Math.atan2(T[i].x, T[i].z); r.v = 0; r.i = i; r.s = i * STAP; r.boost = 0; r.gefinisht = false; r.fase = rnd() * 3;
    r.rij = (rnd() - .5) * 1.4;
    r.afkoel = 3; r.stun = 0; r.duwX = r.duwZ = 0; r.spuit = 0; r.naastWeg = 0;
  });
}

// ---------- invoer ----------
const toets = {};
const TOETS = { KeyW: 'v', ArrowUp: 'v', KeyS: 'a', ArrowDown: 'a', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'k' };
addEventListener('keydown', (e) => {
  if (TOETS[e.code]) { toets[TOETS[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Escape' && fase === 'race') pauzeer(!gepauzeerd);
  if (e.code === 'KeyR' && (fase === 'race' || fase === 'einde')) begin(speler.soort);
});
addEventListener('keyup', (e) => { if (TOETS[e.code]) toets[TOETS[e.code]] = false; });
addEventListener('blur', () => { for (const k in toets) toets[k] = false; });
const touch = document.getElementById('touch');
if (matchMedia('(pointer: coarse)').matches) touch.hidden = false;
touch.querySelectorAll('button').forEach((b) => {
  const k = b.dataset.k;
  const aan = (e) => { e.preventDefault(); toets[k] = true; b.classList.add('aan'); };
  const uit = (e) => { e.preventDefault(); toets[k] = false; b.classList.remove('aan'); };
  b.addEventListener('pointerdown', aan); b.addEventListener('pointerup', uit); b.addEventListener('pointercancel', uit); b.addEventListener('pointerleave', uit);
});
const pad = new Pad();
function leesInvoer() {
  let gas = toets.v ? 1 : 0, rem = toets.a ? 1 : 0, stuur = (toets.l ? 1 : 0) - (toets.r ? 1 : 0), kracht = !!toets.k;
  if (pad.actief) {
    if (pad.links.d > 0) stuur = -pad.links.x;
    if (pad.houd(KNOP.LINKS)) stuur = 1; if (pad.houd(KNOP.RECHTS)) stuur = -1;
    gas = Math.max(gas, pad.rt, pad.houd(KNOP.A) ? 1 : 0, pad.houd(KNOP.OP) ? 1 : 0);
    rem = Math.max(rem, pad.lt, pad.houd(KNOP.B) ? 1 : 0, pad.houd(KNOP.NEER) ? 1 : 0);
    if (pad.houd(KNOP.X) || pad.houd(KNOP.RB)) kracht = true;
  }
  return { gas, rem, stuur: clamp(stuur, -1, 1), kracht };
}

// ---------- beweging ----------
function zoekIndex(r) {
  let best = r.i, bd = 1e9;
  for (let j = Math.max(0, r.i - 25); j <= Math.min(N, r.i + 25); j++) {
    const d = (P[j].x - r.x) ** 2 + (P[j].z - r.z) ** 2; if (d < bd) { bd = d; best = j; }
  }
  r.i = best;
  const p = P[best], n = NRM[best];
  r.lat = (r.x - p.x) * n.x + (r.z - p.z) * n.z;
  r.s = best * STAP + (r.x - p.x) * T[best].x + (r.z - p.z) * T[best].z;
}

function stuurAI(r, dt) {
  const vooruit = Math.round((7 + r.v * .55) / STAP);
  const j = Math.min(N, r.i + vooruit);
  const opBrug = Math.abs(j - I_BRUG) * STAP < BRUG_HALF + 6;
  r.rij += (rnd() - .5) * dt * 1.2; r.rij = clamp(r.rij, -1.1, 1.1);
  const lijnLat = opBrug ? 0 : r.rij;
  const doelX = P[j].x + NRM[j].x * lijnLat, doelZ = P[j].z + NRM[j].z * lijnLat;
  const gewenst = Math.atan2(doelX - r.x, doelZ - r.z);
  let d = gewenst - r.hoek; d = Math.atan2(Math.sin(d), Math.cos(d));
  // bochtsnelheid uit de kromming verderop
  const k = Math.min(N, r.i + Math.round(18 / STAP));
  const bocht = Math.acos(clamp(T[r.i].dot(T[k]), -1, 1));
  let doelV = r.def.vmax * (1 - clamp(bocht / .9, 0, .45)) * .94;
  // elastiek: niet te ver voor- of achterop
  if (r !== speler) { const verschil = r.s - speler.s; if (verschil > 25) doelV *= .9; else if (verschil < -25) doelV *= 1.06; }
  // kracht gebruiken als de ander binnen bereik is
  const ander = r === speler ? tegen : speler;
  const afst = Math.hypot(ander.x - r.x, ander.z - r.z);
  const bereik = r.def.kracht === 'tak' ? 22 : 10;
  const kracht = r.afkoel <= 0 && !ander.gefinisht && afst < bereik && rnd() < dt * .7;
  return { gas: r.v < doelV ? 1 : 0, rem: r.v > doelV + 2 ? .6 : 0, stuur: clamp(d * 2.2, -1, 1), kracht };
}

function beweeg(r, inv, dt) {
  const d = r.def;
  const offroad = Math.abs(r.lat || 0) > halfBreedte(r.i) + .2;
  r.naastWeg = offroad ? r.naastWeg + dt : 0;
  if (offroad && fase === 'race') statistiek.naastWeg[r.soort] = (statistiek.naastWeg[r.soort] || 0) + dt;
  const vmax = d.vmax * (r.boost > 0 ? 1.35 : 1) * (offroad ? .32 : 1) * (r.stun > 0 ? .35 : 1);
  if (offroad && r.v > vmax) r.v -= r.v * 2.2 * dt; // mos en wortels remmen hard af
  if (inv.kracht && r.afkoel <= 0 && !r.gefinisht && fase === 'race') gebruikKracht(r);
  if (r.afkoel > 0) r.afkoel -= dt;
  if (r.stun > 0) r.stun -= dt;
  if (inv.gas > 0) r.v += d.acc * inv.gas * dt * (r.v < 0 ? 2 : Math.max(0, 1 - r.v / vmax) * 1.6);
  if (inv.rem > 0) r.v -= (r.v > 0 ? 18 : 6) * inv.rem * dt;
  r.v -= r.v * (inv.gas > 0 ? .08 : .9) * dt;
  if (r.v > vmax) r.v = lerp(r.v, vmax, 1 - Math.exp(-3 * dt));
  r.v = Math.max(r.v, -5);
  const grip = clamp(Math.abs(r.v) / 5, 0, 1) * Math.sign(r.v || 1);
  const draai = inv.stuur * d.draai * grip * (r.boost > 0 ? .85 : 1);
  r.draaiV = lerp(r.draaiV, draai, 1 - Math.exp(-10 * dt));
  r.hoek += r.draaiV * dt;
  r.x += Math.sin(r.hoek) * r.v * dt + r.duwX * dt; r.z += Math.cos(r.hoek) * r.v * dt + r.duwZ * dt;
  const dempen = Math.exp(-2.5 * dt); r.duwX *= dempen; r.duwZ *= dempen;
  zoekIndex(r);
  // bosrand en brugleuning houden je op de weg
  const grens = Math.abs(r.i - I_BRUG) * STAP < BRUG_HALF + 1 ? 2.1 : halfBreedte(r.i) + 3.2;
  if (Math.abs(r.lat) > grens) {
    const terug = Math.abs(r.lat) - grens, n = NRM[r.i], sg = Math.sign(r.lat);
    r.x -= n.x * terug * sg; r.z -= n.z * terug * sg; r.lat = grens * sg; r.v *= .97;
  }
  if (r.boost > 0) r.boost -= dt;
  // pitstop: door de groene gloed rijden
  if (Math.abs(r.i - (I_PIT - Math.round(3 / STAP))) < 4 && Math.abs(r.lat) < halfBreedte(r.i) && r.boost < 2) {
    r.boost = 2.8; if (!r.ai) { toonBoost(); pad.tril(300, .5, .8); }
  }
}

let botsTril = 0;
function botsing(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = 1.5;
  if (d < min && d > 0.001) {
    const duw = (min - d) / 2, nx = dx / d, nz = dz / d;
    a.x -= nx * duw; a.z -= nz * duw; b.x += nx * duw; b.z += nz * duw;
    const achter = a.s < b.s ? a : b; achter.v *= .96;
    if (tijd - botsTril > .6) { botsTril = tijd; pad.tril(120, .7, .3); }
  }
}

function animeer(r, dt, tijd) {
  const v = Math.abs(r.v), mate = clamp(v / 6, 0, 1);
  const grond = bodemHoogte(r.i);
  let y = grond, kantelX = 0, kantelZ = 0, wieg = 0, sy = 1;
  if (r.def.stijl === 'kruip') {
    r.fase += dt * (3 + v * 1.1);
    wieg = Math.sin(r.fase * 2) * .16 * mate;
    y += Math.abs(Math.sin(r.fase * 2)) * .06 * mate + Math.sin(tijd * 2) * .01;
    kantelZ = -r.draaiV * .14 * mate + Math.sin(r.fase * 2) * .06 * mate;
    kantelX = Math.sin(r.fase * 4) * .03 * mate;
  } else {
    r.fase += dt * (1.2 + v * .32);
    const sprong = Math.abs(Math.sin(r.fase * Math.PI));
    y += sprong * .55 * mate + (1 - mate) * Math.abs(Math.sin(tijd * 2.5)) * .03;
    kantelX = Math.cos(r.fase * Math.PI) * Math.sign(Math.sin(r.fase * Math.PI)) * .22 * mate;
    kantelZ = -r.draaiV * .1 * mate;
    sy = 1 - (1 - sprong) ** 6 * .12 * mate; // even inveren bij het landen
  }
  if (r.stun > 0) { wieg += Math.sin(r.stun * 14) * .5 * Math.min(1, r.stun); kantelZ += Math.sin(r.stun * 9) * .25; }
  r.wortel.position.set(r.x, y, r.z);
  r.wortel.rotation.y = r.hoek + wieg;
  r.kantel.rotation.set(kantelX, 0, kantelZ);
  r.kantel.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
}

// ---------- krachten: takken gooien en water spuiten ----------
const takken = [];
const takGeo = (() => {
  const g = new THREE.Group();
  const stok = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, 1.3, 6), matHout); stok.rotation.z = Math.PI / 2; g.add(stok);
  for (const [x, a] of [[-.3, .7], [.1, -.8], [.4, .6]]) {
    const twijg = new THREE.Mesh(new THREE.CylinderGeometry(.025, .04, .5, 5), matHout);
    twijg.position.set(x, .15, 0); twijg.rotation.z = a; g.add(twijg);
    const blad = new THREE.Mesh(new THREE.IcosahedronGeometry(.14, 0), matBlad);
    blad.position.set(x + Math.sin(-a) * .25, .38, 0); g.add(blad);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
})();
const ZWAARTE = 18;
function richtOp(r) { // tegenstander binnen bereik? dan richten we op hem, voor of achter
  const ander = r === speler ? tegen : speler;
  const dx = ander.x - r.x, dz = ander.z - r.z, afst = Math.hypot(dx, dz);
  const voor = (dx * Math.sin(r.hoek) + dz * Math.cos(r.hoek)) / (afst || 1);
  return { ander, dx, dz, afst, voor };
}
function gebruikKracht(r) {
  r.afkoel = r.def.laad * (r.ai ? 1.6 : 1); statistiek.gegooid++;
  const doel = richtOp(r);
  if (r.def.kracht === 'tak') {
    // boog naar waar de ander straks is
    let vx, vz, vy, vlucht = .75;
    if (doel.afst < 26) {
      const tx = doel.ander.x + Math.sin(doel.ander.hoek) * doel.ander.v * vlucht + (rnd() - .5) * (r.ai ? 3.6 : 1.4);
      const tz = doel.ander.z + Math.cos(doel.ander.hoek) * doel.ander.v * vlucht + (rnd() - .5) * (r.ai ? 3.6 : 1.4);
      vx = (tx - r.x) / vlucht; vz = (tz - r.z) / vlucht;
    } else { vx = Math.sin(r.hoek) * (r.v + 16); vz = Math.cos(r.hoek) * (r.v + 16); }
    vy = ZWAARTE * vlucht / 2;
    const mesh = takGeo.clone(); mesh.position.set(r.x, 1.6 + bodemHoogte(r.i), r.z); scene.add(mesh);
    takken.push({ mesh, vx, vy, vz, van: r, ligt: 0, draai: 8 + rnd() * 6 });
    if (!r.ai) toonMelding('🌿 Tak!', '#7a5a36');
  } else {
    r.spuit = .9; // seconden water
    r.spuitAchter = doel.afst < 12 && doel.voor < -.3; // ander zit achter: spatten met de staart
    if (!r.ai) toonMelding(r.spuitAchter ? '💦 Staartplons!' : '💦 Spuiten!', '#2f7fa0');
  }
  if (!r.ai) pad.tril(120, .3, .5);
}
const statistiek = { tak: 0, water: 0, gegooid: 0, naastWeg: {} };
function geraakt(r, door, soort) {
  if (r.gefinisht) return;
  statistiek[soort]++;
  if (soort === 'tak') { r.stun = 1.4; r.v *= .35; }
  else {
    // wegspoelen: opzij, naar de kant waar hij al zit (of weg van de spuiter)
    const n = NRM[r.i];
    let kant = Math.sign(r.lat - door.lat); if (!kant) kant = rnd() < .5 ? -1 : 1;
    r.duwX = n.x * kant * 9; r.duwZ = n.z * kant * 9;
    r.stun = Math.max(r.stun, .6); r.v *= .7;
  }
  if (r === speler) { toonMelding(soort === 'tak' ? 'Au! Een tak op je kop!' : 'Weggespoeld!', '#a0362a'); pad.tril(350, .9, .9); }
  else if (door === speler) toonMelding(soort === 'tak' ? 'Raak!' : 'Weggespoeld!', '#3e6b26');
}
// waterdruppels
const DRUP = 400;
const drupPos = new Float32Array(DRUP * 3), drupV = new Float32Array(DRUP * 3), drupLeven = new Float32Array(DRUP);
const drupGeo = new THREE.BufferGeometry(); drupGeo.setAttribute('position', new THREE.BufferAttribute(drupPos, 3));
const druppels = new THREE.Points(drupGeo, new THREE.PointsMaterial({ color: '#8fdcff', size: .34, transparent: true, opacity: .9, depthWrite: false,
  map: canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(200,240,255,.8)'); r.addColorStop(1, 'rgba(160,220,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }), alphaTest: .02 }));
druppels.frustumCulled = false; scene.add(druppels);
let drupVolgende = 0;
for (let k = 0; k < DRUP; k++) drupPos[k * 3 + 1] = -10;
function stapKrachten(dt) {
  // takken vliegen, raken of blijven liggen
  for (let k = takken.length - 1; k >= 0; k--) {
    const tk = takken[k], m = tk.mesh;
    if (!tk.ligt) {
      tk.vy -= ZWAARTE * dt;
      m.position.x += tk.vx * dt; m.position.y += tk.vy * dt; m.position.z += tk.vz * dt;
      m.rotation.y += tk.draai * dt; m.rotation.x += tk.draai * .4 * dt;
      for (const r of racers) {
        if (r === tk.van) continue;
        if (Math.hypot(r.x - m.position.x, r.z - m.position.z) < 1.1 && m.position.y < 2.2) { geraakt(r, tk.van, 'tak'); scene.remove(m); takken.splice(k, 1); break; }
      }
      if (takken[k] === tk && m.position.y <= .08) { m.position.y = .08; m.rotation.set(0, m.rotation.y, 0); tk.ligt = 6; }
    } else {
      tk.ligt -= dt; // blijft even op de weg liggen als obstakel
      for (const r of racers) if (Math.hypot(r.x - m.position.x, r.z - m.position.z) < .9) { r.v *= .55; tk.ligt = 0; if (r === speler) toonMelding('Over een tak gestruikeld!', '#7a5a36'); }
      if (tk.ligt <= 0) { scene.remove(m); takken.splice(k, 1); }
    }
  }
  // water spuiten
  for (const r of racers) {
    if (!(r.spuit > 0)) continue;
    r.spuit -= dt;
    const richting = r.hoek + (r.spuitAchter ? Math.PI : 0);
    const sx = Math.sin(richting), sz = Math.cos(richting);
    for (let n = 0; n < 14; n++) {
      const k = drupVolgende = (drupVolgende + 1) % DRUP;
      const spreid = (rnd() - .5) * .35;
      const kracht = 12 + rnd() * 5;
      drupPos[k * 3] = r.x + sx * .9; drupPos[k * 3 + 1] = .7 + bodemHoogte(r.i); drupPos[k * 3 + 2] = r.z + sz * .9;
      drupV[k * 3] = Math.sin(richting + spreid) * kracht + Math.sin(r.hoek) * r.v;
      drupV[k * 3 + 1] = 2.5 + rnd() * 2;
      drupV[k * 3 + 2] = Math.cos(richting + spreid) * kracht + Math.cos(r.hoek) * r.v;
      drupLeven[k] = .75;
    }
    const doel = richtOp(r);
    const hoekDoel = r.spuitAchter ? -doel.voor : doel.voor;
    if (doel.afst < 10 && hoekDoel > .85 && !(doel.ander.duwT > tijd)) { doel.ander.duwT = tijd + .5; geraakt(doel.ander, r, 'water'); }
  }
  for (let k = 0; k < DRUP; k++) {
    if (drupLeven[k] <= 0) continue;
    drupLeven[k] -= dt;
    drupV[k * 3 + 1] -= 14 * dt;
    drupPos[k * 3] += drupV[k * 3] * dt; drupPos[k * 3 + 1] += drupV[k * 3 + 1] * dt; drupPos[k * 3 + 2] += drupV[k * 3 + 2] * dt;
    if (drupLeven[k] <= 0 || drupPos[k * 3 + 1] < 0) { drupLeven[k] = 0; drupPos[k * 3 + 1] = -10; }
  }
  drupGeo.attributes.position.needsUpdate = true;
}
function ruimKrachtenOp() { takken.forEach((tk) => scene.remove(tk.mesh)); takken.length = 0; drupLeven.fill(0); for (let k = 0; k < DRUP; k++) drupPos[k * 3 + 1] = -10; }

// ---------- camera ----------
const camPos = new THREE.Vector3(), camKijk = new THREE.Vector3();
function volgCamera(dt, direct = false) {
  const r = speler, sn = Math.sin(r.hoek), cs = Math.cos(r.hoek);
  const afst = 7 + clamp(r.v, 0, 20) * .12;
  const doel = new THREE.Vector3(r.x - sn * afst, 3.4 + bodemHoogte(r.i), r.z - cs * afst);
  const kijk = new THREE.Vector3(r.x + sn * 5, 1.2 + bodemHoogte(r.i), r.z + cs * 5);
  const k = direct ? 1 : 1 - Math.exp(-4.5 * dt);
  camPos.lerp(doel, k); camKijk.lerp(kijk, direct ? 1 : 1 - Math.exp(-8 * dt));
  camera.position.copy(camPos); camera.lookAt(camKijk);
  camera.fov = lerp(camera.fov, 62 + (r.boost > 0 ? 10 : 0) + clamp(r.v, 0, 20) * .3, 1 - Math.exp(-3 * dt));
  camera.updateProjectionMatrix();
  zon.position.set(r.x + ZON_OFFSET.x, ZON_OFFSET.y, r.z + ZON_OFFSET.z); zon.target.position.set(r.x, 0, r.z);
}

// ---------- HUD en schermen ----------
const $ = (id) => document.getElementById(id);
const hud = $('hud'), stukEl = $('stuk'), aftelEl = $('aftellen'), krachtEl = $('kracht'), krachtBalk = $('krachtBalk');
let fase = 'start', gepauzeerd = false, raceTijd = 0, aftel = 0, stukIdx = -1, stukTimer = 0, boostTimer = 0;
function toonStuk(naam) { stukEl.textContent = naam; stukEl.classList.add('zicht'); stukTimer = 2.6; }
function toonBoost() { toonMelding("Alchemist's Fuel!", 'rgba(60,160,40,.9)'); }
function toonMelding(tekst, kleur) { const b = $('boost'); b.textContent = tekst; b.style.background = kleur; b.hidden = false; boostTimer = 1.8; }
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function pauzeer(aan) { gepauzeerd = aan; $('pauze').hidden = !aan; }
$('verder').onclick = () => pauzeer(false);

const kaarten = [...document.querySelectorAll('.racer')];
let gekozen = 0;
function kies(k) { gekozen = (k + kaarten.length) % kaarten.length; kaarten.forEach((b, j) => b.classList.toggle('gekozen', pad.actief && j === gekozen)); }
let geladen = false;
laden.then(() => {
  geladen = true;
  $('laden').textContent = 'Kies je racer om te starten.';
  kaarten.forEach((b) => { b.disabled = false; b.onclick = () => begin(b.dataset.racer); });
}).catch((e) => { $('laden').textContent = 'De racers konden niet geladen worden.'; console.error(e); });
document.querySelectorAll('.racer').forEach((b) => { b.disabled = true; });
$('opnieuw').onclick = () => begin(speler.soort);
function naarStart() { $('einde').hidden = true; pauzeer(false); $('start').hidden = false; hud.hidden = true; fase = 'start'; kies(gekozen); }
$('ander').onclick = naarStart;

// ---------- controller: verbinden en menu's ----------
const PAD_HINT = $('padHint').textContent;
const korteNaam = (id) => id.replace(/\s*\(.*$/, '').trim() || 'controller';
pad.onVerbonden = (naam) => {
  $('padHint').textContent = `🎮 ${korteNaam(naam)} verbonden. Kies met ◀ ▶ en druk op A.`;
  $('padHint').classList.add('aan'); kies(gekozen);
};
pad.onVerbroken = () => { $('padHint').textContent = PAD_HINT; $('padHint').classList.remove('aan'); kies(gekozen); };
let stickVorig = 0;
function padMenu() {
  if (!pad.actief) return;
  const sx = pad.links.x > .5 ? 1 : pad.links.x < -.5 ? -1 : 0;
  const naarLinks = pad.druk(KNOP.LINKS) || (sx < 0 && stickVorig >= 0), naarRechts = pad.druk(KNOP.RECHTS) || (sx > 0 && stickVorig <= 0);
  stickVorig = sx;
  if (pad.druk(KNOP.SELECT) || pad.druk(KNOP.Y)) zetRadio(radio.classList.contains('dicht'));
  if (fase === 'start') {
    if (naarLinks) kies(gekozen - 1); if (naarRechts) kies(gekozen + 1);
    if (geladen && (pad.druk(KNOP.A) || pad.druk(KNOP.START))) begin(kaarten[gekozen].dataset.racer);
  } else if (fase === 'einde') {
    if ($('einde').hidden) return;
    if (pad.druk(KNOP.A) || pad.druk(KNOP.START)) begin(speler.soort);
    else if (pad.druk(KNOP.B) || pad.druk(KNOP.X)) naarStart();
  } else if (gepauzeerd) {
    if (pad.druk(KNOP.START) || pad.druk(KNOP.A)) pauzeer(false);
    else if (pad.druk(KNOP.X)) begin(speler.soort);
    else if (pad.druk(KNOP.B)) naarStart();
  } else if (pad.druk(KNOP.START) && fase === 'race') pauzeer(true);
}

function begin(soort) {
  if (!racers.length || speler.soort !== soort) {
    racers.forEach((r) => scene.remove(r.wortel));
    const ander = soort === 'watermeloen' ? 'boomstronk' : 'watermeloen';
    speler = maakRacer(soort, false); tegen = maakRacer(ander, true); racers = [speler, tegen];
    $('stip-speler').style.background = speler.def.kleur; $('stip-tegen').style.background = tegen.def.kleur;
  }
  plaatsOpStart(); ruimKrachtenOp();
  $('krachtNaam').textContent = speler.def.krachtNaam;
  racers.forEach((r) => { zoekIndex(r); animeer(r, 0, 0); });
  volgCamera(0, true);
  $('start').hidden = true; $('einde').hidden = true; pauzeer(false); hud.hidden = false; terugNaarSpel();
  fase = 'aftellen'; aftel = 3.999; raceTijd = 0; stukIdx = -1;
}

function eindeRace() {
  fase = 'einde';
  const gewonnen = speler.eindtijd <= (tegen.gefinisht ? tegen.eindtijd : Infinity);
  $('einde-titel').textContent = gewonnen ? 'Gewonnen!' : 'Net niet…';
  $('einde-tekst').textContent = gewonnen
    ? `${speler.def.naam} wint de Forest Village Open in ${fmt(speler.eindtijd)}. Het dorp juicht!`
    : `${tegen.def.naam} was je voor. Jouw tijd: ${fmt(speler.eindtijd)}.`;
  pad.tril(gewonnen ? 600 : 250, .6, gewonnen ? 1 : .4);
  setTimeout(() => { if (fase === 'einde') $('einde').hidden = false; }, 1600);
}

// ---------- radio (Spotify) ----------
const radio = $('radio'), spotify = $('spotify');
function zetRadio(open) {
  if (open && !spotify.src) spotify.src = spotify.dataset.src; // pas laden als iemand de radio opent
  radio.classList.toggle('dicht', !open);
  $('radioKop').setAttribute('aria-expanded', String(open));
  if (!open) terugNaarSpel();
}
// na een klik in de Spotify-speler heeft die het toetsenbord; geef het terug aan het spel
function terugNaarSpel() { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); window.focus(); }
$('radioKop').addEventListener('click', () => zetRadio(radio.classList.contains('dicht')));
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) zetRadio(radio.classList.contains('dicht')); });
renderer.domElement.addEventListener('pointerdown', terugNaarSpel);

// ---------- lus ----------
const klok = new THREE.Clock();
let tijd = 0;
function lus() {
  requestAnimationFrame(lus);
  const dt = Math.min(klok.getDelta(), 1 / 30);
  pad.lees();
  padMenu();
  if (!gepauzeerd) stap(dt);
  renderer.render(scene, camera);
}
function stap(dt) {
  tijd += dt;
  texWater.offset.y -= dt * .25;
  gloeiers.forEach((g) => { g.mat.emissiveIntensity = 1 + Math.sin(tijd * 1.5 + g.fase) * .5; });
  if (pit.strook) { pit.strook.material.opacity = .4 + Math.sin(tijd * 4) * .15; pit.licht.intensity = 26 + Math.sin(tijd * 5) * 6; pit.goblin.rotation.y = -.6 + Math.sin(tijd * 1.3) * .3; }

  if (fase === 'start') {
    // langzame vlucht over het parcours achter het startscherm
    const i = Math.floor((tijd * 18) % (N - 40));
    camera.position.set(P[i].x + 6, 5, P[i].z + 6); camera.lookAt(P[i + 30].x, 1, P[i + 30].z);
    zon.position.set(P[i].x + ZON_OFFSET.x, ZON_OFFSET.y, P[i].z + ZON_OFFSET.z); zon.target.position.copy(P[i]);
  } else {
    if (fase === 'aftellen') {
      aftel -= dt;
      aftelEl.textContent = aftel > 1 ? Math.floor(aftel) : 'GO!';
      if (aftel <= 1) { fase = 'race'; pad.tril(200, .4, .6); }
    }
    if (fase === 'race' || fase === 'einde') {
      if (fase === 'race') raceTijd += dt;
      if (aftel > 0) { aftel -= dt; if (aftel <= 0) aftelEl.textContent = ''; }
      const invS = fase === 'race' && !speler.gefinisht ? (window.__race.autopiloot ? stuurAI(speler, dt) : leesInvoer()) : { gas: 0, rem: .4, stuur: 0 };
      beweeg(speler, invS, dt);
      beweeg(tegen, tegen.gefinisht && tegen.s > I_FINISH * STAP + 20 ? { gas: 0, rem: .5, stuur: 0 } : stuurAI(tegen, dt), dt);
      botsing(speler, tegen);
      stapKrachten(dt);
      for (const r of racers) {
        if (!r.gefinisht && r.s >= I_FINISH * STAP) { r.gefinisht = true; r.eindtijd = raceTijd; if (r === speler) eindeRace(); }
      }
      // stukken van het parcours
      const volgende = STUKKEN[stukIdx + 1];
      if (volgende && speler.i >= volgende.van) { stukIdx++; toonStuk(volgende.naam); }
    }
    racers.forEach((r) => animeer(r, dt, tijd));
    volgCamera(dt);
    // HUD
    $('tijd').textContent = fmt(fase === 'einde' ? speler.eindtijd : raceTijd);
    const eerste = speler.gefinisht && (!tegen.gefinisht || speler.eindtijd <= tegen.eindtijd) || (!speler.gefinisht && !tegen.gefinisht && speler.s >= tegen.s);
    $('plaats').textContent = eerste ? '1e' : '2e';
    const klaar = speler.afkoel <= 0;
    krachtEl.classList.toggle('klaar', klaar);
    krachtBalk.style.width = `${(1 - clamp(speler.afkoel / speler.def.laad, 0, 1)) * 100}%`;
    $('naastweg').hidden = !(speler.naastWeg > .25 && fase === 'race');
    const pct = (r) => clamp((r.s - I_START * STAP) / ((I_FINISH - I_START) * STAP), 0, 1) * 100;
    $('stip-speler').style.left = `${pct(speler) * .96}%`; $('stip-tegen').style.left = `${pct(tegen) * .96}%`;
  }
  if (stukTimer > 0) { stukTimer -= dt; if (stukTimer <= 0) stukEl.classList.remove('zicht'); }
  if (boostTimer > 0) { boostTimer -= dt; if (boostTimer <= 0) $('boost').hidden = true; }
  // publiek juicht als er een racer langskomt
  publiek.forEach((p) => {
    const dichtbij = racers.some((r) => Math.abs(r.i - p.i) < 90) || racers.some((r) => r.gefinisht);
    const sprong = dichtbij ? Math.abs(Math.sin(tijd * 7 + p.fase)) * .35 : Math.abs(Math.sin(tijd * 1.5 + p.fase)) * .03;
    p.g.position.y = sprong;
    const arm = dichtbij ? 2.6 + Math.sin(tijd * 9 + p.fase) * .4 : .3;
    p.g.userData.l.rotation.z = -arm; p.g.userData.r.rotation.z = arm;
  });
}
lus();

// voor tests vanuit de console
window.__race = { get speler() { return speler; }, get tegen() { return tegen; }, get fase() { return fase; }, begin, toets, autopiloot: false, statistiek,
  sim(sec) { for (let k = 0; k < sec * 60; k++) stap(1 / 60); } };
