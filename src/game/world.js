// Génération procédurale seedée du parcours (logique pure, sans three.js).
// Axe de course : +Z. X latéral. Y haut ; la rue est à y = 0.
import { makeRng } from '../core/rng.js';

export const PHYS = {
  g: 30, run: 10, sprintMul: 1.38, jumpV: 11, doubleV: 9.5, bounceV: 16, zipSpeed: 12,
  coyote: 0.1, buffer: 0.12, radius: 0.35, laneMax: 9.5,
};

const DISTRICT_W = { port: [7, 12], old: [4.5, 8], lighthouse: [6, 10] };
const COLORS = 5;

// Paramètres → monde. p = {len, gap, drones, cables, awnings, bonus, wind, night, fog, stops, district, seed, boss, chimneys}
export function generateLevel(p) {
  const rng = makeRng(p.seed >>> 0);
  const w = createWorld(p);
  const [wMin, wMax] = DISTRICT_W[p.district] || DISTRICT_W.port;
  // Toit de départ
  addRoof(w, 0, -6, 30, 11, 12, rng.int(0, COLORS - 1));
  let z = 24, x = 0, h = 12, i = 0;
  const easy = p.gap <= 3;
  while (z < p.len) {
    i++;
    const wantCable = p.cables > 0 && rng() < Math.min(0.5, (p.cables * 26) / p.len) && i > 2;
    let gap = clamp(p.gap + rng.range(-1.3, 1.0), 1.6, easy ? 3.4 : 7);
    if (wantCable) gap = clamp(gap + rng.range(2, 4), 6, 11);
    let dh = rng.range(-2.4, 1.3);
    if (gap > 5.5) dh = Math.min(dh, 0.2); else if (gap > 4.5) dh = Math.min(dh, 0.8);
    if (easy) dh = clamp(dh, -1.5, 0.6);
    const nh = clamp(h + dh, 8, 22);
    const len = rng.range(easy ? 14 : 9, easy ? 28 : 24);
    const width = rng.range(wMin, wMax);
    let nx = clamp(x + rng.range(-3.2, 3.2), -5, 5);
    const z0 = z + gap;
    if (wantCable) { nx = clamp(nx, x - 2.5, x + 2.5); addCable(w, nx, z - 2, h + 3.0, z0 + 3, nh + 3.0); }
    const r = addRoof(w, nx, z0, len, width, nh, rng.int(0, COLORS - 1));
    decorateRoof(w, r, rng, p, i);
    // arc de pièces au-dessus de l'écart
    if (!wantCable && rng() < 0.6) {
      const n = Math.max(3, Math.round(gap));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        addCoin(w, x + (nx - x) * t, Math.max(h, nh) + 1.2 + Math.sin(t * Math.PI) * 1.8, z + gap * t);
      }
    } else if (wantCable) {
      for (let k = 0; k < 5; k++) { const t = (k + 0.5) / 5; addCoin(w, (x + nx) / 2, h + 1.6 + (nh - h) * t - Math.sin(t * Math.PI) * 0.6, z + gap * t); }
    }
    z = z0 + len; x = nx; h = nh;
  }
  // Toit d'arrivée (balcon du client)
  const last = w.roofs[w.roofs.length - 1];
  const stops = Math.max(1, p.stops | 0);
  for (let s = 1; s <= stops; s++) {
    const target = (p.len * s) / stops;
    let best = last;
    for (const r of w.roofs) if (r.z1 - 3 >= target) { best = r; break; }
    w.stops.push({ x: best.x, y: best.h, z: Math.max(best.z0 + 3, Math.min(best.z1 - 3, s === stops ? best.z1 - 4 : best.z0 + best.len * 0.6)), roof: best });
  }
  placeHazards(w, rng, p);
  addSideDecor(w, rng, 0, w.end + 60);
  return w;
}

// Monde « sans fin » : appeler extendEndless(w, z) quand le joueur avance.
export function createEndless(seed) {
  const p = { len: 1e9, gap: 3.2, drones: 0, cables: 2, awnings: 2, bonus: 2, wind: 0, night: false, fog: false, stops: 0, district: 'port', seed, endless: true, chimneys: 1 };
  const w = createWorld(p);
  w.rng = makeRng(seed >>> 0);
  w.gen = { z: 24, x: 0, h: 12, i: 0, nextStop: 200, decorZ: 0, level: 0 };
  addRoof(w, 0, -6, 30, 11, 12, 0);
  extendEndless(w, 0);
  return w;
}
export function extendEndless(w, playerZ) {
  const g = w.gen, rng = w.rng;
  let changed = false;
  while (g.z < playerZ + 180) {
    g.i++;
    const lvl = Math.min(1, g.i / 60);
    const gapBase = 2.8 + lvl * 3.2;
    const wantCable = rng() < 0.12 + lvl * 0.08 && g.i > 3;
    let gap = clamp(gapBase + rng.range(-1.2, 1.0), 1.6, 7);
    if (wantCable) gap = clamp(gap + rng.range(2, 4), 6, 11);
    let dh = rng.range(-2.4, 1.3);
    if (gap > 5.5) dh = Math.min(dh, 0.2); else if (gap > 4.5) dh = Math.min(dh, 0.8);
    const nh = clamp(g.h + dh, 8, 22);
    const len = rng.range(10, 24), width = rng.range(5 + (1 - lvl) * 3, 10 + (1 - lvl) * 2);
    let nx = clamp(g.x + rng.range(-3.2, 3.2), -5, 5);
    const z0 = g.z + gap;
    if (wantCable) { nx = clamp(nx, g.x - 2.5, g.x + 2.5); addCable(w, nx, g.z - 2, g.h + 3, z0 + 3, nh + 3); }
    const r = addRoof(w, nx, z0, len, width, nh, rng.int(0, COLORS - 1));
    const pp = { awnings: 2, bonus: 2 + lvl * 2, drones: 0, chimneys: 1, len: 400 };
    decorateRoof(w, r, rng, pp, g.i);
    if (!wantCable && rng() < 0.6) {
      const n = Math.max(3, Math.round(gap));
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; addCoin(w, g.x + (nx - g.x) * t, Math.max(g.h, nh) + 1.2 + Math.sin(t * Math.PI) * 1.8, g.z + gap * t); }
    }
    if (rng() < 0.1 + lvl * 0.35 && g.i > 4) addDrone(w, nx, nh + 3.2, z0 + len * 0.5, 1 + lvl * 0.8);
    if (z0 + len > g.nextStop && z0 + 4 < g.nextStop + 40) {
      w.stops.push({ x: nx, y: nh, z: clamp(g.nextStop, z0 + 3, z0 + len - 3), roof: r });
      g.nextStop += 220;
    } else if (z0 > g.nextStop) g.nextStop = z0 + len * 0.5 + 220;
    g.z = z0 + len; g.x = nx; g.h = nh;
    changed = true;
  }
  if (g.decorZ < playerZ + 200) { addSideDecor(w, rng, g.decorZ, playerZ + 260); g.decorZ = playerZ + 260; }
  // Recyclage : on garde 60 m derrière le joueur
  const cut = playerZ - 60;
  if (w.roofs.length > 6 && w.roofs[1].z1 < cut) {
    w.roofs = w.roofs.filter((r, k) => k === 0 ? false : r.z1 >= cut);
    w.coins = w.coins.filter((c) => c.z >= cut);
    w.bonuses = w.bonuses.filter((c) => c.z >= cut);
    w.cables = w.cables.filter((c) => c.z1 >= cut);
    w.awnings = w.awnings.filter((c) => c.z >= cut);
    w.chimneys = w.chimneys.filter((c) => c.z >= cut);
    w.drones = w.drones.filter((d) => d.homeZ >= cut - 20);
    w.decor = w.decor.filter((d) => d.z + d.d / 2 >= cut - 40);
    w.stops = w.stops.filter((s) => s.z >= cut || s.done === false);
    changed = true;
  }
  w.end = g.z;
  if (changed) w.version++;
  return changed;
}

function createWorld(p) {
  return { params: p, roofs: [], cables: [], awnings: [], chimneys: [], coins: [], bonuses: [], stamp: null, drones: [], stops: [], decor: [], end: 0, version: 1 };
}
function addRoof(w, x, z0, len, width, h, color) {
  const r = { x, z0, z1: z0 + len, len, w: width, h, color, kind: 0 };
  w.roofs.push(r);
  w.end = Math.max(w.end, r.z1);
  return r;
}
function addCable(w, x, z0, y0, z1, y1) {
  w.cables.push({ x, z0, y0, z1, y1, sag: 0.9 + (z1 - z0) * 0.04 });
}
function addCoin(w, x, y, z) { w.coins.push({ x, y, z, taken: false }); }
function addDrone(w, x, y, z, speed = 1) {
  w.drones.push({ homeX: x, homeY: y, homeZ: z, x, y, z, vx: 0, vy: 0, vz: 0, phase: (z * 0.37) % 6.28, state: 0, t: 0, speed, near: 0, hitCd: 0, boss: false, active: true });
}

function decorateRoof(w, r, rng, p, i) {
  // pièces en ligne sur le toit
  if (rng() < 0.75) {
    const n = rng.int(4, 8), off = rng.range(-r.w / 2 + 1.2, r.w / 2 - 1.2), zs = r.z0 + rng.range(1, Math.max(1.5, r.len - n * 1.6));
    for (let k = 0; k < n; k++) if (zs + k * 1.6 < r.z1 - 0.5) addCoin(w, r.x + off, r.h + 1, zs + k * 1.6);
  }
  // cheminées (obstacles)
  const nCh = (p.chimneys ?? 1) && i > 2 ? rng.int(0, r.len > 16 ? 2 : 1) : 0;
  for (let k = 0; k < nCh; k++) {
    w.chimneys.push({ x: r.x + rng.range(-r.w / 2 + 1, r.w / 2 - 1), z: rng.range(r.z0 + 4, r.z1 - 3), y: r.h, hit: 0 });
  }
  // store-trampoline en fin de toit
  if (p.awnings > 0 && rng() < Math.min(0.45, (p.awnings * 30) / p.len) && r.len > 10) {
    w.awnings.push({ x: r.x + rng.range(-r.w / 2 + 1.5, r.w / 2 - 1.5), z: r.z1 - 2.2, y: r.h, w: 2.4, d: 2 });
  }
  // colis bonus (placés sur des points risqués : bord ou en hauteur)
  if (p.bonus > 0 && rng() < Math.min(0.5, (p.bonus * 34) / p.len)) {
    const edge = rng() < 0.5;
    const bx = edge ? r.x + (rng() < 0.5 ? -1 : 1) * (r.w / 2 - 0.7) : r.x + rng.range(-1, 1);
    w.bonuses.push({ x: bx, y: r.h + (edge ? 0.9 : 3.2), z: rng.range(r.z0 + 2, r.z1 - 2), taken: false });
  }
}

function placeHazards(w, rng, p) {
  const roofs = w.roofs;
  // drones : répartis sur la 2e moitié des toits utiles
  for (let k = 0; k < (p.drones | 0); k++) {
    const r = roofs[Math.min(roofs.length - 2, 3 + Math.floor(((k + 0.5) / p.drones) * (roofs.length - 4)))];
    if (!r) break;
    addDrone(w, r.x + rng.range(-2, 2), r.h + 3.2, r.z0 + r.len * rng.range(0.3, 0.8), p.fastdrones ? 1.6 : 1 + (p.drones > 6 ? 0.3 : 0));
  }
  if (p.boss) {
    w.drones.push({ homeX: 0, homeY: 20, homeZ: -10, x: 0, y: 22, z: -12, vx: 0, vy: 0, vz: 0, phase: 0, state: 0, t: 3, speed: 1, near: 0, hitCd: 0, boss: true, active: true });
  }
  // timbre : en hauteur au-dessus d'un toit du milieu, décalé sur le côté
  const r = roofs[Math.floor(roofs.length * 0.55)] || roofs[1];
  if (r) w.stamp = { x: r.x + (r.w / 2 - 0.8) * (rng() < 0.5 ? -1 : 1), y: r.h + 3.6, z: r.z0 + r.len * 0.5, taken: false };
}

function addSideDecor(w, rng, zFrom, zTo) {
  for (const side of [-1, 1]) {
    let z = zFrom - 10;
    while (z < zTo) {
      const d = rng.range(8, 18), wd = rng.range(8, 16);
      w.decor.push({ x: side * rng.range(17, 26), z: z + d / 2, w: wd, d, h: rng.range(6, 26), color: rng.int(0, COLORS - 1) });
      z += d + rng.range(1, 4);
    }
  }
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
