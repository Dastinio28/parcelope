import {
  CylinderGeometry, RingGeometry, CircleGeometry, ConeGeometry, BoxGeometry, PlaneGeometry, Mesh, Group, ShaderMaterial,
  MeshBasicMaterial, AdditiveBlending, DoubleSide, CanvasTexture, SRGBColorSpace, Color, Vector3,
} from 'three';
import { PALETTE } from './palette.js';
import { track, bake, P, clamp } from './util.js';

const HALF = Math.PI / 2;

const COL_VERT = /* glsl */`
varying float vH;
varying vec2 vXZ;
void main() {
  vH = position.y / 14.0;
  vXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const COL_FRAG = /* glsl */`
uniform float uTime;
uniform vec3 uLow;
uniform vec3 uHigh;
varying float vH;
varying vec2 vXZ;
void main() {
  float a = pow(1.0 - clamp(vH, 0.0, 1.0), 1.6);
  float ang = atan(vXZ.y, vXZ.x);
  float band = 0.82 + 0.18 * sin(ang * 6.0 + uTime * 2.0 + vH * 10.0);
  vec3 c = mix(uLow, uHigh, vH);
  gl_FragColor = vec4(c * band, a * 0.55);
  #include <colorspace_fragment>
}
`;

function arrowGeo() {
  return bake([
    P(new ConeGeometry(0.55, 0.9, 4), PALETTE.coral, 0, 0, -0.35, -HALF, Math.PI / 4, 0),
    P(new BoxGeometry(0.34, 0.2, 0.7), PALETTE.coral, 0, 0, 0.45),
  ]);
}

export function createMarker() {
  const root = new Group();
  const beacon = new Group();
  root.add(beacon);

  const colGeo = track(new CylinderGeometry(0.9, 0.9, 14, 20, 1, true));
  colGeo.translate(0, 7, 0);
  const colMat = track(new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLow: { value: new Color(0xfff3a0) }, uHigh: { value: new Color(0x7fd6dd) } },
    vertexShader: COL_VERT, fragmentShader: COL_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending,
    side: DoubleSide, fog: false,
  }));
  const column = new Mesh(colGeo, colMat);
  column.frustumCulled = false;
  beacon.add(column);

  const discGeo = track(new CircleGeometry(1.25, 28));
  discGeo.rotateX(-HALF);
  const discMat = track(new MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.28, depthWrite: false }));
  const disc = new Mesh(discGeo, discMat);
  disc.position.y = 0.04;
  beacon.add(disc);

  const ringGeo = track(new RingGeometry(1.25, 1.5, 36));
  ringGeo.rotateX(-HALF);
  const ringMat = track(new MeshBasicMaterial({ color: PALETTE.coral, transparent: true, opacity: 0.9, depthWrite: false }));
  const ring = new Mesh(ringGeo, ringMat);
  ring.position.y = 0.06;
  beacon.add(ring);

  const arrow = new Group();
  const arrowMat = track(new MeshBasicMaterial({ vertexColors: true }));
  arrow.add(new Mesh(arrowGeo(), arrowMat));
  arrow.scale.setScalar(0.65);
  root.add(arrow);

  const target = new Vector3();
  let arrowBase = 0;

  root.setTarget = (x, y, z) => { target.set(x, y, z); beacon.position.set(x, y, z); };
  root.pointArrow = (px, py, pz, tx = target.x, tz = target.z) => {
    arrow.position.set(px, py + 2.7, pz);
    arrowBase = arrow.position.y;
    const dx = tx - px, dz = tz - pz;
    if (dx * dx + dz * dz > 1e-4) arrow.rotation.y = Math.atan2(-dx, -dz);
  };
  root.setActive = (on) => { beacon.visible = !!on; };
  root.setArrowVisible = (on) => { arrow.visible = !!on; };
  root.update = (t) => {
    colMat.uniforms.uTime.value = t;
    const p = (t * 0.9) % 1;
    ring.scale.setScalar(1 + p * 0.55);
    ringMat.opacity = 0.9 * (1 - p);
    discMat.opacity = 0.2 + 0.1 * Math.sin(t * 4);
    if (arrow.visible) arrow.position.y = arrowBase + Math.sin(t * 5) * 0.12;
  };
  root.target = target;
  root.group = root;
  return root;
}

function landingTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineWidth = 9;
  g.strokeStyle = '#f6e27a';
  g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(64, 64, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f6e27a';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(64, 64);
    g.rotate((i * Math.PI) / 2);
    g.beginPath(); g.moveTo(0, -60); g.lineTo(-9, -48); g.lineTo(9, -48); g.closePath(); g.fill();
    g.restore();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return track(tex);
}

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(40,30,60,0.8)');
  grad.addColorStop(0.6, 'rgba(40,30,60,0.5)');
  grad.addColorStop(1, 'rgba(40,30,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return track(tex);
}

export function createBlobShadow() {
  const root = new Group();
  const blobGeo = track(new PlaneGeometry(1.4, 1.4));
  blobGeo.rotateX(-HALF);
  const blobMat = track(new MeshBasicMaterial({
    map: blobTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  const blob = new Mesh(blobGeo, blobMat);
  blob.renderOrder = 2;
  root.add(blob);

  const landGeo = track(new PlaneGeometry(1.6, 1.6));
  landGeo.rotateX(-HALF);
  const landMat = track(new MeshBasicMaterial({
    map: landingTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }));
  const land = new Mesh(landGeo, landMat);
  land.renderOrder = 3;
  land.visible = false;
  root.add(land);

  root.place = (x, groundY, z, height = 0) => {
    const h = Math.max(0, height);
    blob.position.set(x, groundY + 0.03, z);
    blob.scale.setScalar(1 / (1 + h * 0.12));
    blobMat.opacity = clamp(1 - h * 0.07, 0.15, 1);
    blob.visible = true;
  };
  root.hideBlob = () => { blob.visible = false; };
  root.landing = (x, y, z) => {
    if (x === null || x === undefined) { land.visible = false; return; }
    land.position.set(x, y + 0.05, z);
    land.visible = true;
  };
  root.update = (t) => {
    if (land.visible) {
      land.rotation.y = t * 1.2;
      land.scale.setScalar(1 + Math.sin(t * 7) * 0.08);
    }
  };
  root.group = root;
  return root;
}
