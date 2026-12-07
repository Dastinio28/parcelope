import {
  BoxGeometry, BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, DynamicDrawUsage,
  ShaderMaterial, UniformsUtils, UniformsLib, CanvasTexture, SRGBColorSpace, RepeatWrapping, LinearMipmapLinearFilter,
  LinearFilter, Color, Matrix4, Group,
} from 'three';
import { PALETTE } from './palette.js';
import { track, ZERO_MATRIX } from './util.js';
import { sharedLight } from './light.js';

function makeFacadeTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#e7e2d8';
  g.fillRect(0, S - 12, S, 12);
  g.fillStyle = '#ffffff';
  g.fillRect(0, S - 14, S, 3);
  g.fillStyle = '#f1ece2';
  g.fillRect(0, 0, S, 5);
  g.fillStyle = '#bcbcbc';
  g.fillRect(12, 24, 22, 68);
  g.fillRect(94, 24, 22, 68);
  g.fillStyle = '#a2a2a2';
  for (let y = 28; y < 90; y += 6) {
    g.fillRect(12, y, 22, 2);
    g.fillRect(94, y, 22, 2);
  }
  g.fillStyle = '#ffffff';
  g.fillRect(36, 20, 56, 78);
  const grad = g.createLinearGradient(0, 24, 0, 92);
  grad.addColorStop(0, '#5fa8c4');
  grad.addColorStop(1, '#a6d8e2');
  g.fillStyle = grad;
  g.fillRect(40, 25, 48, 66);
  g.fillStyle = '#ffffff';
  g.fillRect(62, 25, 4, 66);
  g.fillRect(40, 56, 48, 4);
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath();
  g.moveTo(42, 27); g.lineTo(56, 27); g.lineTo(44, 50); g.lineTo(42, 50);
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillRect(31, 96, 66, 6);
  g.fillStyle = '#d9d3c6';
  g.fillRect(33, 102, 62, 3);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 4;
  return track(tex);
}

function makeGeometry() {
  const pos = [], nor = [], capA = [], idx = [];
  let base = 0;
  for (const cap of [0, 1]) {
    const g = new BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      capA.push(cap);
    }
    const ix = g.index;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
    g.dispose();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('aCap', new Float32BufferAttribute(capA, 1));
  geo.setIndex(idx);
  return track(geo);
}

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec3 aSize;
attribute vec3 aColor;
attribute vec3 aRoof;
attribute float aSeed;
attribute float aCap;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vCol;
varying vec3 vRoof;
varying float vCap;
varying float vY;
varying float vSeed;
void main() {
  vec3 sz = aSize;
  vec3 lp;
  if (aCap > 0.5) {
    lp = vec3(position.x * (sz.x + 0.44), sz.y - 0.35 + position.y * 0.35, position.z * (sz.z + 0.44));
  } else {
    lp = vec3(position.x * sz.x, position.y * max(sz.y - 0.02, 0.0), position.z * sz.z);
  }
  vec3 n = normal;
  float width = sz.x;
  float hc = lp.x;
  if (abs(n.x) > 0.5) { width = sz.z; hc = lp.z * n.x; }
  float cols = max(1.0, floor(width / 2.6 + 0.5));
  float rows = max(1.0, floor(sz.y / 3.0 + 0.5));
  vUv = vec2((hc / max(width, 0.001) + 0.5) * cols, lp.y / max(sz.y, 0.001) * rows);
  vN = n;
  vCol = aColor;
  vRoof = aRoof;
  vCap = aCap;
  vY = lp.y;
  vSeed = aSeed;
  vec4 wp = modelMatrix * instanceMatrix * vec4(lp, 1.0);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
uniform vec3 uGroundCol;
uniform float uNight;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vCol;
varying vec3 vRoof;
varying float vCap;
varying float vY;
varying float vSeed;
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec3 n = normalize(vN);
  vec3 albedo;
  float glass = 0.0;
  if (vCap > 0.5 || n.y > 0.5) {
    albedo = vRoof * (n.y > 0.5 ? 1.0 : 0.92);
  } else {
    vec3 tex = texture2D(uMap, vUv).rgb;
    glass = clamp((tex.b - tex.r) * 5.0, 0.0, 1.0);
    albedo = mix(tex * vCol, tex, glass);
  }
  float nd = max(dot(n, uSunDir), 0.0);
  vec3 hemi = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5);
  vec3 lit = albedo * (hemi * 0.85 + uSunCol * nd * 0.55);
  lit *= mix(0.84, 1.0, smoothstep(0.0, 5.0, vY));
  float on = step(0.45, hash12(floor(vUv) + vec2(vSeed, dot(n, vec3(1.3, 0.0, 2.1)))));
  lit += vec3(1.0, 0.8, 0.42) * glass * on * uNight * 1.15;
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export function createBuildingSet(capacity = 200) {
  const geo = makeGeometry();
  const uniforms = UniformsUtils.clone(UniformsLib.fog);
  uniforms.uMap = { value: makeFacadeTexture() };
  uniforms.uSunDir = sharedLight.uSunDir;
  uniforms.uSunCol = sharedLight.uSunCol;
  uniforms.uSkyCol = sharedLight.uSkyCol;
  uniforms.uGroundCol = sharedLight.uGroundCol;
  uniforms.uNight = sharedLight.uNight;
  const mat = track(new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true }));
  const mesh = new InstancedMesh(geo, mat, capacity);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);

  const aSize = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
  const aColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
  const aRoof = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
  const aSeed = new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage);
  geo.setAttribute('aSize', aSize);
  geo.setAttribute('aColor', aColor);
  geo.setAttribute('aRoof', aRoof);
  geo.setAttribute('aSeed', aSeed);

  for (let i = 0; i < capacity; i++) mesh.setMatrixAt(i, ZERO_MATRIX);
  mesh.instanceMatrix.needsUpdate = true;

  const tmpM = new Matrix4();
  const tmpC = new Color();
  const group = new Group();
  group.add(mesh);

  return {
    group,
    mesh,
    meshes: [mesh],
    capacity,
    get count() { return mesh.count; },
    set count(n) { mesh.count = Math.max(0, Math.min(capacity, n | 0)); },
    setBuilding(i, x, z, w, d, h, colorIndex = 0, roofKind = 0) {
      if (i < 0 || i >= capacity) return;
      const ci = ((colorIndex % 5) + 5) % 5;
      const rk = ((roofKind % 4) + 4) % 4;
      tmpM.makeTranslation(x, 0, z);
      mesh.setMatrixAt(i, tmpM);
      aSize.setXYZ(i, w, h, d);
      tmpC.setHex(PALETTE.buildings[ci]);
      aColor.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
      tmpC.setHex(PALETTE.roofs[rk]);
      aRoof.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
      aSeed.setX(i, (((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1 * 37);
      mesh.instanceMatrix.needsUpdate = true;
      aSize.needsUpdate = true;
      aColor.needsUpdate = true;
      aRoof.needsUpdate = true;
      aSeed.needsUpdate = true;
    },
    hide(i) {
      if (i < 0 || i >= capacity) return;
      mesh.setMatrixAt(i, ZERO_MATRIX);
      aSize.setXYZ(i, 0, 0, 0);
      mesh.instanceMatrix.needsUpdate = true;
      aSize.needsUpdate = true;
    },
  };
}
