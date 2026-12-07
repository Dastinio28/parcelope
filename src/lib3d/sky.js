import {
  SphereGeometry, PlaneGeometry, Mesh, ShaderMaterial, UniformsUtils, UniformsLib, Color, Vector3, BackSide,
} from 'three';
import { track, clamp } from './util.js';

const DAY = {
  top: new Color(0x6fcfdc), horizon: new Color(0xffd2b0), bottom: new Color(0xffe6cf),
  sun: new Color(0xfff0c8), dir: new Vector3(-0.35, 0.5, -0.8).normalize(),
};
const NIGHT = {
  top: new Color(0x151a45), horizon: new Color(0x6a4f8f), bottom: new Color(0x2a2350),
  sun: new Color(0xdfe8ff), dir: new Vector3(0.4, 0.55, -0.7).normalize(),
};
export const SKY_DAY = DAY;
export const SKY_NIGHT = NIGHT;

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  p.z = p.w;
  gl_Position = p;
}
`;

const SKY_FRAG = /* glsl */`
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uBottom;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform float uNight;
varying vec3 vDir;
float hash13(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.8, h), 0.75));
  col = mix(col, uBottom, smoothstep(0.0, -0.35, h));
  float sd = dot(d, uSunDir);
  float disc = smoothstep(0.9982, 0.9992, sd);
  float glow = pow(max(sd, 0.0), 18.0) * 0.32 + pow(max(sd, 0.0), 4.0) * 0.1;
  col += uSunCol * (disc + glow * (1.0 - 0.6 * uNight));
  vec3 sp = d * 90.0;
  float st = step(0.9965, hash13(floor(sp)));
  float tw = 0.6 + 0.4 * sin(hash13(floor(sp) + 3.0) * 60.0);
  col += vec3(1.0) * st * tw * uNight * smoothstep(0.08, 0.5, h);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createSky(night = 0) {
  const geo = track(new SphereGeometry(500, 28, 14));
  const uniforms = {
    uTop: { value: new Color() },
    uHorizon: { value: new Color() },
    uBottom: { value: new Color() },
    uSunDir: { value: new Vector3() },
    uSunCol: { value: new Color() },
    uNight: { value: 0 },
  };
  const mat = track(new ShaderMaterial({
    uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: BackSide, depthWrite: false, fog: false,
  }));
  const sky = new Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  sky.horizonColor = new Color();
  sky.sunDir = uniforms.uSunDir.value;
  sky.night = 0;
  sky.setNight = (n) => {
    const k = clamp(n === true ? 1 : n === false ? 0 : +n || 0, 0, 1);
    sky.night = k;
    uniforms.uTop.value.copy(DAY.top).lerp(NIGHT.top, k);
    uniforms.uHorizon.value.copy(DAY.horizon).lerp(NIGHT.horizon, k);
    uniforms.uBottom.value.copy(DAY.bottom).lerp(NIGHT.bottom, k);
    uniforms.uSunCol.value.copy(DAY.sun).lerp(NIGHT.sun, k);
    uniforms.uSunDir.value.copy(DAY.dir).lerp(NIGHT.dir, k).normalize();
    uniforms.uNight.value = k;
    sky.horizonColor.copy(uniforms.uHorizon.value);
  };
  sky.follow = (x, y, z) => sky.position.set(x, y, z);
  sky.update = (t, x, y, z) => { if (x !== undefined) sky.position.set(x, y, z); };
  sky.group = sky;
  sky.setNight(night);
  return sky;
}

const SEA_VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
uniform float uTime;
varying vec3 vWorld;
float wave(vec2 p, float t) {
  return sin(p.x * 0.11 + t * 1.1) * 0.28 + sin(p.y * 0.15 - t * 0.9) * 0.22 + sin((p.x + p.y) * 0.063 + t * 0.6) * 0.4;
}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y += wave(wp.xz, uTime);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const SEA_FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform float uNight;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (n.y < 0.0) n = -n;
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  vec3 col = mix(uDeep, uShallow, 0.5 + 0.5 * n.x + 0.3 * n.z);
  col = mix(col, uFoam, clamp(fres * 0.6, 0.0, 1.0));
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(n, H), 0.0), 90.0);
  col += uSunCol * spec * 0.7 * (1.0 - 0.5 * uNight);
  col *= 1.0 - 0.55 * uNight;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export const SEA_CELL = 8;

export function createSea(y = -6, size = 900) {
  const segs = Math.round(size / SEA_CELL);
  const geo = track(new PlaneGeometry(size, size, segs, segs));
  geo.rotateX(-Math.PI / 2);
  const uniforms = UniformsUtils.clone(UniformsLib.fog);
  uniforms.uTime = { value: 0 };
  uniforms.uDeep = { value: new Color(0x2aa3b5) };
  uniforms.uShallow = { value: new Color(0x3fc1c9) };
  uniforms.uFoam = { value: new Color(0x9fece8) };
  uniforms.uSunDir = { value: new Vector3() };
  uniforms.uSunCol = { value: new Color(0xfff0c8) };
  uniforms.uNight = { value: 0 };
  const mat = track(new ShaderMaterial({ uniforms, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, fog: true }));
  const sea = new Mesh(geo, mat);
  sea.position.y = y;
  sea.frustumCulled = false;
  sea.uniforms = uniforms;
  sea.update = (t, x = 0, z = 0) => {
    uniforms.uTime.value = t;
    sea.position.x = Math.round(x / SEA_CELL) * SEA_CELL;
    sea.position.z = Math.round(z / SEA_CELL) * SEA_CELL;
  };
  sea.setLight = (sunDir, sunCol, night) => {
    uniforms.uSunDir.value.copy(sunDir);
    uniforms.uSunCol.value.copy(sunCol);
    uniforms.uNight.value = night;
  };
  sea.group = sea;
  return sea;
}
