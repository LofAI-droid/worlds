// Forest Village Open — besturing met één of meer controllers (Gamepad API).
// Nacon PC-controllers gedragen zich als een Xbox-controller (XInput); browsers geven ze de
// "standard"-indeling. Knopnummers hieronder volgen die indeling. Gebaseerd op rave/pad.js,
// maar leest alle aangesloten controllers tegelijk (één per speler).

export const KNOP = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
  SELECT: 8, START: 9, L3: 10, R3: 11, OP: 12, NEER: 13, LINKS: 14, RECHTS: 15
};
const DODE_ZONE = 0.15;

function stick(x, y) {
  const d = Math.hypot(x, y);
  if (d < DODE_ZONE) return { x: 0, y: 0, d: 0 };
  const n = Math.min(1, (d - DODE_ZONE) / (1 - DODE_ZONE));
  const f = (n * n) / d;
  return { x: x * f, y: y * f, d: n * n };
}

class EenPad {
  constructor(gp) {
    this.index = gp.index;
    this.naam = gp.id || 'controller';
    this.vorig = gp.buttons.map((b) => b.pressed); // knoppen die al vastzitten tellen niet als druk
    this.links = { x: 0, y: 0, d: 0 };
    this.rt = 0; this.lt = 0;
    this.gedrukt = new Set(); this.vast = new Set();
  }
  lees(gp) {
    this.gedrukt.clear(); this.vast.clear();
    this.links = stick(gp.axes[0] || 0, gp.axes[1] || 0);
    const knop = (i) => gp.buttons[i] || { pressed: false, value: 0 };
    this.lt = knop(KNOP.LT).value || (knop(KNOP.LT).pressed ? 1 : 0);
    this.rt = knop(KNOP.RT).value || (knop(KNOP.RT).pressed ? 1 : 0);
    gp.buttons.forEach((b, i) => {
      if (b.pressed) this.vast.add(i);
      if (b.pressed && !this.vorig[i]) this.gedrukt.add(i);
      this.vorig[i] = b.pressed;
    });
  }
  druk(k) { return this.gedrukt.has(k); }
  houd(k) { return this.vast.has(k); }
}

export class Pads {
  constructor() {
    this.lijst = new Map(); // gamepad-index -> EenPad
    this.onWijziging = null;
  }
  /** Eén keer per frame aanroepen. */
  lees() {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const gezien = new Set();
    let gewijzigd = false;
    for (const gp of gps) {
      if (!gp || !gp.connected) continue;
      gezien.add(gp.index);
      let p = this.lijst.get(gp.index);
      if (!p) { p = new EenPad(gp); this.lijst.set(gp.index, p); gewijzigd = true; }
      p.lees(gp);
    }
    for (const i of [...this.lijst.keys()]) if (!gezien.has(i)) { this.lijst.delete(i); gewijzigd = true; }
    if (gewijzigd && this.onWijziging) this.onWijziging();
  }
  /** De aangesloten controllers, op volgorde van index. */
  get alle() { return [...this.lijst.values()].sort((a, b) => a.index - b.index); }
  get(index) { return this.lijst.get(index) || null; }
  /** Werd deze knop op eender welke controller net ingedrukt? */
  druk(k) { return this.alle.some((p) => p.druk(k)); }
  /** Korte trilling op één controller, waar de browser en de controller dat kunnen. */
  tril(index, duur = 180, zwak = 0.5, sterk = 0.8) {
    if (index == null || !navigator.getGamepads) return;
    const gp = navigator.getGamepads()[index];
    const v = gp && gp.vibrationActuator;
    if (!v || !v.playEffect) return;
    v.playEffect('dual-rumble', { duration: duur, weakMagnitude: zwak, strongMagnitude: sterk }).catch(() => {});
  }
}
