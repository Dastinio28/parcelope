import {
  CylinderGeometry, BoxGeometry, SphereGeometry, ShapeGeometry, Shape, InstancedMesh, MeshLambertMaterial, MeshBasicMaterial,
  DynamicDrawUsage, Object3D, Group, CanvasTexture, SRGBColorSpace, DoubleSide, Color,
} from 'three';
import { PALETTE } from './palette.js';
import { track, bake, P, ZERO_MATRIX } from './util.js';

const HALF = Math.PI / 2;

function coinGeo() {
  return bake([
    P(new CylinderGeometry(0.32, 0.32, 0.07, 18), 0xffc93c, 0, 0, 0, HALF, 0, 0),
    P(new CylinderGeometry(0.22, 0.22, 0.095, 18), 0xffe28a, 0, 0, 0, HALF, 0, 0),
  ]);
}

function bonusGeo() {
  return bake([
    P(new BoxGeometry(0.55, 0.45, 0.55), PALETTE.kraft, 0, 0, 0),
    P(new BoxGeometry(0.13, 0.47, 0.57), PALETTE.coral, 0, 0, 0),
    P(new BoxGeometry(0.57, 0.47, 0.13), PALETTE.coral, 0, 0, 0),
    P(new SphereGeometry(0.09, 8, 6), PALETTE.coral, -0.07, 0.27, 0, 0, 0, 0, 1.3, 0.8, 0.8),
    P(new SphereGeometry(0.09, 8, 6), PALETTE.coral, 0.07, 0.27, 0, 0, 0, 0, 1.3, 0.8, 0.8),
  ]);
}

function stampShape(w, h) {
  const pts = [];
  const r = 0.035;
  const teeth = [Math.round(w / 0.1), Math.round(h / 0.1), Math.round(w / 0.1), Math.round(h / 0.1)];
  const x0 = -w / 2, y0 = -h / 2;
  const edges = [
    { ax: x0, ay: y0, dx: 1, dy: 0, nx: 0, ny: 1, len: w },
    { ax: x0 + w, ay: y0, dx: 0, dy: 1, nx: -1, ny: 0, len: h },
    { ax: x0 + w, ay: y0 + h, dx: -1, dy: 0, nx: 0, ny: -1, len: w },
    { ax: x0, ay: y0 + h, dx: 0, dy: -1, nx: 1, ny: 0, len: h },
  ];
  edges.forEach((e, k) => {
    const n = teeth[k];
    const step = e.len / n;
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * step;
      for (let a = 0; a <= 6; a++) {
        const ang = (a / 6) * Math.PI;
        const along = c - Math.cos(ang) * r;
        const inward = Math.sin(ang) * r;
        pts.push([e.ax + e.dx * along + e.nx * inward, e.ay + e.dy * along + e.ny * inward]);
      }
    }
  });
  const s = new Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function stampTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#fff6e2';
  g.fillRect(0, 0, 128, 160);
  const sky = g.createLinearGradient(0, 14, 0, 100);
  sky.addColorStop(0, '#7fd6dd');
  sky.addColorStop(1, '#ffd9b8');
  g.fillStyle = sky;
  g.fillRect(14, 14, 100, 100);
  g.fillStyle = '#ffe66d';
  g.beginPath(); g.arc(80, 54, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3fc1c9';
  g.fillRect(14, 76, 100, 38);
  g.fillStyle = '#9fe0c4';
  for (let i = 0; i < 4; i++) g.fillRect(20 + i * 22, 84 + (i % 2) * 10, 14, 3);
  g.fillStyle = '#f4a58a';
  g.fillRect(24, 62, 22, 18);
  g.fillStyle = '#c6b5ef';
  g.fillRect(48, 56, 18, 24);
  g.fillStyle = '#ff8fab';
  g.fillRect(14, 124, 100, 22);
  g.fillStyle = '#fff6e2';
  g.fillRect(24, 132, 40, 6);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return track(tex);
}

function stampGeo() {
  const w = 0.62, h = 0.78;
  const g = new ShapeGeometry(stampShape(w, h));
  const uv = g.attributes.uv, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return track(g);
}

export function createPickups(capacity = 300, opts = {}) {
  const nBonus = opts.bonus || Math.max(8, Math.ceil(capacity / 6));
  const nStamp = opts.stamps || Math.max(4, Math.ceil(capacity / 20));
  const group = new Group();

  const coinMat = track(new MeshLambertMaterial({ vertexColors: true, emissive: 0x7a4f00 }));
  const bonusMat = track(new MeshLambertMaterial({ vertexColors: true }));
  const stampMat = track(new MeshBasicMaterial({ map: stampTexture(), side: DoubleSide }));

  const mk = (geo, mat, n) => {
    const m = new InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO_MATRIX);
    m.instanceMatrix.needsUpdate = true;
    group.add(m);
    return m;
  };
  const coins = mk(coinGeo(), coinMat, capacity);
  const bonus = mk(bonusGeo(), bonusMat, nBonus);
  const stamps = mk(stampGeo(), stampMat, nStamp);

  const dummy = new Object3D();
  const tint = new Color();

  function bank(mesh, n, kind) {
    const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), ph = new Float32Array(n);
    const on = new Uint8Array(n);
    let active = 0;
    function write(i, t) {
      let ry, by, s = 1, rx = 0;
      const p = ph[i];
      if (kind === 0) { ry = t * 3.2 + p; by = Math.sin(t * 2 + p) * 0.06; }
      else if (kind === 1) { ry = t * 1.1 + p; by = Math.sin(t * 2.2 + p) * 0.1; rx = Math.sin(t * 1.7 + p) * 0.12; }
      else { ry = t * 1.6 + p; by = Math.sin(t * 2.4 + p) * 0.1; s = 1.15 + Math.sin(t * 5 + p) * 0.06; }
      dummy.position.set(x[i], y[i] + by, z[i]);
      dummy.rotation.set(rx, ry, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    return {
      set(i, px, py, pz) {
        if (i < 0 || i >= n) return;
        x[i] = px; y[i] = py; z[i] = pz; ph[i] = (i * 2.399963) % 6.2832;
        if (!on[i]) { on[i] = 1; active++; }
        write(i, 0);
        mesh.instanceMatrix.needsUpdate = true;
      },
      hide(i) {
        if (i < 0 || i >= n || !on[i]) return;
        on[i] = 0; active--;
        mesh.setMatrixAt(i, ZERO_MATRIX);
        mesh.instanceMatrix.needsUpdate = true;
      },
      update(t) {
        if (active === 0) return;
        for (let i = 0; i < n; i++) if (on[i]) write(i, t);
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }

  const bc = bank(coins, capacity, 0);
  const bb = bank(bonus, nBonus, 1);
  const bs = bank(stamps, nStamp, 2);

  return {
    group,
    meshes: [coins, bonus, stamps],
    coins, bonus, stamps,
    capacity, bonusCapacity: nBonus, stampCapacity: nStamp,
    setCoin: bc.set, hideCoin: bc.hide,
    setBonus: bb.set, hideBonus: bb.hide,
    setStamp: bs.set, hideStamp: bs.hide,
    update(t) {
      coinMat.emissiveIntensity = 0.55 + 0.25 * Math.sin(t * 6);
      tint.setRGB(1, 0.94 + 0.06 * Math.sin(t * 5), 0.82 + 0.18 * Math.sin(t * 5 + 1));
      stampMat.color.copy(tint);
      bc.update(t);
      bb.update(t);
      bs.update(t);
    },
  };
}
