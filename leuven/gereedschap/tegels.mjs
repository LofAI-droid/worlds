// Gedeelde tegelindeling: vierkanten van TEGEL meter in Lambert 72, genummerd vanaf de
// oorsprong van EPSG:31370 (tegel i, j dekt oost [i·T, (i+1)·T), noord [j·T, (j+1)·T)).
// Zo blijven de namen vast, ook als het gebied later groeit.

export const TEGEL = 250;
export const RINGMARGE = 30; // m buiten het omhulsel van de ring dat nog meedoet

export const tegelNaam = t => `${t.i}_${t.j}`;

export function binnenVeelhoek([x, y], r) {
  let in_ = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_;
  }
  return in_;
}

function afstandTotRand([x, y], r) {
  let d = Infinity;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[j], [bx, by] = r[i];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return d;
}

/** Ligt dit punt binnen de ring (met marge)? */
export function binnenRing(p, omhulsel, marge = RINGMARGE) {
  return binnenVeelhoek(p, omhulsel) || afstandTotRand(p, omhulsel) <= marge;
}

/** Alle tegels waarvan een deel binnen de ring (met marge) ligt. */
export function tegelsBinnenRing(omhulsel) {
  const ex = omhulsel.map(p => p[0]), ny = omhulsel.map(p => p[1]);
  const i0 = Math.floor((Math.min(...ex) - RINGMARGE) / TEGEL), i1 = Math.floor((Math.max(...ex) + RINGMARGE) / TEGEL);
  const j0 = Math.floor((Math.min(...ny) - RINGMARGE) / TEGEL), j1 = Math.floor((Math.max(...ny) + RINGMARGE) / TEGEL);
  const uit = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    // raakt de tegel de ring? test een raster van punten in de tegel
    let raakt = false;
    for (let a = 0; a <= 10 && !raakt; a++) for (let b = 0; b <= 10 && !raakt; b++) {
      raakt = binnenRing([(i + a / 10) * TEGEL, (j + b / 10) * TEGEL], omhulsel);
    }
    if (raakt) uit.push({ i, j });
  }
  return uit;
}
