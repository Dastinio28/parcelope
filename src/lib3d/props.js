import {
  CylinderGeometry, BoxGeometry, SphereGeometry, InstancedMesh, MeshLambertMaterial, DynamicDrawUsage, Object3D, Matrix4,
  Vector3, Color, Group, CanvasTexture, SRGBColorSpace, NearestFilter, LinearMipmapLinearFilter,
} from 'three';
import { PALETTE } from './palette.js';
import { track, bake, P, ZERO_MATRIX } from './util.js';

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);

function tankGeo() {
  const parts = [
    P(new CylinderGeometry(0.7, 0.7, 1.3, 12), 0x8fb8c9, 0, 0.95, 0),
    P(new CylinderGeometry(0.73, 0.73, 0.09, 12), 0x6a97ab, 0, 0.55, 0),
    P(new CylinderGeometry(0.73, 0.73, 0.09, 12), 0x6a97ab, 0, 1.3, 0),
    P(new SphereGeometry(0.7, 12, 6, 0, TAU, 0, Math.PI / 2), 0xe9e2d2, 0, 1.6, 0),
    P(new CylinderGeometry(0.07, 0.07, 0.2, 6), 0x4a4e57, 0, 2.38, 0),
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(P(new BoxGeometry(0.1, 0.32, 0.1), 0x8a6a52, sx * 0.45, 0.16, sz * 0.45));
  return bake(parts);
}

function antennaGeo() {
  const dark = 0x4a4e57, light = 0xd3d9df;
  return bake([
    P(new CylinderGeometry(0.03, 0.03, 2.2, 6), dark, 0, 1.1, 0),
    P(new BoxGeometry(0.9, 0.03, 0.03), light, 0, 1.3, 0),
    P(new BoxGeometry(0.75, 0.03, 0.03), light, 0, 1.55, 0),
    P(new BoxGeometry(0.6, 0.03, 0.03), light, 0, 1.8, 0),
    P(new BoxGeometry(0.4, 0.03, 0.03), light, 0, 2.05, 0),
    P(new BoxGeometry(0.5, 0.05, 0.05), 0xff6f61, 0, 0.1, 0, 0, 0, 0.5),
    P(new BoxGeometry(0.5, 0.05, 0.05), 0xff6f61, 0, 0.1, 0, 0, 1.57, -0.5),
  ]);
}

function chimneyGeo() {
  const g = new BoxGeometry(0.6, 1.1, 0.6);
  return bake([
    P(g, PALETTE.terracotta, 0, 0.55, 0),
    P(new BoxGeometry(0.76, 0.12, 0.76), PALETTE.cream, 0, 1.16, 0),
    P(new BoxGeometry(0.42, 0.02, 0.42), PALETTE.ink, 0, 1.23, 0),
    P(new BoxGeometry(0.62, 0.06, 0.62), 0xe9a98e, 0, 0.3, 0),
  ]);
}

function railGeo() {
  const parts = [
    P(new BoxGeometry(2, 0.06, 0.07), 0xfaf6ee, 0, 1.0, 0),
    P(new BoxGeometry(2, 0.04, 0.05), 0xfaf6ee, 0, 0.5, 0),
    P(new BoxGeometry(0.09, 1.04, 0.09), 0xc6b5ef, -0.96, 0.52, 0),
    P(new BoxGeometry(0.09, 1.04, 0.09), 0xc6b5ef, 0.96, 0.52, 0),
  ];
  for (let i = 1; i < 6; i++) parts.push(P(new BoxGeometry(0.035, 1.0, 0.035), 0xfaf6ee, -1 + i * (2 / 6), 0.5, 0));
  return bake(parts);
}

function awningTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#8c8c8c' : '#ffffff';
    g.fillRect(i * 16, 0, 16, 64);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = NearestFilter;
  return track(tex);
}

export function createProps(capacity = 64) {
  const group = new Group();
  const vcMat = track(new MeshLambertMaterial({ vertexColors: true }));
  const tintMat = track(new MeshLambertMaterial({ color: 0xffffff }));
  const awnMat = track(new MeshLambertMaterial({ color: 0xffffff, map: awningTexture() }));
  const cableMat = track(new MeshLambertMaterial({ color: 0x4a4e57 }));

  const mkMesh = (geo, mat, n, color) => {
    const m = new InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO_MATRIX);
    m.instanceMatrix.needsUpdate = true;
    if (color) {
      const c = new Color(0xffffff);
      for (let i = 0; i < n; i++) m.setColorAt(i, c);
      m.instanceColor.setUsage(DynamicDrawUsage);
    }
    group.add(m);
    return m;
  };

  const awnGeo = track(new BoxGeometry(1, 0.1, 1));
  const cableGeo = track(new CylinderGeometry(0.025, 0.025, 1, 4, 1, true));
  cableGeo.rotateX(Math.PI / 2);
  const laundryGeo = track(new BoxGeometry(0.46, 0.62, 0.03));
  laundryGeo.translate(0, -0.31, 0);
  const laundryCap = capacity * 4;

  const tanks = mkMesh(tankGeo(), vcMat, capacity);
  const antennas = mkMesh(antennaGeo(), vcMat, capacity);
  const chimneys = mkMesh(chimneyGeo(), vcMat, capacity);
  const rails = mkMesh(railGeo(), vcMat, capacity * 2);
  const awnings = mkMesh(awnGeo, awnMat, capacity, true);
  const cables = mkMesh(cableGeo, cableMat, capacity);
  const laundry = mkMesh(laundryGeo, tintMat, laundryCap, true);

  const dummy = new Object3D();
  dummy.rotation.order = 'YXZ';
  const m4 = new Matrix4();
  const sM = new Matrix4();
  const v0 = new Vector3(), v1 = new Vector3();
  const col = new Color();

  const lx = new Float32Array(laundryCap), ly = new Float32Array(laundryCap), lz = new Float32Array(laundryCap);
  const lyaw = new Float32Array(laundryCap), lph = new Float32Array(laundryCap);
  const lon = new Uint8Array(laundryCap);
  let lactive = 0;
  let wind = 0.45;

  const place = (mesh, i, x, y, z, ry, sx, sy, sz) => {
    if (i < 0 || i >= mesh.count) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  };
  const hide = (mesh, i) => {
    if (i < 0 || i >= mesh.count) return;
    mesh.setMatrixAt(i, ZERO_MATRIX);
    mesh.instanceMatrix.needsUpdate = true;
  };

  function setCable(i, x0, y0, z0, x1, y1, z1) {
    if (i < 0 || i >= capacity) return;
    v0.set(x0, y0, z0);
    v1.set(x1, y1, z1);
    const len = v0.distanceTo(v1);
    if (len < 1e-4) return;
    m4.lookAt(v1, v0, UP);
    m4.setPosition((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    sM.makeScale(1, 1, len);
    m4.multiply(sM);
    cables.setMatrixAt(i, m4);
    cables.instanceMatrix.needsUpdate = true;
  }

  function setLaundry(i, x, y, z, colorIndex = 0, yaw = 0, phase = 0) {
    if (i < 0 || i >= laundryCap) return;
    lx[i] = x; ly[i] = y; lz[i] = z; lyaw[i] = yaw; lph[i] = phase;
    if (!lon[i]) { lon[i] = 1; lactive++; }
    col.setHex(PALETTE.laundry[((colorIndex % 6) + 6) % 6]);
    laundry.setColorAt(i, col);
    laundry.instanceColor.needsUpdate = true;
    writeLaundry(i, 0);
    laundry.instanceMatrix.needsUpdate = true;
  }

  function writeLaundry(i, t) {
    const gust = 1 + 0.5 * Math.sin(t * 0.7 + lph[i] * 0.3);
    const sway = Math.sin(t * 2.3 + lph[i]) * 0.2 * wind * gust;
    dummy.position.set(lx[i], ly[i], lz[i]);
    dummy.rotation.set(sway, lyaw[i], 0);
    dummy.scale.set(1 + 0.07 * Math.sin(t * 4.1 + lph[i]) * wind, 1, 1);
    dummy.updateMatrix();
    laundry.setMatrixAt(i, dummy.matrix);
  }

  function hideLaundry(i) {
    if (i < 0 || i >= laundryCap || !lon[i]) return;
    lon[i] = 0;
    lactive--;
    laundry.setMatrixAt(i, ZERO_MATRIX);
    laundry.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    meshes: [tanks, antennas, chimneys, awnings, cables, laundry, rails],
    capacity,
    laundryCapacity: laundryCap,
    tanks, antennas, chimneys, awnings, cables, laundry, rails,
    setTank: (i, x, y, z, s = 1, ry = 0) => place(tanks, i, x, y, z, ry, s, s, s),
    hideTank: (i) => hide(tanks, i),
    setAntenna: (i, x, y, z, s = 1, ry = 0) => place(antennas, i, x, y, z, ry, s, s, s),
    hideAntenna: (i) => hide(antennas, i),
    setChimney: (i, x, y, z, s = 1, h = 1, ry = 0) => place(chimneys, i, x, y, z, ry, s, h, s),
    hideChimney: (i) => hide(chimneys, i),
    setRail: (i, x, y, z, ry = 0, s = 1) => place(rails, i, x, y, z, ry, s, 1, 1),
    hideRail: (i) => hide(rails, i),
    railRun(i0, x0, y, z0, x1, z1) {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const n = Math.max(1, Math.round(len / 2));
      const ry = Math.atan2(-dz, dx);
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n;
        place(rails, i0 + k, x0 + dx * f, y, z0 + dz * f, ry, len / n / 2, 1, 1);
      }
      return n;
    },
    setAwning(i, x, y, z, w = 3, d = 2, ry = 0, colorIndex = 0) {
      if (i < 0 || i >= capacity) return;
      dummy.position.set(x, y, z);
      dummy.rotation.set(-0.14, ry, 0);
      dummy.scale.set(w, 1, d);
      dummy.updateMatrix();
      awnings.setMatrixAt(i, dummy.matrix);
      col.setHex(PALETTE.awnings[((colorIndex % 5) + 5) % 5]);
      awnings.setColorAt(i, col);
      awnings.instanceMatrix.needsUpdate = true;
      awnings.instanceColor.needsUpdate = true;
    },
    hideAwning: (i) => hide(awnings, i),
    setCable,
    hideCable: (i) => hide(cables, i),
    setLaundry,
    hideLaundry,
    dressCable(ci, li, x0, y0, z0, x1, y1, z1, n = 4) {
      setCable(ci, x0, y0, z0, x1, y1, z1);
      const yaw = Math.atan2(-(z1 - z0), x1 - x0);
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n;
        setLaundry(li + k, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - 0.02, z0 + (z1 - z0) * f, ci + k, yaw, ci * 1.7 + k * 2.3);
      }
      return li + n;
    },
    setWind(w) { wind = w; },
    update(t) {
      if (lactive === 0) return;
      for (let i = 0; i < laundryCap; i++) if (lon[i]) writeLaundry(i, t);
      laundry.instanceMatrix.needsUpdate = true;
    },
  };
}
