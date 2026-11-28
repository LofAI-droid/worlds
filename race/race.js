// Forest Village Open — een race door het sprookjesbos.
// De speler kiest een racer (watermeloen of boomstronk), de computer bestuurt de andere.
// Alles behalve de twee racers wordt hier met three.js opgebouwd (procedurele texturen op canvas).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Pads, KNOP } from './pad.js';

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
// Zes personages, elk met een eigen manier van bewegen en een eigen kracht.
const RACERS = {
  watermeloen: { naam: 'Watermeloen', kleur: '#4fc36a', vmax: 16.5, acc: 10, draai: 2.5, stijl: 'kruip', hoogte: 1.3,
    kracht: 'spuit', laad: 5, krachtNaam: '💦 Spuiten', uitleg: 'kruipt wendbaar · spuit je van de weg' },
  boomstronk: { naam: 'Boomstronk', kleur: '#c27a3a', vmax: 17.8, acc: 8, draai: 2.05, stijl: 'hup', hoogte: 1.5,
    kracht: 'tak', laad: 3.5, krachtNaam: '🌿 Tak gooien', uitleg: 'huppelt snel · gooit takken' },
  klokmannetje: { naam: 'Klokmannetje', kleur: '#2bb5a8', vmax: 17, acc: 9.5, draai: 2.3, stijl: 'dribbel', hoogte: 1.3,
    kracht: 'klok', laad: 7, krachtNaam: '⏱️ Tijd stilzetten', uitleg: 'dribbelt · zet de tijd stil voor wie dichtbij is' },
  raket: { naam: 'Bliksemraket', kleur: '#f2c230', vmax: 18.6, acc: 9, draai: 1.8, stijl: 'zweef', hoogte: 1.55,
    kracht: 'bliksem', laad: 6, krachtNaam: '⚡ Bliksem', uitleg: 'zweeft razendsnel, minder grip · bliksem op wie voor je zit' },
  spookje: { naam: 'Spookje', kleur: '#e05aa0', vmax: 16.9, acc: 9, draai: 2.4, stijl: 'spook', hoogte: 1.5,
    kracht: 'slijm', laad: 4, krachtNaam: '🩷 Spookslijm', uitleg: 'zweeft golvend · laat slijm achter' },
  stokmannetje: { naam: 'Stokmannetje', kleur: '#e8e8e8', vmax: 17.2, acc: 9.5, draai: 2.3, stijl: 'ren', hoogte: 1.8,
    kracht: 'verf', laad: 4.5, krachtNaam: '🎨 Graffiti', uitleg: 'rent · spuit verf in je gezicht' },
};
const SOORTEN = Object.keys(RACERS);
const modellen = {};
const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/');
const loader = new GLTFLoader().setDRACOLoader(draco);
const laden = Promise.all(SOORTEN.map((k) => new Promise((ok, fout) => loader.load(`${k}.glb`, (g) => {
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  modellen[k] = g.scene; ok();
}, undefined, fout))));

// zwevende icoontjes boven een racer (geraakt, bevroren, …) en het label van een speler
const iconTex = {};
function tekstSprite(tekst, kleur = null) {
  const sleutel = tekst + (kleur || '');
  if (!iconTex[sleutel]) {
    iconTex[sleutel] = canvasTex(128, 128, (g, w, h) => {
      if (kleur) { g.fillStyle = kleur; g.beginPath(); g.arc(w / 2, h / 2, 54, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); }
      g.font = kleur ? 'bold 64px system-ui, sans-serif' : '88px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = kleur ? '#fff' : '#000';
      g.fillText(tekst, w / 2, h / 2 + 6);
    });
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex[sleutel], depthTest: false, transparent: true }));
  s.renderOrder = 10;
  return s;
}

function maakRacer(soort, mens) {
  const def = RACERS[soort];
  const wortel = new THREE.Group(), kantel = new THREE.Group();
  kantel.add(modellen[soort]); wortel.add(kantel); scene.add(wortel);
  const icoon = tekstSprite('💫'); icoon.scale.setScalar(.8); icoon.position.y = def.hoogte + .5; icoon.visible = false; wortel.add(icoon);
  const r = { soort, def, mens, ai: !mens, wortel, kantel, icoon, icoonNu: '💫', x: 0, z: 0, hoek: 0, v: 0, i: I_START, s: I_START * STAP, lat: 0,
    fase: 0, boost: 0, draaiV: 0, gefinisht: false, eindtijd: 0, rij: 0, afkoel: 3, stun: 0, vries: 0, verf: 0, lucht: 0,
    duwX: 0, duwZ: 0, spuit: 0, spuitAchter: false, naastWeg: 0, kunde: 1, negeer: new Set(), geraaktDoor: new Set() };
  if (mens) { const label = tekstSprite(`S${mens.nr}`, def.kleur === '#e8e8e8' ? '#555' : def.kleur); label.material.sizeAttenuation = false; label.scale.setScalar(.075); label.position.y = def.hoogte + 1.1; wortel.add(label); r.label = label; }
  return r;
}

let racers = [], mensen = [];
function plaatsOpStart() {
  const volgorde = [...racers].sort(() => rnd() - .5);
  volgorde.forEach((r, k) => {
    const rij = Math.floor(k / 2), kant = k % 2 ? -1 : 1;
    const i = I_START - 4 - Math.round(rij * 4.5 / STAP);
    r.x = P[i].x + NRM[i].x * 1.5 * kant; r.z = P[i].z + NRM[i].z * 1.5 * kant;
    Object.assign(r, { hoek: Math.atan2(T[i].x, T[i].z), v: 0, i, s: i * STAP, boost: 0, gefinisht: false, eindtijd: 0, fase: rnd() * 3,
      rij: (rnd() - .5) * 1.4, afkoel: 2 + rnd() * 2, stun: 0, vries: 0, verf: 0, lucht: 0, duwX: 0, duwZ: 0, spuit: 0, naastWeg: 0,
      kunde: r.ai ? .9 + rnd() * .1 : 1 });
    r.negeer.clear(); r.geraaktDoor.clear();
  });
}

// ---------- hindernissen ----------
// Omgevallen stammen, modderpoelen, rollende rotsen, een slingerende tak, springpaddenstoelen en
// kristallen die je kracht opladen. Ze liggen op vaste plaatsen; de rotsen en de tak bewegen.
const hindernissen = [];
{
  const sNaar = (i) => i * STAP;
  const vrij = (i) => Math.abs(i - I_BRUG) * STAP > BRUG_HALF + 22 && Math.abs(i - I_PIT) * STAP > 24 && i > I_START + 40 / STAP && i < I_FINISH - 30 / STAP;
  const matModder = new THREE.MeshStandardMaterial({ color: '#3a2a18', roughness: .35, metalness: .1, transparent: true, opacity: .92 });
  const matRots = new THREE.MeshStandardMaterial({ color: '#7d7b6c', roughness: .95, flatShading: true });
  const matPaddo = new THREE.MeshStandardMaterial({ color: '#d13bd6', emissive: '#7a1a8a', emissiveIntensity: .6, roughness: .4 });
  const matStip = new THREE.MeshStandardMaterial({ color: '#fff4fb' });
  const matKristal = new THREE.MeshStandardMaterial({ color: '#7dffe0', emissive: '#3affc8', emissiveIntensity: 1.8, transparent: true, opacity: .9 });
  const PATROON = ['stam', 'modder', 'kristal', 'stam', 'paddo', 'rots', 'stam', 'modder', 'paddo', 'kristal', 'rots', 'stam'];
  let k = 0, kant = 1;
  for (let i = I_START + Math.round(45 / STAP); i < I_FINISH; i += Math.round((30 + rnd() * 12) / STAP)) {
    if (!vrij(i)) continue;
    const soort = PATROON[k++ % PATROON.length];
    const p = P[i], n = NRM[i], hoek = Math.atan2(T[i].x, T[i].z);
    const h = { soort, i, s: sNaar(i), id: hindernissen.length };
    if (soort === 'stam') {
      kant = -kant;
      h.lat = kant * 1.3; h.half = 2.0; // dekt lat ±(1.3 ± 2.0): laat aan de andere kant een gat van ~2,4 m
      const m = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, h.half * 2 + .8, 10), matSchors);
      m.rotation.order = 'YXZ'; m.rotation.set(0, hoek, Math.PI / 2);
      m.position.set(p.x + n.x * h.lat, .42, p.z + n.z * h.lat); m.castShadow = m.receiveShadow = true;
      const mos = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4f7a2a', map: texBlad }));
      mos.position.copy(m.position).y += .25; mos.scale.set(1.6, .4, 1); mos.rotation.y = hoek;
      scene.add(m, mos); h.mesh = m;
    } else if (soort === 'modder') {
      h.lat = (rnd() - .5) * 2.4; h.lengte = 3.4; h.breed = 1.9;
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), matModder);
      m.rotation.x = -Math.PI / 2; m.scale.set(h.breed, h.lengte, 1);
      const g = new THREE.Group(); g.add(m); g.position.set(p.x + n.x * h.lat, .045, p.z + n.z * h.lat); g.rotation.y = hoek; scene.add(g);
      for (let b = 0; b < 4; b++) { // bubbels
        const bel = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), matModder);
        bel.position.set(g.position.x + (rnd() - .5) * 1.6, .08, g.position.z + (rnd() - .5) * 1.6); scene.add(bel);
      }
      h.mesh = g;
    } else if (soort === 'rots') {
      h.r = 1.05; h.fase = rnd() * 6; h.amp = WEG + 3.5; h.snel = 1.05 + rnd() * .3;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(h.r, 1), matRots); m.castShadow = true; scene.add(m); h.mesh = m;
      h.lat = 0;
    } else if (soort === 'paddo') {
      h.lat = (rnd() - .5) * 3;
      const g = new THREE.Group();
      const hoed = new THREE.Mesh(new THREE.SphereGeometry(.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), matPaddo); hoed.scale.y = .45;
      for (let s = 0; s < 6; s++) { const st = new THREE.Mesh(new THREE.CircleGeometry(.13, 8), matStip); const a = s * 1.05; st.position.set(Math.cos(a) * .55, .36, Math.sin(a) * .55); st.rotation.x = -1.2; st.lookAt(Math.cos(a) * 2, 2, Math.sin(a) * 2); hoed.add(st); }
      g.add(hoed); g.position.set(p.x + n.x * h.lat, .02, p.z + n.z * h.lat); scene.add(g); h.mesh = g; h.hoed = hoed;
    } else if (soort === 'kristal') {
      h.lat = (rnd() - .5) * 2.6; h.weg = 0;
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(.4, 0), matKristal); m.scale.y = 1.6;
      m.position.set(p.x + n.x * h.lat, 1.1, p.z + n.z * h.lat); scene.add(m); h.mesh = m;
    }
    hindernissen.push(h);
  }
  // slingerende tak voor de brug
  {
    const i = I_BRUG - Math.round((BRUG_HALF + 14) / STAP), p = P[i], n = NRM[i];
    const h = { soort: 'slinger', i, s: i * STAP, id: hindernissen.length, lat: 0, fase: 0 };
    const as = new THREE.Group(); as.position.set(p.x, 7, p.z); as.rotation.y = Math.atan2(T[i].x, T[i].z);
    const touw = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 6, 5), new THREE.MeshStandardMaterial({ color: '#8a7a55' })); touw.position.y = -3;
    const blok = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 2.4, 10), matSchors); blok.rotation.z = Math.PI / 2; blok.position.y = -6.1; blok.castShadow = true;
    const balk = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 10, 8), matSchors); balk.rotation.z = Math.PI / 2;
    as.add(touw, blok, balk); scene.add(as);
    h.as = as; h.slinger = new THREE.Group(); // touw + blok draaien rond de as
    h.slinger.add(touw, blok); as.add(h.slinger);
    h.p = p; h.n = n;
    hindernissen.push(h);
    for (const zij of [-1, 1]) { const paal = new THREE.Mesh(new THREE.CylinderGeometry(.3, .4, 7.4, 8), matSchors); paal.position.set(p.x + n.x * 5 * zij, 3.7, p.z + n.z * 5 * zij); paal.castShadow = true; scene.add(paal); }
    balk.scale.y = 1;
  }
}
const nabijHindernis = (r, h) => Math.abs(r.s - h.s) < 1.2;
function stapHindernissen(dt) {
  for (const h of hindernissen) {
    if (h.soort === 'rots') {
      // rolt heen en weer over de weg
      const lat = Math.sin(tijd * h.snel + h.fase) * h.amp;
      const vLat = Math.cos(tijd * h.snel + h.fase) * h.amp * h.snel;
      h.lat = lat; h.vLat = vLat;
      const p = P[h.i], n = NRM[h.i];
      h.mesh.position.set(p.x + n.x * lat, h.r * .85, p.z + n.z * lat);
      h.mesh.rotation.x += vLat * dt / h.r;
    } else if (h.soort === 'slinger') {
      const a = Math.sin(tijd * 1.5) * .72;
      h.slinger.rotation.z = a;
      h.lat = -Math.sin(a) * 6.1; h.vLat = -Math.cos(tijd * 1.5) * .72 * 1.5 * 6.1;
    } else if (h.soort === 'paddo') {
      if (h.boing > 0) { h.boing -= dt; h.hoed.scale.y = .45 * (1 - Math.sin(h.boing * 20) * .3 * h.boing); }
    } else if (h.soort === 'kristal') {
      if (h.weg > 0) { h.weg -= dt; h.mesh.visible = h.weg <= 0; }
      h.mesh.rotation.y += dt * 2; h.mesh.position.y = 1.1 + Math.sin(tijd * 3 + h.id) * .15;
    }
  }
  for (const r of racers) {
    for (const h of hindernissen) {
      if (Math.abs(r.s - h.s) > 3) continue;
      const dl = r.lat - h.lat;
      if (h.soort === 'stam') {
        if (r.lucht > 0) continue;
        if (nabijHindernis(r, h) && Math.abs(dl) < h.half + .45 && r.v > 0) {
          // tegen de stam: bijna stil, een stukje terug
          r.x -= T[r.i].x * 1.0; r.z -= T[r.i].z * 1.0; r.v *= .12; r.stun = Math.max(r.stun, .7); r.negeer.delete(h.id);
          melding(r, 'Bonk! Een boomstam!', '#7a5a36'); tril(r, 260, .9, .8);
        }
      } else if (h.soort === 'modder') {
        if (r.lucht <= 0 && Math.abs(r.s - h.s) < h.lengte && Math.abs(dl) < h.breed + .2) r.inModder = .15;
      } else if (h.soort === 'rots' || h.soort === 'slinger') {
        const straal = h.soort === 'rots' ? h.r + .6 : 1.6;
        if (Math.abs(r.s - h.s) < straal && Math.abs(dl) < straal && !(r.geraaktT > tijd)) {
          r.geraaktT = tijd + 1;
          const n = NRM[r.i], zij = Math.sign(h.vLat || dl) || 1;
          r.duwX = n.x * zij * 10; r.duwZ = n.z * zij * 10; r.v *= .3; r.stun = Math.max(r.stun, 1.1);
          melding(r, h.soort === 'rots' ? 'Overrold door een rotsblok!' : 'Weggemept door de tak!', '#a0362a'); tril(r, 320, 1, .9);
        }
      } else if (h.soort === 'paddo') {
        if (r.lucht <= 0 && Math.abs(r.s - h.s) < 1.1 && Math.abs(dl) < 1.1) {
          r.lucht = .95; r.boost = Math.max(r.boost, 1.4); r.v = Math.max(r.v, r.def.vmax); h.boing = .5;
          melding(r, 'Boing!', '#9a2fa0'); tril(r, 150, .4, .5);
        }
      } else if (h.soort === 'kristal') {
        if (h.weg <= 0 && Math.abs(r.s - h.s) < 1.2 && Math.abs(dl) < 1.2) {
          h.weg = 6; h.mesh.visible = false; r.afkoel = 0;
          melding(r, 'Kristal: kracht opgeladen!', '#1f8a78'); tril(r, 120, .3, .4);
        }
      }
    }
  }
}
function ruimHindernissenOp() { for (const h of hindernissen) { if (h.soort === 'kristal') { h.weg = 0; h.mesh.visible = true; } } }

// ---------- invoer ----------
// Toetsenbord: één speler mag alles gebruiken. Met meer spelers delen twee spelers het toetsenbord:
// links = W A S D + Spatie, rechts = pijltjes + Enter. Elke controller is een eigen speler.
const ingedrukt = new Set();
const touchToets = {};
const SCHEMA = {
  links: { gas: ['KeyW'], rem: ['KeyS'], l: ['KeyA'], r: ['KeyD'], kracht: ['Space'] },
  rechts: { gas: ['ArrowUp'], rem: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], kracht: ['Enter', 'NumpadEnter', 'ShiftRight', 'Numpad0'] },
};
const SPEL_TOETSEN = new Set(Object.values(SCHEMA).flatMap((s) => Object.values(s).flat()));
addEventListener('keydown', (e) => {
  ingedrukt.add(e.code);
  if (SPEL_TOETSEN.has(e.code) && fase !== 'start') e.preventDefault();
  if (e.repeat) return;
  if (fase === 'start') menuToets(e);
  else if (e.code === 'Escape' && fase === 'race') pauzeer(!gepauzeerd);
  else if (e.code === 'KeyR' && (fase === 'race' || fase === 'einde' || gepauzeerd)) begin();
  else if (fase === 'einde' && !$('einde').hidden && (e.code === 'Enter' || e.code === 'Space')) begin();
});
addEventListener('keyup', (e) => ingedrukt.delete(e.code));
addEventListener('blur', () => { ingedrukt.clear(); for (const k in touchToets) touchToets[k] = false; });
const touch = document.getElementById('touch');
const isTouch = matchMedia('(pointer: coarse)').matches;
touch.querySelectorAll('button').forEach((b) => {
  const k = b.dataset.k;
  const aan = (e) => { e.preventDefault(); touchToets[k] = true; b.classList.add('aan'); };
  const uit = (e) => { e.preventDefault(); touchToets[k] = false; b.classList.remove('aan'); };
  b.addEventListener('pointerdown', aan); b.addEventListener('pointerup', uit); b.addEventListener('pointercancel', uit); b.addEventListener('pointerleave', uit);
});
const pads = new Pads();
const houdt = (lijst) => lijst.some((c) => ingedrukt.has(c));
function leesSchema(s, inv) {
  if (houdt(s.gas)) inv.gas = 1; if (houdt(s.rem)) inv.rem = 1;
  if (houdt(s.l)) inv.stuur += 1; if (houdt(s.r)) inv.stuur -= 1;
  if (houdt(s.kracht)) inv.kracht = true;
}
function leesPad(p, inv) {
  if (!p) return;
  if (p.links.d > 0) inv.stuur = -p.links.x;
  if (p.houd(KNOP.LINKS)) inv.stuur = 1; if (p.houd(KNOP.RECHTS)) inv.stuur = -1;
  inv.gas = Math.max(inv.gas, p.rt, p.houd(KNOP.A) ? 1 : 0, p.houd(KNOP.OP) ? 1 : 0);
  inv.rem = Math.max(inv.rem, p.lt, p.houd(KNOP.B) ? 1 : 0, p.houd(KNOP.NEER) ? 1 : 0);
  if (p.houd(KNOP.X) || p.houd(KNOP.RB)) inv.kracht = true;
}
function leesInvoer(mens) {
  const inv = { gas: 0, rem: 0, stuur: 0, kracht: false };
  const a = mens.apparaat;
  if (a.type === 'alles') {
    leesSchema(SCHEMA.links, inv); leesSchema(SCHEMA.rechts, inv);
    if (touchToets.v) inv.gas = 1; if (touchToets.a) inv.rem = 1; if (touchToets.l) inv.stuur += 1; if (touchToets.r) inv.stuur -= 1; if (touchToets.k) inv.kracht = true;
    for (const p of pads.alle) leesPad(p, inv);
  } else if (a.type === 'kb') leesSchema(SCHEMA[a.schema], inv);
  else leesPad(pads.get(a.index), inv);
  inv.stuur = clamp(inv.stuur, -1, 1);
  return inv;
}
/** Welke speler bedient wat? Eén speler: alles. Meer: eerst de controllers, dan de twee helften van het toetsenbord. */
function apparatenVoor(n) {
  if (n === 1) return [{ type: 'alles', label: pads.alle.length ? 'toetsenbord of controller' : 'toetsenbord' }];
  const lijst = pads.alle.map((p, k) => ({ type: 'pad', index: p.index, label: `🎮 controller ${k + 1}` }));
  lijst.push({ type: 'kb', schema: 'links', label: '⌨️ W A S D + Spatie' }, { type: 'kb', schema: 'rechts', label: '⌨️ pijltjes + Enter' });
  return lijst.slice(0, n);
}
const maxSpelers = () => Math.min(4, pads.alle.length + 2);
function tril(r, duur, zwak, sterk) {
  if (!r.mens) return;
  const a = r.mens.apparaat;
  if (a.type === 'pad') pads.tril(a.index, duur, zwak, sterk);
  else if (a.type === 'alles') pads.alle.forEach((p) => pads.tril(p.index, duur, zwak, sterk));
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

const tegenstanders = (r) => racers.filter((x) => x !== r && !x.gefinisht);
function richting(r, ander) {
  const dx = ander.x - r.x, dz = ander.z - r.z, afst = Math.hypot(dx, dz);
  return { ander, dx, dz, afst, voor: (dx * Math.sin(r.hoek) + dz * Math.cos(r.hoek)) / (afst || 1) };
}
function dichtste(r, voorwaarde = () => true) {
  let best = null;
  for (const a of tegenstanders(r)) { const d = richting(r, a); if (voorwaarde(d) && (!best || d.afst < best.afst)) best = d; }
  return best;
}
const KRACHT_DOEL = {
  tak: (r) => dichtste(r, (d) => d.afst < 24),
  spuit: (r) => dichtste(r, (d) => d.afst < 10 && Math.abs(d.voor) > .6),
  klok: (r) => dichtste(r, (d) => d.afst < 10),
  bliksem: (r) => dichtste(r, (d) => d.ander.s > r.s && d.afst < 45),
  slijm: (r) => dichtste(r, (d) => d.ander.s < r.s && d.afst < 18),
  verf: (r) => dichtste(r, (d) => d.afst < 8 && d.voor > .5),
};

function stuurAI(r, dt) {
  const vooruit = Math.round((7 + r.v * .55) / STAP);
  const j = Math.min(N, r.i + vooruit);
  const opBrug = Math.abs(j - I_BRUG) * STAP < BRUG_HALF + 6;
  r.rij += (rnd() - .5) * dt * 1.2; r.rij = clamp(r.rij, -1.1, 1.1);
  let lijnLat = opBrug ? 0 : r.rij;
  let doelVFactor = 1;
  // hindernissen verderop ontwijken (of juist opzoeken); een minder goede tegenstander mist er soms een
  for (const h of hindernissen) {
    const voor = h.s - r.s;
    if (voor < -1.5 || voor > 26) continue;
    if (!r.negeer.has(h.id) && !r.besloten?.has(h.id)) { (r.besloten ||= new Set()).add(h.id); if (rnd() > r.kunde * .92) r.negeer.add(h.id); }
    if (r.negeer.has(h.id)) continue;
    if (h.soort === 'stam') lijnLat = -Math.sign(h.lat) * (WEG - 1.1);
    else if (h.soort === 'modder') lijnLat = h.lat > 0 ? h.lat - h.breed - 1 : h.lat + h.breed + 1;
    else if (h.soort === 'paddo' || (h.soort === 'kristal' && r.afkoel > 1 && h.weg <= 0)) lijnLat = h.lat;
    else if ((h.soort === 'rots' || h.soort === 'slinger') && voor < 14) {
      // even inhouden als het ding op onze lijn zit en naar ons toe komt
      if (Math.abs(h.lat - r.lat) < 3) doelVFactor = .55;
    }
    lijnLat = clamp(lijnLat, -WEG + .7, WEG - .7);
    break;
  }
  const doelX = P[j].x + NRM[j].x * lijnLat, doelZ = P[j].z + NRM[j].z * lijnLat;
  const gewenst = Math.atan2(doelX - r.x, doelZ - r.z);
  let d = gewenst - r.hoek; d = Math.atan2(Math.sin(d), Math.cos(d));
  const k = Math.min(N, r.i + Math.round(18 / STAP));
  const bocht = Math.acos(clamp(T[r.i].dot(T[k]), -1, 1));
  let doelV = r.def.vmax * (1 - clamp(bocht / .9, 0, .45)) * .94 * r.kunde * doelVFactor;
  // elastiek: de computer blijft in de buurt van de mensen, zodat het spannend blijft
  if (r.ai && mensen.length) {
    const kop = Math.max(...mensen.map((m) => m.racer.s)), staart = Math.min(...mensen.map((m) => m.racer.s));
    if (r.s - kop > 30) doelV *= .86; else if (r.s - staart < -35) doelV *= 1.08;
  }
  if (r.verf > 0) d += Math.sin(tijd * 5 + r.fase) * .9; // verf in de ogen: slingeren
  const kracht = r.afkoel <= 0 && !!KRACHT_DOEL[r.def.kracht](r) && rnd() < dt * .35;
  return { gas: r.v < doelV ? 1 : 0, rem: r.v > doelV + 2 ? .6 : 0, stuur: clamp(d * 2.2, -1, 1), kracht };
}

function beweeg(r, inv, dt) {
  const d = r.def;
  if (r.vries > 0) { r.vries -= dt; r.v = 0; r.draaiV = 0; zoekIndex(r); return; } // tijd staat stil
  const offroad = r.lucht <= 0 && Math.abs(r.lat || 0) > halfBreedte(r.i) + .2;
  r.naastWeg = offroad ? r.naastWeg + dt : 0;
  if (r.inModder > 0) r.inModder -= dt;
  const vmax = d.vmax * (r.boost > 0 ? 1.35 : 1) * (offroad ? .32 : 1) * (r.stun > 0 ? .35 : 1) * (r.inModder > 0 ? .42 : 1) * (r.verf > 0 ? .85 : 1);
  if ((offroad || r.inModder > 0) && r.v > vmax) r.v -= r.v * 2.2 * dt; // mos, wortels en modder remmen hard af
  if (inv.kracht && r.afkoel <= 0 && !r.gefinisht && fase === 'race') gebruikKracht(r);
  if (r.afkoel > 0) r.afkoel -= dt;
  if (r.stun > 0) r.stun -= dt;
  if (r.verf > 0) r.verf -= dt;
  if (r.lucht > 0) r.lucht -= dt;
  if (inv.gas > 0) r.v += d.acc * inv.gas * dt * (r.v < 0 ? 2 : Math.max(0, 1 - r.v / vmax) * 1.6);
  if (inv.rem > 0) r.v -= (r.v > 0 ? 18 : 6) * inv.rem * dt;
  r.v -= r.v * (inv.gas > 0 ? .08 : .9) * dt;
  if (r.v > vmax) r.v = lerp(r.v, vmax, 1 - Math.exp(-3 * dt));
  r.v = Math.max(r.v, -5);
  const grip = clamp(Math.abs(r.v) / 5, 0, 1) * Math.sign(r.v || 1) * (r.lucht > 0 ? .4 : 1);
  const draai = inv.stuur * d.draai * grip * (r.boost > 0 ? .85 : 1);
  r.draaiV = lerp(r.draaiV, draai, 1 - Math.exp(-(d.stijl === 'zweef' ? 5 : 10) * dt));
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
  if (Math.abs(r.i - (I_PIT - Math.round(3 / STAP))) < 4 && Math.abs(r.lat) < halfBreedte(r.i) && r.boost < 2) {
    r.boost = 2.8; melding(r, "Alchemist's Fuel!", 'rgba(60,160,40,.9)'); tril(r, 300, .5, .8);
  }
}

function botsingen() {
  for (let a = 0; a < racers.length; a++) for (let b = a + 1; b < racers.length; b++) {
    const A = racers[a], B = racers[b];
    const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), min = 1.4;
    if (d < min && d > 0.001) {
      const duw = (min - d) / 2, nx = dx / d, nz = dz / d;
      A.x -= nx * duw; A.z -= nz * duw; B.x += nx * duw; B.z += nz * duw;
      (A.s < B.s ? A : B).v *= .96;
      if (!(A.botsT > tijd)) { A.botsT = tijd + .6; tril(A, 100, .6, .2); }
      if (!(B.botsT > tijd)) { B.botsT = tijd + .6; tril(B, 100, .6, .2); }
    }
  }
}

function animeer(r, dt) {
  const v = Math.abs(r.v), mate = clamp(v / 6, 0, 1);
  let y = bodemHoogte(r.i), kantelX = 0, kantelZ = 0, wieg = 0, sy = 1;
  if (r.vries <= 0) {
    const st = r.def.stijl;
    if (st === 'kruip') {
      r.fase += dt * (3 + v * 1.1);
      wieg = Math.sin(r.fase * 2) * .16 * mate;
      y += Math.abs(Math.sin(r.fase * 2)) * .06 * mate + Math.sin(tijd * 2) * .01;
      kantelZ = -r.draaiV * .14 * mate + Math.sin(r.fase * 2) * .06 * mate;
      kantelX = Math.sin(r.fase * 4) * .03 * mate;
    } else if (st === 'hup') {
      r.fase += dt * (1.2 + v * .32);
      const sprong = Math.abs(Math.sin(r.fase * Math.PI));
      y += sprong * .55 * mate + (1 - mate) * Math.abs(Math.sin(tijd * 2.5)) * .03;
      kantelX = Math.cos(r.fase * Math.PI) * Math.sign(Math.sin(r.fase * Math.PI)) * .22 * mate;
      kantelZ = -r.draaiV * .1 * mate;
      sy = 1 - (1 - sprong) ** 6 * .12 * mate;
    } else if (st === 'dribbel') {
      r.fase += dt * (4 + v * .9);
      y += Math.abs(Math.sin(r.fase * Math.PI)) * .14 * mate;
      kantelZ = Math.sin(r.fase * Math.PI) * .13 * mate - r.draaiV * .1 * mate;
      kantelX = .12 * mate;
    } else if (st === 'ren') {
      r.fase += dt * (3 + v * .75);
      y += Math.abs(Math.sin(r.fase * Math.PI)) * .12 * mate;
      kantelX = .28 * mate; wieg = Math.sin(r.fase * Math.PI) * .08 * mate;
      kantelZ = -r.draaiV * .12 * mate;
    } else { // zweef en spook
      r.fase += dt;
      y += .35 + Math.sin(tijd * 2.2 + r.fase * .3) * .1;
      kantelZ = -r.draaiV * .32 * mate; kantelX = .14 * mate;
      if (st === 'spook') { wieg = Math.sin(tijd * 3 + r.fase) * .15; kantelZ += Math.sin(tijd * 2.4) * .1; }
    }
  }
  if (r.lucht > 0) y += Math.sin(Math.PI * (1 - r.lucht / .95)) * 2.4;
  if (r.stun > 0) { wieg += Math.sin(r.stun * 14) * .5 * Math.min(1, r.stun); kantelZ += Math.sin(r.stun * 9) * .25; }
  r.wortel.position.set(r.x, y, r.z);
  r.wortel.rotation.y = r.hoek + wieg;
  r.kantel.rotation.set(kantelX, 0, kantelZ);
  r.kantel.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
  // icoontje boven het hoofd
  const icoon = r.vries > 0 ? '⏱️' : r.verf > 0 ? '🎨' : r.stun > 0 ? '💫' : null;
  r.icoon.visible = !!icoon;
  if (icoon && icoon !== r.icoonNu) { r.icoonNu = icoon; r.icoon.material.map = tekstSprite(icoon).material.map; }
}

// ---------- krachten ----------
const ZWAARTE = 18;
const takken = [], plassen = [], flitsen = [], ringen = [];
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
const matSlijm = new THREE.MeshStandardMaterial({ color: '#ff5fbf', emissive: '#c0207f', emissiveIntensity: .5, roughness: .15, transparent: true, opacity: .85 });
const matBliksem = new THREE.LineBasicMaterial({ color: '#fff7a8' });
const flitsLicht = new THREE.PointLight('#fff2a0', 0, 30, 1.5); scene.add(flitsLicht);

// deeltjes: waterdruppels en verfspatten
const DRUP = 700;
const drupPos = new Float32Array(DRUP * 3), drupV = new Float32Array(DRUP * 3), drupKleur = new Float32Array(DRUP * 3), drupLeven = new Float32Array(DRUP);
const drupGeo = new THREE.BufferGeometry();
drupGeo.setAttribute('position', new THREE.BufferAttribute(drupPos, 3));
drupGeo.setAttribute('color', new THREE.BufferAttribute(drupKleur, 3));
const druppels = new THREE.Points(drupGeo, new THREE.PointsMaterial({ size: .34, vertexColors: true, transparent: true, opacity: .92, depthWrite: false,
  map: canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }), alphaTest: .02 }));
druppels.frustumCulled = false; scene.add(druppels);
let drupVolgende = 0;
for (let k = 0; k < DRUP; k++) drupPos[k * 3 + 1] = -10;
const tmpKleur = new THREE.Color();
function stootDeeltje(x, y, z, vx, vy, vz, kleur, leven = .75) {
  const k = drupVolgende = (drupVolgende + 1) % DRUP;
  drupPos.set([x, y, z], k * 3); drupV.set([vx, vy, vz], k * 3);
  tmpKleur.set(kleur); drupKleur.set([tmpKleur.r, tmpKleur.g, tmpKleur.b], k * 3); drupLeven[k] = leven;
}
const VERFKLEUREN = ['#ff3b6b', '#ffd23b', '#3bd1ff', '#7dff3b', '#c43bff', '#ff8a3b'];

function gebruikKracht(r) {
  r.afkoel = r.def.laad * (r.ai ? 2.2 : 1); statistiek.gebruikt++;
  const soort = r.def.kracht;
  const doel = KRACHT_DOEL[soort](r);
  if (soort === 'tak') {
    let vx, vz, vlucht = .75;
    if (doel) {
      const spreid = r.ai ? 3.6 : 1.4;
      const tx = doel.ander.x + Math.sin(doel.ander.hoek) * doel.ander.v * vlucht + (rnd() - .5) * spreid;
      const tz = doel.ander.z + Math.cos(doel.ander.hoek) * doel.ander.v * vlucht + (rnd() - .5) * spreid;
      vx = (tx - r.x) / vlucht; vz = (tz - r.z) / vlucht;
    } else { vx = Math.sin(r.hoek) * (r.v + 16); vz = Math.cos(r.hoek) * (r.v + 16); }
    const mesh = takGeo.clone(); mesh.position.set(r.x, 1.6 + bodemHoogte(r.i), r.z); scene.add(mesh);
    takken.push({ mesh, vx, vy: ZWAARTE * vlucht / 2, vz, van: r, ligt: 0, draai: 8 + rnd() * 6 });
    melding(r, '🌿 Tak!', '#7a5a36');
  } else if (soort === 'spuit') {
    r.spuit = .9; r.spuitAchter = !!doel && doel.voor < -.3; r.geraaktDoor.clear();
    melding(r, r.spuitAchter ? '💦 Staartplons!' : '💦 Spuiten!', '#2f7fa0');
  } else if (soort === 'klok') {
    // tijd stilzetten voor iedereen in de buurt
    let n = 0;
    for (const a of tegenstanders(r)) if (richting(r, a).afst < 10) { a.vries = 1.4; n++; geraakt(a, r, 'klok'); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1.1, 40), new THREE.MeshBasicMaterial({ color: '#bff6ff', transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(r.x, .3, r.z); scene.add(ring); ringen.push({ mesh: ring, t: 0 });
    melding(r, n ? `⏱️ Tijd stil! (${n})` : '⏱️ Tik tak… niemand dichtbij', '#1f8a8a');
  } else if (soort === 'bliksem') {
    const doelR = doel ? doel.ander : null;
    const tx = doelR ? doelR.x : r.x + Math.sin(r.hoek) * 20, tz = doelR ? doelR.z : r.z + Math.cos(r.hoek) * 20;
    const punten = [];
    for (let k = 0; k <= 10; k++) {
      const f = k / 10;
      punten.push(new THREE.Vector3(tx + (k && k < 10 ? (rnd() - .5) * 1.6 : 0), 26 * (1 - f) + 1, tz + (k && k < 10 ? (rnd() - .5) * 1.6 : 0)));
    }
    const lijn = new THREE.Line(new THREE.BufferGeometry().setFromPoints(punten), matBliksem); scene.add(lijn);
    flitsen.push({ mesh: lijn, t: .35 });
    flitsLicht.position.set(tx, 4, tz); flitsLicht.intensity = 80;
    if (doelR) geraakt(doelR, r, 'bliksem');
    melding(r, doelR ? `⚡ Bliksem op ${doelR.def.naam}!` : '⚡ Mis!', '#a08a10');
  } else if (soort === 'slijm') {
    const x = r.x - Math.sin(r.hoek) * 2.4, z = r.z - Math.cos(r.hoek) * 2.4;
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), matSlijm); m.rotation.x = -Math.PI / 2; m.position.set(x, .06 + bodemHoogte(r.i), z);
    m.scale.set(.2, .2, .2); scene.add(m);
    plassen.push({ mesh: m, x, z, van: r, leven: 12, geraakt: new Set() });
    if (plassen.filter((p) => p.van === r).length > 3) { const oud = plassen.find((p) => p.van === r); scene.remove(oud.mesh); plassen.splice(plassen.indexOf(oud), 1); }
    melding(r, '🩷 Slijm!', '#b03a80');
  } else if (soort === 'verf') {
    r.spuitVerf = 1; r.geraaktDoor.clear();
    melding(r, '🎨 Graffiti!', '#6a3aa0');
  }
  tril(r, 120, .3, .5);
}
const statistiek = { gebruikt: 0, raak: {}, hindernis: 0 };
const GERAAKT_TEKST = {
  tak: ['Au! Een tak op je kop!', 'Raak met een tak!'],
  water: ['Weggespoeld!', 'Weggespoeld!'],
  klok: ['De tijd staat stil…', null],
  bliksem: ['Zap! Bliksem!', 'Raak met bliksem!'],
  slijm: ['Uitgegleden in spookslijm!', 'Iemand gleed uit in je slijm!'],
  verf: ['Verf in je ogen!', 'Graffiti in zijn gezicht!'],
};
function geraakt(r, door, soort) {
  if (r.gefinisht) return;
  statistiek.raak[soort] = (statistiek.raak[soort] || 0) + 1;
  if (soort === 'tak') { r.stun = 1.4; r.v *= .35; }
  else if (soort === 'water') {
    const n = NRM[r.i];
    let kant = Math.sign(r.lat - door.lat); if (!kant) kant = rnd() < .5 ? -1 : 1;
    r.duwX = n.x * kant * 9; r.duwZ = n.z * kant * 9; r.stun = Math.max(r.stun, .6); r.v *= .7;
  } else if (soort === 'bliksem') { r.stun = 1.3; r.v *= .3; }
  else if (soort === 'slijm') { r.stun = Math.max(r.stun, .9); r.v *= .5; r.draaiV += (rnd() - .5) * 4; }
  else if (soort === 'verf') { r.verf = 2.6; }
  const [slachtoffer, dader] = GERAAKT_TEKST[soort];
  melding(r, slachtoffer, '#a0362a'); tril(r, 350, .9, .9);
  if (dader && door !== r) melding(door, dader, '#3e6b26');
  if (r.mens && soort === 'verf') spatVerf(r.mens);
}
function stapKrachten(dt) {
  // takken vliegen, raken of blijven liggen
  for (let k = takken.length - 1; k >= 0; k--) {
    const tk = takken[k], m = tk.mesh;
    if (!tk.ligt) {
      tk.vy -= ZWAARTE * dt;
      m.position.x += tk.vx * dt; m.position.y += tk.vy * dt; m.position.z += tk.vz * dt;
      m.rotation.y += tk.draai * dt; m.rotation.x += tk.draai * .4 * dt;
      let raak = false;
      for (const r of racers) {
        if (r === tk.van || r.gefinisht) continue;
        if (Math.hypot(r.x - m.position.x, r.z - m.position.z) < 1.1 && m.position.y < r.def.hoogte + .6) { geraakt(r, tk.van, 'tak'); raak = true; break; }
      }
      if (raak) { scene.remove(m); takken.splice(k, 1); continue; }
      if (m.position.y <= .08) { m.position.y = .08; m.rotation.set(0, m.rotation.y, 0); tk.ligt = 6; }
    } else {
      tk.ligt -= dt;
      for (const r of racers) if (r.lucht <= 0 && Math.hypot(r.x - m.position.x, r.z - m.position.z) < .9) { r.v *= .55; tk.ligt = 0; melding(r, 'Over een tak gestruikeld!', '#7a5a36'); }
      if (tk.ligt <= 0) { scene.remove(m); takken.splice(k, 1); }
    }
  }
  // slijmplassen
  for (let k = plassen.length - 1; k >= 0; k--) {
    const p = plassen[k];
    p.leven -= dt; p.mesh.scale.setScalar(Math.min(1, p.mesh.scale.x + dt * 4) * Math.min(1, p.leven));
    for (const r of racers) {
      if (r === p.van || p.geraakt.has(r) || r.lucht > 0) continue;
      if (Math.hypot(r.x - p.x, r.z - p.z) < 1.5) { p.geraakt.add(r); geraakt(r, p.van, 'slijm'); }
    }
    if (p.leven <= 0) { scene.remove(p.mesh); plassen.splice(k, 1); }
  }
  // bliksemflitsen en tijdringen vervagen
  for (let k = flitsen.length - 1; k >= 0; k--) { const f = flitsen[k]; f.t -= dt; f.mesh.visible = Math.sin(f.t * 60) > -.3; if (f.t <= 0) { scene.remove(f.mesh); flitsen.splice(k, 1); } }
  flitsLicht.intensity = Math.max(0, flitsLicht.intensity - dt * 300);
  for (let k = ringen.length - 1; k >= 0; k--) { const g = ringen[k]; g.t += dt; g.mesh.scale.setScalar(1 + g.t * 22); g.mesh.material.opacity = Math.max(0, .8 - g.t * 1.4); if (g.t > .6) { scene.remove(g.mesh); ringen.splice(k, 1); } }
  // water en verf spuiten
  for (const r of racers) {
    if (r.spuit > 0) {
      r.spuit -= dt;
      const rich = r.hoek + (r.spuitAchter ? Math.PI : 0), sx = Math.sin(rich), sz = Math.cos(rich);
      for (let n = 0; n < 14; n++) {
        const spreid = (rnd() - .5) * .35, kr = 12 + rnd() * 5;
        stootDeeltje(r.x + sx * .9, .7 + bodemHoogte(r.i), r.z + sz * .9,
          Math.sin(rich + spreid) * kr + Math.sin(r.hoek) * r.v, 2.5 + rnd() * 2, Math.cos(rich + spreid) * kr + Math.cos(r.hoek) * r.v, rnd() < .5 ? '#9fe4ff' : '#dff6ff');
      }
      for (const a of tegenstanders(r)) {
        const d = richting(r, a), hoekDoel = r.spuitAchter ? -d.voor : d.voor;
        if (d.afst < 10 && hoekDoel > .85 && !r.geraaktDoor.has(a)) { r.geraaktDoor.add(a); geraakt(a, r, 'water'); }
      }
    }
    if (r.spuitVerf > 0) {
      r.spuitVerf -= dt;
      const sx = Math.sin(r.hoek), sz = Math.cos(r.hoek);
      for (let n = 0; n < 12; n++) {
        const spreid = (rnd() - .5) * .7, kr = 8 + rnd() * 4;
        stootDeeltje(r.x + sx * .6, 1.3 + bodemHoogte(r.i), r.z + sz * .6,
          Math.sin(r.hoek + spreid) * kr + sx * r.v, 1 + rnd() * 2, Math.cos(r.hoek + spreid) * kr + sz * r.v, VERFKLEUREN[(rnd() * 6) | 0], .6);
      }
      for (const a of tegenstanders(r)) {
        const d = richting(r, a);
        if (d.afst < 8 && d.voor > .55 && !r.geraaktDoor.has(a)) { r.geraaktDoor.add(a); geraakt(a, r, 'verf'); }
      }
    }
  }
  for (let k = 0; k < DRUP; k++) {
    if (drupLeven[k] <= 0) continue;
    drupLeven[k] -= dt;
    drupV[k * 3 + 1] -= 14 * dt;
    drupPos[k * 3] += drupV[k * 3] * dt; drupPos[k * 3 + 1] += drupV[k * 3 + 1] * dt; drupPos[k * 3 + 2] += drupV[k * 3 + 2] * dt;
    if (drupLeven[k] <= 0 || drupPos[k * 3 + 1] < 0) { drupLeven[k] = 0; drupPos[k * 3 + 1] = -10; }
  }
  drupGeo.attributes.position.needsUpdate = true; drupGeo.attributes.color.needsUpdate = true;
}
function ruimKrachtenOp() {
  for (const lijst of [takken, plassen, flitsen, ringen]) { lijst.forEach((x) => scene.remove(x.mesh)); lijst.length = 0; }
  drupLeven.fill(0); for (let k = 0; k < DRUP; k++) drupPos[k * 3 + 1] = -10;
}

// ---------- camera's: één per menselijke speler ----------
function schermVakken(n) { // [x, y, b, h] als fractie van het scherm, y van boven
  if (n === 1) return [[0, 0, 1, 1]];
  if (n === 2) return [[0, 0, 1, .5], [0, .5, 1, .5]];
  if (n === 3) return [[0, 0, 1, .5], [0, .5, .5, .5], [.5, .5, .5, .5]];
  return [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]];
}
function volgCamera(m, dt, direct = false) {
  const r = m.racer, cam = m.camera, sn = Math.sin(r.hoek), cs = Math.cos(r.hoek);
  const afst = 7 + clamp(r.v, 0, 20) * .12, hoog = r.lucht > 0 ? r.wortel.position.y * .6 : 0;
  const doel = new THREE.Vector3(r.x - sn * afst, 3.4 + bodemHoogte(r.i) + hoog, r.z - cs * afst);
  const kijk = new THREE.Vector3(r.x + sn * 5, 1.2 + bodemHoogte(r.i) + hoog, r.z + cs * 5);
  m.camPos.lerp(doel, direct ? 1 : 1 - Math.exp(-4.5 * dt)); m.camKijk.lerp(kijk, direct ? 1 : 1 - Math.exp(-8 * dt));
  cam.position.copy(m.camPos); cam.lookAt(m.camKijk);
  cam.fov = lerp(cam.fov, 62 + (r.boost > 0 ? 10 : 0) + clamp(r.v, 0, 20) * .3, direct ? 1 : 1 - Math.exp(-3 * dt));
  cam.updateProjectionMatrix();
}
function zetCameraVerhoudingen() {
  for (const m of mensen) { const [, , b, h] = m.vak; m.camera.aspect = (innerWidth * b) / (innerHeight * h); m.camera.updateProjectionMatrix(); }
}
addEventListener('resize', zetCameraVerhoudingen);

// ---------- HUD en schermen ----------
const $ = (id) => document.getElementById(id);
const hud = $('hud'), stukEl = $('stuk'), aftelEl = $('aftellen'), spelersEl = $('spelers');
let fase = 'start', gepauzeerd = false, raceTijd = 0, aftel = 0, stukIdx = -1, stukTimer = 0;
function toonStuk(naam) { stukEl.textContent = naam; stukEl.classList.add('zicht'); stukTimer = 2.6; }
function melding(r, tekst, kleur) {
  if (!r || !r.mens) return;
  const b = r.mens.hud.melding; b.textContent = tekst; b.style.background = kleur; b.hidden = false; r.mens.meldingT = 1.8;
}
function spatVerf(m) {
  const el = m.hud.verf; el.innerHTML = '';
  for (let k = 0; k < 9; k++) {
    const s = document.createElement('i');
    const g = 18 + rnd() * 30;
    Object.assign(s.style, { left: `${rnd() * 90}%`, top: `${rnd() * 80}%`, width: `${g}%`, height: `${g * 1.4}%`, background: `radial-gradient(circle, ${VERFKLEUREN[(rnd() * 6) | 0]} 55%, transparent 70%)` });
    el.appendChild(s);
  }
}
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function pauzeer(aan) { gepauzeerd = aan; $('pauze').hidden = !aan; }
$('verder').onclick = () => pauzeer(false);
function stand() { // volgorde: eerst wie gefinisht is (op tijd), dan op afgelegde afstand
  return [...racers].sort((a, b) => (a.gefinisht && b.gefinisht) ? a.eindtijd - b.eindtijd : a.gefinisht ? -1 : b.gefinisht ? 1 : b.s - a.s);
}

// startscherm: aantal spelers en per speler een personage
const menu = { aantal: 1, keuzes: [], cursor: 0 };
let geladen = false;
const keuzeEl = $('keuze');
for (const k of SOORTEN) {
  const d = RACERS[k];
  const b = document.createElement('button');
  b.className = 'racer'; b.dataset.racer = k; b.disabled = true;
  b.innerHTML = `<span class="beeld" style="background-image:url(referentie/racer-${k}.png)"></span><b>${d.naam}</b><small>${d.uitleg}</small><span class="badge"></span>`;
  b.onclick = () => { menu.cursor = SOORTEN.indexOf(k); kiesPersonage(); };
  keuzeEl.appendChild(b);
}
const kaarten = [...keuzeEl.querySelectorAll('.racer')];
document.querySelectorAll('#aantal button').forEach((b) => { b.onclick = () => zetAantal(+b.dataset.n); });
function zetAantal(n) {
  if (n > maxSpelers()) { $('menuTip').textContent = `Voor ${n} spelers heb je ${n - 2} controller${n - 2 > 1 ? 's' : ''} nodig (twee spelers kunnen het toetsenbord delen).`; return; }
  menu.aantal = n; menu.keuzes = []; toonMenu();
}
function toonMenu() {
  const n = menu.aantal, apparaten = apparatenVoor(n), wie = menu.keuzes.length;
  document.querySelectorAll('#aantal button').forEach((b) => { b.classList.toggle('aan', +b.dataset.n === n); b.classList.toggle('kan-niet', +b.dataset.n > maxSpelers()); });
  kaarten.forEach((b, j) => {
    const k = SOORTEN[j], spelerIdx = menu.keuzes.indexOf(k);
    b.classList.toggle('genomen', spelerIdx >= 0);
    b.querySelector('.badge').textContent = spelerIdx >= 0 ? `S${spelerIdx + 1}` : '';
    b.classList.toggle('gekozen', j === menu.cursor && wie < n);
    b.disabled = !geladen;
  });
  $('wieKiest').innerHTML = !geladen ? 'Racers laden…' : wie < n
    ? `<b>Speler ${wie + 1}</b> kiest een racer <small>(${apparaten[wie]?.label || ''})</small>`
    : 'Klaar!';
  $('menuTip').textContent = n > 1 ? `De andere ${6 - n} racers rijdt de computer. Toetsen 1–4 of LB/RB: aantal spelers. Backspace of B: keuze terug.`
    : 'De andere 5 racers rijdt de computer. Toetsen 1–4 of LB/RB: aantal spelers.';
}
function beweegCursor(stap) {
  for (let k = 0; k < 6; k++) { menu.cursor = (menu.cursor + stap + 6) % 6; if (!menu.keuzes.includes(SOORTEN[menu.cursor])) break; }
  toonMenu();
}
function kiesPersonage() {
  if (!geladen) return;
  const k = SOORTEN[menu.cursor];
  if (menu.keuzes.includes(k) || menu.keuzes.length >= menu.aantal) return;
  menu.keuzes.push(k);
  if (menu.keuzes.length === menu.aantal) { toonMenu(); setTimeout(() => begin(true), 250); }
  else { beweegCursor(1); }
}
function menuToets(e) {
  if (/^Digit[1-4]$/.test(e.code)) zetAantal(+e.code.slice(5));
  else if (e.code === 'ArrowLeft' || e.code === 'KeyA') beweegCursor(-1);
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') beweegCursor(1);
  else if (e.code === 'ArrowUp' || e.code === 'KeyW') beweegCursor(-3);
  else if (e.code === 'ArrowDown' || e.code === 'KeyS') beweegCursor(3);
  else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); kiesPersonage(); }
  else if (e.code === 'Backspace') { menu.keuzes.pop(); toonMenu(); }
}
pads.onWijziging = () => {
  const n = pads.alle.length;
  $('padHint').textContent = n ? `🎮 ${n} controller${n > 1 ? 's' : ''} verbonden.` : '🎮 Sluit een controller aan (Nacon of Xbox-achtig) en druk op een knop.';
  $('padHint').classList.toggle('aan', n > 0);
  if (menu.aantal > maxSpelers()) menu.aantal = maxSpelers();
  if (fase === 'start') toonMenu();
};
laden.then(() => { geladen = true; toonMenu(); })
  .catch((e) => { $('wieKiest').textContent = 'De racers konden niet geladen worden.'; console.error(e); });
toonMenu();

const stickVorig = new Map();
function padMenu() {
  for (const p of pads.alle) {
    const sx = p.links.x > .5 ? 1 : p.links.x < -.5 ? -1 : 0, sy = p.links.y > .5 ? 1 : p.links.y < -.5 ? -1 : 0;
    const vorig = stickVorig.get(p.index) || [0, 0]; stickVorig.set(p.index, [sx, sy]);
    if (p.druk(KNOP.SELECT) || p.druk(KNOP.Y)) zetRadio(radio.classList.contains('dicht'));
    if (fase === 'start') {
      if (p.druk(KNOP.LINKS) || (sx < 0 && vorig[0] >= 0)) beweegCursor(-1);
      if (p.druk(KNOP.RECHTS) || (sx > 0 && vorig[0] <= 0)) beweegCursor(1);
      if (p.druk(KNOP.OP) || (sy < 0 && vorig[1] >= 0)) beweegCursor(-3);
      if (p.druk(KNOP.NEER) || (sy > 0 && vorig[1] <= 0)) beweegCursor(3);
      if (p.druk(KNOP.LB)) zetAantal(Math.max(1, menu.aantal - 1));
      if (p.druk(KNOP.RB)) zetAantal(Math.min(maxSpelers(), menu.aantal + 1));
      if (p.druk(KNOP.A) || p.druk(KNOP.START)) kiesPersonage();
      if (p.druk(KNOP.B)) { menu.keuzes.pop(); toonMenu(); }
    } else if (fase === 'einde') {
      if ($('einde').hidden) continue;
      if (p.druk(KNOP.A) || p.druk(KNOP.START)) begin();
      else if (p.druk(KNOP.B) || p.druk(KNOP.X)) naarStart();
    } else if (gepauzeerd) {
      if (p.druk(KNOP.START) || p.druk(KNOP.A)) pauzeer(false);
      else if (p.druk(KNOP.X)) begin();
      else if (p.druk(KNOP.B)) naarStart();
    } else if (p.druk(KNOP.START) && fase === 'race') pauzeer(true);
  }
}

$('opnieuw').onclick = () => begin();
function naarStart() {
  $('einde').hidden = true; pauzeer(false); $('start').hidden = false; hud.hidden = true; touch.hidden = true;
  fase = 'start'; menu.keuzes = []; renderer.setScissorTest(false); toonMenu();
}
$('ander').onclick = naarStart;
$('pauzeKiezen').onclick = naarStart;

function maakSpelerHud(m) {
  const el = document.createElement('div'); el.className = 'spelerhud';
  const [x, y, b, h] = m.vak;
  Object.assign(el.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${b * 100}%`, height: `${h * 100}%` });
  el.innerHTML = `<div class="stand"><b>1e</b><span>/ ${racers.length}</span>${mensen.length > 1 ? `<em style="background:${m.racer.def.kleur}">S${m.nr}</em>` : ''}</div>
    <div class="kracht"><span>${m.racer.def.krachtNaam}</span><div class="balk"><i></i></div></div>
    <div class="melding" hidden></div><div class="naastweg" hidden>Naast de weg! Terug op de kasseien.</div><div class="verf"></div>`;
  spelersEl.appendChild(el);
  return { el, plaats: el.querySelector('.stand b'), kracht: el.querySelector('.kracht'), balk: el.querySelector('.balk i'),
    melding: el.querySelector('.melding'), naastweg: el.querySelector('.naastweg'), verf: el.querySelector('.verf') };
}

/** Een race starten. nieuw = met de keuzes uit het startscherm; anders dezelfde opstelling nog eens. */
function begin(nieuw = false) {
  if (nieuw || !racers.length) {
    racers.forEach((r) => scene.remove(r.wortel));
    const apparaten = apparatenVoor(menu.aantal);
    mensen = menu.keuzes.map((soort, k) => ({ nr: k + 1, soort, apparaat: apparaten[k], camera: new THREE.PerspectiveCamera(62, 1, .1, 400),
      camPos: new THREE.Vector3(), camKijk: new THREE.Vector3(), vak: schermVakken(menu.keuzes.length)[k], meldingT: 0 }));
    racers = [];
    for (const m of mensen) { m.racer = maakRacer(m.soort, m); racers.push(m.racer); }
    for (const k of SOORTEN) if (!menu.keuzes.includes(k)) racers.push(maakRacer(k, null));
    // stippen op de voortgangsbalk
    const vg = $('stippen'); vg.innerHTML = '';
    for (const r of racers) { const s = document.createElement('span'); s.className = 'stip' + (r.mens ? ' mens' : ''); s.style.background = r.def.kleur; s.title = r.def.naam; if (r.mens && mensen.length > 1) s.textContent = r.mens.nr; vg.appendChild(s); r.stip = s; }
  }
  spelersEl.innerHTML = '';
  for (const m of mensen) m.hud = maakSpelerHud(m);
  zetCameraVerhoudingen();
  plaatsOpStart(); ruimKrachtenOp(); ruimHindernissenOp();
  racers.forEach((r) => { zoekIndex(r); animeer(r, 0); });
  mensen.forEach((m) => volgCamera(m, 0, true));
  touch.hidden = !(isTouch && mensen.length === 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, mensen.length > 2 ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
  $('start').hidden = true; $('einde').hidden = true; pauzeer(false); hud.hidden = false; terugNaarSpel();
  fase = 'aftellen'; aftel = 3.999; raceTijd = 0; stukIdx = -1; eindeGetoond = false;
}

let eindeGetoond = false;
function eindeRace() {
  fase = 'einde';
  const lijst = stand();
  const eerste = lijst[0];
  const ik = mensen.length === 1 ? mensen[0].racer : null;
  $('einde-titel').textContent = ik ? (eerste === ik ? 'Gewonnen!' : `${lijst.indexOf(ik) + 1}e plaats`)
    : eerste.mens ? `Speler ${eerste.mens.nr} wint!` : `${eerste.def.naam} wint!`;
  $('einde-tekst').innerHTML = '<ol class="uitslag">' + lijst.map((r, k) =>
    `<li class="${r.mens ? 'mens' : ''}"><span class="pos">${k === 0 ? '🏆' : k + 1}</span><span class="kleur" style="background:${r.def.kleur}"></span>${r.def.naam}${r.mens ? ` <em>speler ${r.mens.nr}</em>` : ''}<span class="tijd">${r.gefinisht ? fmt(r.eindtijd) : '—'}</span></li>`).join('') + '</ol>';
  mensen.forEach((m) => tril(m.racer, eerste === m.racer ? 600 : 250, .6, eerste === m.racer ? 1 : .4));
  setTimeout(() => { if (fase === 'einde') { $('einde').hidden = false; eindeGetoond = true; } }, 1600);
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
  pads.lees();
  padMenu();
  if (!gepauzeerd) stap(dt);
  teken();
}
function teken() {
  if (fase === 'start' || !mensen.length) { renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.render(scene, camera); return; }
  renderer.setScissorTest(true);
  for (const m of mensen) {
    const [x, y, b, h] = m.vak;
    const px = x * innerWidth, py = (1 - y - h) * innerHeight, pw = b * innerWidth, ph = h * innerHeight;
    renderer.setViewport(px, py, pw, ph); renderer.setScissor(px, py, pw, ph);
    const r = m.racer;
    for (const n of mensen) n.racer.label.visible = n !== m; // je eigen label zie je niet
    zon.position.set(r.x + ZON_OFFSET.x, ZON_OFFSET.y, r.z + ZON_OFFSET.z); zon.target.position.set(r.x, 0, r.z); zon.target.updateMatrixWorld();
    renderer.render(scene, m.camera);
  }
}
function stap(dt) {
  tijd += dt;
  texWater.offset.y -= dt * .25;
  gloeiers.forEach((g) => { g.mat.emissiveIntensity = 1 + Math.sin(tijd * 1.5 + g.fase) * .5; });
  if (pit.strook) { pit.strook.material.opacity = .4 + Math.sin(tijd * 4) * .15; pit.licht.intensity = 26 + Math.sin(tijd * 5) * 6; pit.goblin.rotation.y = -.6 + Math.sin(tijd * 1.3) * .3; }
  stapHindernissen(dt);

  if (fase === 'start') {
    const i = Math.floor((tijd * 18) % (N - 40));
    camera.position.set(P[i].x + 6, 5, P[i].z + 6); camera.lookAt(P[i + 30].x, 1, P[i + 30].z);
    zon.position.set(P[i].x + ZON_OFFSET.x, ZON_OFFSET.y, P[i].z + ZON_OFFSET.z); zon.target.position.copy(P[i]);
  } else {
    if (fase === 'aftellen') {
      aftel -= dt;
      aftelEl.textContent = aftel > 1 ? Math.floor(aftel) : 'GO!';
      if (aftel <= 1) { fase = 'race'; mensen.forEach((m) => tril(m.racer, 200, .4, .6)); }
    }
    if (fase === 'race' || fase === 'einde') {
      if (fase === 'race') raceTijd += dt;
      if (aftel > 0) { aftel -= dt; if (aftel <= 0) aftelEl.textContent = ''; }
      for (const r of racers) {
        let inv;
        if (r.gefinisht) inv = r.s > I_FINISH * STAP + 15 ? { gas: 0, rem: .5, stuur: 0 } : stuurAI(r, dt);
        else if (r.mens && fase === 'race') inv = window.__race.autopiloot ? stuurAI(r, dt) : leesInvoer(r.mens);
        else if (r.mens) inv = { gas: 0, rem: .4, stuur: 0 };
        else inv = stuurAI(r, dt);
        beweeg(r, inv, dt);
      }
      botsingen();
      stapKrachten(dt);
      for (const r of racers) if (!r.gefinisht && r.s >= I_FINISH * STAP) { r.gefinisht = true; r.eindtijd = raceTijd; melding(r, 'Finish!', '#3e6b26'); }
      if (fase === 'race' && mensen.every((m) => m.racer.gefinisht)) eindeRace();
      // stukken van het parcours, volgens de voorste speler
      const voorste = Math.max(...mensen.map((m) => m.racer.i));
      const volgende = STUKKEN[stukIdx + 1];
      if (volgende && voorste >= volgende.van) { stukIdx++; toonStuk(volgende.naam); }
    }
    racers.forEach((r) => animeer(r, dt));
    mensen.forEach((m) => volgCamera(m, dt));
    // HUD
    $('tijd').textContent = fmt(raceTijd);
    const lijst = stand();
    const pct = (r) => clamp((r.s - I_START * STAP) / ((I_FINISH - I_START) * STAP), 0, 1) * 96;
    for (const r of racers) r.stip.style.left = `${pct(r)}%`;
    for (const m of mensen) {
      const r = m.racer, h = m.hud;
      h.plaats.textContent = `${lijst.indexOf(r) + 1}e`;
      h.kracht.classList.toggle('klaar', r.afkoel <= 0);
      h.balk.style.width = `${(1 - clamp(r.afkoel / r.def.laad, 0, 1)) * 100}%`;
      h.naastweg.hidden = !(r.naastWeg > .25 && fase === 'race');
      h.verf.style.opacity = r.verf > 0 ? Math.min(1, r.verf / 1.2) : 0;
      if (m.meldingT > 0) { m.meldingT -= dt; if (m.meldingT <= 0) h.melding.hidden = true; }
    }
  }
  if (stukTimer > 0) { stukTimer -= dt; if (stukTimer <= 0) stukEl.classList.remove('zicht'); }
  // publiek juicht als er een racer langskomt
  publiek.forEach((p) => {
    const dichtbij = racers.some((r) => Math.abs(r.i - p.i) < 90 || r.gefinisht);
    p.g.position.y = dichtbij ? Math.abs(Math.sin(tijd * 7 + p.fase)) * .35 : Math.abs(Math.sin(tijd * 1.5 + p.fase)) * .03;
    const arm = dichtbij ? 2.6 + Math.sin(tijd * 9 + p.fase) * .4 : .3;
    p.g.userData.l.rotation.z = -arm; p.g.userData.r.rotation.z = arm;
  });
}
lus();

// voor tests vanuit de console
window.__race = {
  get racers() { return racers; }, get mensen() { return mensen; }, get speler() { return mensen[0]?.racer; }, get fase() { return fase; },
  menu, zetAantal, kies(k) { menu.cursor = SOORTEN.indexOf(k); kiesPersonage(); }, begin, ingedrukt, autopiloot: false, statistiek, hindernissen,
  sim(sec) { for (let k = 0; k < sec * 60; k++) stap(1 / 60); },
};
