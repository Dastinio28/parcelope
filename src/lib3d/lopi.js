import {
  CapsuleGeometry, SphereGeometry, BoxGeometry, TorusGeometry, Group, Mesh, MeshLambertMaterial, Color,
} from 'three';
import { PALETTE } from './palette.js';
import { track, bake, P, clamp, damp } from './util.js';
import { PointPool } from './particles.js';

const TAU = Math.PI * 2;
const N = 14;
const I_HIPY = 0, I_PITCH = 1, I_LEAN = 2, I_HEAD = 3, I_THL = 4, I_THR = 5, I_KNL = 6, I_KNR = 7;
const I_ARL = 8, I_ARR = 9, I_ELL = 10, I_ELR = 11, I_SPLAY = 12, I_ROLL = 13;

let cache = null;
function geometries() {
  if (cache) return cache;
  const thigh = bake([P(new CapsuleGeometry(0.09, 0.24, 4, 8), PALETTE.pants, 0, -0.205, 0)]);
  const shin = bake([
    P(new CapsuleGeometry(0.075, 0.2, 4, 8), 0xfaf6ee, 0, -0.19, 0),
    P(new BoxGeometry(0.17, 0.1, 0.3), PALETTE.shoe, 0, -0.43, -0.05),
    P(new BoxGeometry(0.18, 0.045, 0.32), PALETTE.coral, 0, -0.48, -0.05),
    P(new SphereGeometry(0.06, 8, 6), PALETTE.coral, 0, -0.4, -0.2),
  ]);
  const torso = track(new CapsuleGeometry(0.17, 0.22, 4, 10));
  torso.scale(1.18, 1, 0.86);
  torso.translate(0, 0.3, 0);
  const pelvis = bake([P(new SphereGeometry(0.17, 10, 8), PALETTE.pants, 0, 0.0, 0, 0, 0, 0, 1.15, 0.8, 0.85)]);
  const head = bake([
    P(new SphereGeometry(0.2, 14, 10), PALETTE.skin, 0, 0.2, 0),
    P(new SphereGeometry(0.215, 14, 8, 0, TAU, 0, Math.PI * 0.56), PALETTE.hair, 0, 0.215, 0.02),
    P(new CapsuleGeometry(0.05, 0.14, 4, 6), PALETTE.hair, 0, 0.17, 0.25, 0.5, 0, 0),
    P(new SphereGeometry(0.03, 6, 5), PALETTE.ink, -0.075, 0.21, -0.185),
    P(new SphereGeometry(0.03, 6, 5), PALETTE.ink, 0.075, 0.21, -0.185),
    P(new SphereGeometry(0.035, 6, 5), 0xf59ab0, -0.12, 0.15, -0.155, 0, 0, 0, 1, 0.7, 0.5),
    P(new SphereGeometry(0.035, 6, 5), 0xf59ab0, 0.12, 0.15, -0.155, 0, 0, 0, 1, 0.7, 0.5),
  ]);
  const ring = bake([P(new TorusGeometry(0.15, 0.05, 6, 14), PALETTE.coral, 0, 0, 0, Math.PI / 2, 0, 0)]);
  const scarfSeg = bake([P(new BoxGeometry(0.14, 0.035, 0.21), PALETTE.coral, 0, 0, 0.1)]);
  const scarfEnd = bake([
    P(new BoxGeometry(0.14, 0.035, 0.21), PALETTE.coral, 0, 0, 0.1),
    P(new BoxGeometry(0.15, 0.037, 0.04), PALETTE.cream, 0, 0, 0.17),
  ]);
  const upperArm = track(new CapsuleGeometry(0.062, 0.2, 4, 8));
  upperArm.translate(0, -0.15, 0);
  const foreArm = bake([
    P(new CapsuleGeometry(0.05, 0.18, 4, 8), PALETTE.skin, 0, -0.13, 0),
    P(new SphereGeometry(0.062, 8, 6), PALETTE.skin, 0, -0.29, 0),
  ]);
  const bag = track(new BoxGeometry(0.34, 0.42, 0.2));
  bag.translate(0, 0, 0.1);
  cache = { thigh, shin, torso, pelvis, head, ring, scarfSeg, scarfEnd, upperArm, foreArm, bag };
  return cache;
}

export function resetLopiCache() { cache = null; }

const _col = new Color();

export function createLopi() {
  const G = geometries();
  const outfitMat = track(new MeshLambertMaterial({ color: PALETTE.lilac }));
  const bagMat = track(new MeshLambertMaterial({ color: PALETTE.coral }));
  const fixedMat = track(new MeshLambertMaterial({ vertexColors: true }));
  let lastOutfit = null, lastBag = null;

  const group = new Group();
  const rig = new Group();
  const body = new Group();
  const hips = new Group();
  const upper = new Group();
  group.add(rig);
  rig.add(body);
  body.add(hips);
  hips.add(upper);

  const mk = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const pivot = (parent, x, y, z) => {
    const g = new Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  mk(G.pelvis, fixedMat, hips);
  mk(G.torso, outfitMat, upper);
  const headPivot = pivot(upper, 0, 0.6, 0);
  mk(G.head, fixedMat, headPivot);
  mk(G.ring, fixedMat, upper, 0, 0.59, 0);

  const scarf = [];
  let parent = pivot(upper, 0, 0.57, 0.12);
  for (let i = 0; i < 4; i++) {
    mk(i === 3 ? G.scarfEnd : G.scarfSeg, fixedMat, parent);
    scarf.push(parent);
    if (i < 3) parent = pivot(parent, 0, 0, 0.2);
  }

  const bagPivot = pivot(upper, 0, 0.3, 0.2);
  mk(G.bag, bagMat, bagPivot);

  const shoulderL = pivot(upper, -0.25, 0.5, 0);
  const shoulderR = pivot(upper, 0.25, 0.5, 0);
  mk(G.upperArm, outfitMat, shoulderL);
  mk(G.upperArm, outfitMat, shoulderR);
  const elbowL = pivot(shoulderL, 0, -0.3, 0);
  const elbowR = pivot(shoulderR, 0, -0.3, 0);
  mk(G.foreArm, fixedMat, elbowL);
  mk(G.foreArm, fixedMat, elbowR);

  const hipL = pivot(hips, -0.1, 0, 0);
  const hipR = pivot(hips, 0.1, 0, 0);
  mk(G.thigh, fixedMat, hipL);
  mk(G.thigh, fixedMat, hipR);
  const kneeL = pivot(hipL, 0, -0.42, 0);
  const kneeR = pivot(hipR, 0, -0.42, 0);
  mk(G.shin, fixedMat, kneeL);
  mk(G.shin, fixedMat, kneeR);

  const trail = new PointPool(40);
  group.add(trail.points);

  const w = new Float32Array(5);
  w[1] = 1;
  const tw = new Float32Array(5);
  const cur = new Float32Array(N);
  const sI = new Float32Array(N), sR = new Float32Array(N), sA = new Float32Array(N);
  const sS = new Float32Array(N), sZ = new Float32Array(N);
  const states = [sI, sR, sA, sS, sZ];

  let clock = 0, phase = 0, yaw = 0, spin = -1, wasAir = 0, squash = 0, spinPrev = 0;
  let bagX = 0, bagV = 0, trailAcc = 0, cadence = 0;

  function setPose(p) {
    rig.position.set(p.x || 0, p.y || 0, p.z || 0);
    yaw = p.yaw !== undefined ? p.yaw : p.rotY || 0;
  }

  function update(dt, s) {
    if (dt > 0.05) dt = 0.05;
    clock += dt;
    const speed = s.speed || 0;
    const airV = s.air === true ? 1 : s.air ? +s.air : 0;
    const air = airV > 0;
    const sliding = !!s.sliding, zipping = !!s.zipping;
    const sprint = clamp(+s.sprint || 0, 0, 1);

    if (s.outfitColor !== lastOutfit && s.outfitColor != null) { lastOutfit = s.outfitColor; outfitMat.color.set(s.outfitColor); }
    if (s.bagColor !== lastBag && s.bagColor != null) { lastBag = s.bagColor; bagMat.color.set(s.bagColor); }

    tw[0] = tw[1] = tw[2] = tw[3] = tw[4] = 0;
    if (zipping) tw[4] = 1;
    else if (sliding) tw[3] = 1;
    else if (air) tw[2] = 1;
    else if (speed > 0.6) tw[1] = 1;
    else tw[0] = 1;
    let sum = 0;
    for (let i = 0; i < 5; i++) { w[i] = damp(w[i], tw[i], 16, dt); sum += w[i]; }
    if (sum < 1e-4) sum = 1;
    const inv = 1 / sum;

    cadence = damp(cadence, (1.2 + 0.17 * speed + sprint * 0.35) * TAU, 10, dt);
    phase += cadence * dt;
    if (phase > TAU) phase -= TAU;
    const ph = phase;
    const A = 0.55 + 0.045 * speed + 0.25 * sprint;
    const sinP = Math.sin(ph), sinQ = -sinP;

    sI[I_HIPY] = 0.9 + 0.012 * Math.sin(clock * 2.2);
    sI[I_PITCH] = 0; sI[I_LEAN] = 0.02 + 0.015 * Math.sin(clock * 2.2); sI[I_HEAD] = 0;
    sI[I_THL] = 0.02; sI[I_THR] = -0.02; sI[I_KNL] = -0.03; sI[I_KNR] = -0.03;
    sI[I_ARL] = 0.05; sI[I_ARR] = 0.05; sI[I_ELL] = 0.25; sI[I_ELR] = 0.25;
    sI[I_SPLAY] = 0.1; sI[I_ROLL] = 0;

    const lean = -(0.1 + 0.012 * speed + 0.3 * sprint);
    sR[I_HIPY] = 0.88 + 0.045 * Math.abs(sinP) - 0.03 * sprint;
    sR[I_PITCH] = 0; sR[I_LEAN] = lean; sR[I_HEAD] = -lean * 0.7;
    sR[I_THL] = sinP * A + 0.1; sR[I_THR] = sinQ * A + 0.1;
    const kf = 0.6 + sprint * 0.4;
    sR[I_KNL] = -(0.35 + 0.9 * Math.max(0, Math.cos(ph + 0.2)) * kf);
    sR[I_KNR] = -(0.35 + 0.9 * Math.max(0, Math.cos(ph + Math.PI + 0.2)) * kf);
    sR[I_ARL] = -sinP * A * 1.1; sR[I_ARR] = -sinQ * A * 1.1;
    sR[I_ELL] = 0.9 + 0.5 * sprint + 0.3 * Math.max(0, sinP);
    sR[I_ELR] = 0.9 + 0.5 * sprint + 0.3 * Math.max(0, sinQ);
    sR[I_SPLAY] = 0.1; sR[I_ROLL] = Math.sin(ph) * 0.05;

    const vy = s.vy !== undefined ? clamp(s.vy / 8, -1, 1) : 0;
    const open = 0.5 - vy * 0.35;
    sA[I_HIPY] = 0.95; sA[I_PITCH] = 0; sA[I_LEAN] = -0.14; sA[I_HEAD] = 0.1;
    sA[I_THL] = 1.0 * open + 0.2; sA[I_THR] = 0.35 * open + 0.1;
    sA[I_KNL] = -1.3 * open - 0.2; sA[I_KNR] = -1.0 * open - 0.2;
    sA[I_ARL] = 2.3 + 0.2 * vy; sA[I_ARR] = 2.1 + 0.2 * vy;
    sA[I_ELL] = 0.3; sA[I_ELR] = 0.3; sA[I_SPLAY] = 0.55; sA[I_ROLL] = 0;

    sS[I_HIPY] = 0.27; sS[I_PITCH] = 1.42; sS[I_LEAN] = 0; sS[I_HEAD] = -0.25;
    sS[I_THL] = 0.15; sS[I_THR] = 0.05; sS[I_KNL] = -0.06; sS[I_KNR] = -0.35;
    sS[I_ARL] = 2.9; sS[I_ARR] = 2.9; sS[I_ELL] = 0.6; sS[I_ELR] = 0.6; sS[I_SPLAY] = 0.35; sS[I_ROLL] = 0;

    sZ[I_HIPY] = 0.92; sZ[I_PITCH] = 0; sZ[I_LEAN] = -0.04; sZ[I_HEAD] = 0.1;
    sZ[I_THL] = 0.25 + 0.15 * Math.sin(clock * 3); sZ[I_THR] = 0.1 + 0.15 * Math.sin(clock * 3 + 1.3);
    sZ[I_KNL] = -0.35; sZ[I_KNR] = -0.45;
    sZ[I_ARL] = 3.05; sZ[I_ARR] = 3.05; sZ[I_ELL] = 0; sZ[I_ELR] = 0; sZ[I_SPLAY] = 0.12;
    sZ[I_ROLL] = Math.sin(clock * 2.4) * 0.06;

    for (let j = 0; j < N; j++) {
      cur[j] = (w[0] * sI[j] + w[1] * sR[j] + w[2] * sA[j] + w[3] * sS[j] + w[4] * sZ[j]) * inv;
    }

    if (airV >= 2 && wasAir < 2) spin = 0;
    wasAir = airV;
    let spinAngle = 0;
    if (spin >= 0) {
      spin += dt / 0.5;
      if (spin >= 1) spin = -1;
      else { const e = 1 - (1 - spin) * (1 - spin); spinAngle = e * TAU; }
    }
    if (spinPrev && !air) squash = 0.12;
    spinPrev = air ? 1 : 0;
    squash = Math.max(0, squash - dt);
    const sq = squash > 0 ? Math.sin((squash / 0.12) * Math.PI) * 0.1 : 0;

    body.rotation.y = yaw + spinAngle;
    body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
    hips.position.y = cur[I_HIPY];
    hips.rotation.x = cur[I_PITCH];
    hips.rotation.z = cur[I_ROLL];
    upper.rotation.x = cur[I_LEAN];
    headPivot.rotation.x = cur[I_HEAD];
    hipL.rotation.x = cur[I_THL]; hipR.rotation.x = cur[I_THR];
    kneeL.rotation.x = cur[I_KNL]; kneeR.rotation.x = cur[I_KNR];
    shoulderL.rotation.x = cur[I_ARL]; shoulderR.rotation.x = cur[I_ARR];
    shoulderL.rotation.z = -cur[I_SPLAY]; shoulderR.rotation.z = cur[I_SPLAY];
    elbowL.rotation.x = cur[I_ELL]; elbowR.rotation.x = cur[I_ELR];

    const flow = clamp(speed / 9 + sprint * 0.4, 0, 1.3);
    const fq = 7 + speed * 0.6;
    const droop = 1.1 - Math.min(flow, 1) * 1.15;
    for (let i = 0; i < 4; i++) {
      const sg = scarf[i];
      sg.rotation.x = (i === 0 ? droop : droop * 0.35) + Math.sin(clock * fq - i * 0.9) * 0.08 * (0.3 + flow);
      sg.rotation.y = Math.sin(clock * fq * 0.8 - i * 1.0) * (0.1 + 0.25 * flow);
    }

    const carried = clamp(+s.carried || 0, 0, 3);
    let step = dt;
    while (step > 0) {
      const h = Math.min(step, 1 / 90);
      bagV += ((carried - bagX) * 120 - bagV * 9) * h;
      bagX += bagV * h;
      step -= h;
    }
    bagPivot.scale.set(1 + 0.1 * bagX, 1 + 0.16 * bagX, 1 + 0.38 * bagX);
    bagPivot.position.z = 0.2 + 0.015 * bagX;

    if (s.trailColor != null && s.trailColor !== false && speed > 2) {
      _col.set(s.trailColor);
      trailAcc += (14 + speed * 2.2 + sprint * 24) * dt;
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const px = rig.position.x + sy * 0.3, py = rig.position.y + (sliding ? 0.15 : 0.18), pz = rig.position.z + cy * 0.3;
      while (trailAcc >= 1) {
        trailAcc -= 1;
        trail.spawn(
          px + (Math.random() - 0.5) * 0.2, py + Math.random() * 0.3, pz,
          (Math.random() - 0.5) * 0.6, 0.2 + Math.random() * 0.5, speed * 0.08,
          0.5 + Math.random() * 0.25, 0.28 + sprint * 0.12, _col.r, _col.g, _col.b, 0, 1.2,
        );
      }
    } else trailAcc = 0;
    trail.update(dt);
  }

  return { group, rig, setPose, update, trail: trail.points };
}
