import {
  IcosahedronGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, InstancedMesh, MeshLambertMaterial, MeshBasicMaterial,
  DynamicDrawUsage, Object3D, Group, Color, Fog, HemisphereLight, DirectionalLight, AdditiveBlending, DoubleSide,
} from 'three';
import { PALETTE } from './palette.js';
import { track, bake, P } from './util.js';
import { sharedLight } from './light.js';
import { createSky, createSea } from './sky.js';

const HALF = Math.PI / 2;

function cloudGeo() {
  const w = 0xffffff, t = 0xfff0e6;
  return bake([
    P(new IcosahedronGeometry(8, 1), w, 0, 0, 0, 0, 0, 0, 1.2, 0.65, 1),
    P(new IcosahedronGeometry(6.5, 1), w, 10, -1, 1, 0, 0, 0, 1.2, 0.6, 1),
    P(new IcosahedronGeometry(6, 1), t, -10, -1.5, -1, 0, 0, 0, 1.2, 0.55, 1),
    P(new IcosahedronGeometry(6, 1), w, 4, 3, 0, 0, 0, 0, 1.1, 0.7, 1),
    P(new IcosahedronGeometry(5, 1), t, -3, 2, 2, 0, 0, 0, 1.1, 0.6, 1),
  ]);
}

function hillsGeo() {
  const tones = [0xb7afe0, 0xa5d4cf, 0xc9c0ea, 0xb4c9e8];
  const parts = [];
  const n = 22;
  for (let k = 0; k < n; k++) {
    const a = Math.PI * (0.58 + (k / (n - 1)) * 1.05);
    const r = 320 + ((k * 37) % 5) * 9;
    const sc = 55 + ((k * 53) % 7) * 7;
    parts.push(P(new IcosahedronGeometry(1, 1), tones[k % tones.length], Math.cos(a) * r, -8, Math.sin(a) * r, 0, k, 0, sc * 1.7, sc * 0.55, sc * 1.2));
  }
  return bake(parts);
}

function lighthouseGeo() {
  return bake([
    P(new SphereGeometry(5.5, 8, 5), 0x9a8f86, 0, 0, 0, 0, 0, 0, 1.4, 0.45, 1.4),
    P(new CylinderGeometry(2.2, 3.2, 30, 10), 0xfaf6ee, 0, 16, 0),
    P(new CylinderGeometry(2.55, 2.75, 4, 10), PALETTE.coral, 0, 9, 0),
    P(new CylinderGeometry(2.3, 2.45, 4, 10), PALETTE.coral, 0, 20, 0),
    P(new CylinderGeometry(3.1, 3.1, 0.7, 10), 0x4a4e57, 0, 31.3, 0),
    P(new CylinderGeometry(2.0, 2.0, 4.2, 10), 0xfff3a0, 0, 33.8, 0),
    P(new ConeGeometry(2.6, 3.2, 10), PALETTE.coral, 0, 37.5, 0),
  ]);
}

function beamGeo() {
  const g = new ConeGeometry(4, 140, 10, 1, true);
  g.translate(0, -70, 0);
  g.rotateX(HALF);
  return track(g);
}

const DAY_HEMI = { sky: new Color(0xbfe9f0), ground: new Color(0xf6d5c0), sun: new Color(0xfff1d6), hi: 2.2, di: 2.0 };
const NIGHT_HEMI = { sky: new Color(0x7a88c8), ground: new Color(0x4a3d6a), sun: new Color(0xa9b9ff), hi: 1.1, di: 0.6 };

export function createWorldDecor(scene, opts = {}) {
  const root = new Group();
  scene.add(root);

  const sky = createSky(opts.night ? 1 : 0);
  root.add(sky);
  const sea = createSea();
  root.add(sea);

  const hemi = new HemisphereLight(0xbfe9f0, 0xf6d5c0, DAY_HEMI.hi);
  const dir = new DirectionalLight(0xfff1d6, DAY_HEMI.di);
  dir.castShadow = false;
  root.add(hemi, dir, dir.target);

  const hillsMat = track(new MeshBasicMaterial({ vertexColors: true }));
  const hills = new InstancedMesh(hillsGeo(), hillsMat, 1);
  hills.setMatrixAt(0, new Object3D().matrix);
  hills.frustumCulled = false;
  root.add(hills);

  const cloudMat = track(new MeshLambertMaterial({ vertexColors: true, emissive: 0x6a5a58, flatShading: true }));
  const CN = 16;
  const clouds = new InstancedMesh(cloudGeo(), cloudMat, CN);
  clouds.instanceMatrix.setUsage(DynamicDrawUsage);
  clouds.frustumCulled = false;
  const cx = new Float32Array(CN), cy = new Float32Array(CN), cz = new Float32Array(CN);
  const cs = new Float32Array(CN), csp = new Float32Array(CN);
  for (let i = 0; i < CN; i++) {
    const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 78.233) * 12345.6789) % 1;
    const r3 = Math.abs(Math.sin(i * 39.346) * 9876.5432) % 1;
    cx[i] = (r1 * 2 - 1) * 450;
    cz[i] = (r2 * 2 - 1) * 450;
    cy[i] = 85 + r3 * 55;
    cs[i] = 0.9 + r1 * 1.1;
    csp[i] = 1.2 + r2 * 2;
  }
  root.add(clouds);

  const lhMat = track(new MeshBasicMaterial({ vertexColors: true }));
  const LN = 3;
  const lighthouses = new InstancedMesh(lighthouseGeo(), lhMat, LN);
  lighthouses.instanceMatrix.setUsage(DynamicDrawUsage);
  lighthouses.frustumCulled = false;
  const beamMat = track(new MeshBasicMaterial({
    color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false,
  }));
  const beams = new InstancedMesh(beamGeo(), beamMat, LN);
  beams.instanceMatrix.setUsage(DynamicDrawUsage);
  beams.frustumCulled = false;
  beams.visible = false;
  const LX = [230, 280, 210], LZ = [-260, -700, -1140], PERIOD = 1400;
  root.add(lighthouses, beams);

  const dummy = new Object3D();
  const tmpA = new Color(), tmpB = new Color();
  const fogCfg = { dense: false, near: 130, far: 430 };
  const fogColor = new Color();
  scene.fog = new Fog(0xffd2b0, fogCfg.near, fogCfg.far);
  let night = 0;

  function applyFog() {
    const dense = fogCfg.dense;
    scene.fog.near = dense ? 22 : fogCfg.near;
    scene.fog.far = dense ? 170 : fogCfg.far;
    fogColor.copy(sky.horizonColor);
    if (dense) fogColor.lerp(tmpA.setHex(0xf4f1ee).multiplyScalar(1 - 0.7 * night), 0.55);
    scene.fog.color.copy(fogColor);
  }

  function setNight(n) {
    night = n === true ? 1 : n === false ? 0 : Math.max(0, Math.min(1, +n || 0));
    sky.setNight(night);
    hemi.color.copy(DAY_HEMI.sky).lerp(NIGHT_HEMI.sky, night);
    hemi.groundColor.copy(DAY_HEMI.ground).lerp(NIGHT_HEMI.ground, night);
    hemi.intensity = DAY_HEMI.hi + (NIGHT_HEMI.hi - DAY_HEMI.hi) * night;
    dir.color.copy(DAY_HEMI.sun).lerp(NIGHT_HEMI.sun, night);
    dir.intensity = DAY_HEMI.di + (NIGHT_HEMI.di - DAY_HEMI.di) * night;
    dir.position.copy(sky.sunDir).multiplyScalar(60);
    const k = hemi.intensity / DAY_HEMI.hi;
    sharedLight.uSkyCol.value.copy(hemi.color).multiplyScalar(k);
    sharedLight.uGroundCol.value.copy(hemi.groundColor).multiplyScalar(k);
    sharedLight.uSunCol.value.copy(dir.color).multiplyScalar(dir.intensity / DAY_HEMI.di);
    sharedLight.uSunDir.value.copy(sky.sunDir);
    sharedLight.uNight.value = night;
    sea.setLight(sky.sunDir, dir.color, night);
    beams.visible = night > 0.03;
    beamMat.opacity = 0.13 * night;
    cloudMat.emissive.setHex(0x6a5a58).lerp(tmpB.setHex(0x1c1c3a), night);
    applyFog();
  }

  function setFog(on) {
    if (on && typeof on === 'object') {
      fogCfg.dense = false;
      if (on.near !== undefined) fogCfg.near = on.near;
      if (on.far !== undefined) fogCfg.far = on.far;
    } else fogCfg.dense = !!on;
    applyFog();
  }

  function update(t, x = 0, z = 0) {
    sky.position.set(x, 0, z);
    sea.update(t, x, z);
    hills.position.set(x * 0.9, 0, z * 0.9);
    for (let i = 0; i < CN; i++) {
      let rel = cx[i] + t * csp[i] - x;
      rel = ((((rel + 500) % 1000) + 1000) % 1000) - 500;
      let rz = cz[i] - z;
      rz = ((((rz + 500) % 1000) + 1000) % 1000) - 500;
      dummy.position.set(x + rel, cy[i], z + rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(cs[i]);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < LN; i++) {
      const lz = LZ[i] + PERIOD * Math.round((z - LZ[i]) / PERIOD);
      dummy.position.set(LX[i], -6, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(2.2);
      dummy.updateMatrix();
      lighthouses.setMatrixAt(i, dummy.matrix);
      if (beams.visible) {
        dummy.position.set(LX[i], -6 + 33.8 * 2.2, lz);
        dummy.rotation.set(0, t * 0.8 + i * 2.1, 0);
        dummy.scale.setScalar(2.2);
        dummy.updateMatrix();
        beams.setMatrixAt(i, dummy.matrix);
      }
    }
    lighthouses.instanceMatrix.needsUpdate = true;
    if (beams.visible) beams.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    scene.remove(root);
    scene.fog = null;
  }

  setNight(opts.night);
  setFog(opts.fog);
  update(0, 0, 0);

  update.update = update;
  update.setNight = setNight;
  update.setFog = setFog;
  update.dispose = dispose;
  update.root = root;
  update.sky = sky;
  update.sea = sea;
  update.hemi = hemi;
  update.dir = dir;
  update.clouds = clouds;
  update.hills = hills;
  update.lighthouses = lighthouses;
  return update;
}
