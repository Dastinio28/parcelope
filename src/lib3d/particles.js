import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Color, DynamicDrawUsage } from 'three';
import { PALETTE } from './palette.js';
import { track } from './util.js';

const scaleUniform = { value: 600 };

export function setParticleViewport(heightPx, fovDeg = 60) {
  scaleUniform.value = (heightPx * 0.5) / Math.tan((fovDeg * Math.PI) / 360);
}

const VERT = /* glsl */`
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(aSize * uScale / max(-mv.z, 0.1), 0.0);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
  float a = smoothstep(1.0, 0.55, d) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}
`;

export class PointPool {
  constructor(max) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size0 = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.shrink = new Float32Array(max);
    this.alive = 0;
    this.cursor = 0;
    this.dirty = false;
    const geo = new BufferGeometry();
    this.aPos = new Float32BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage);
    this.aCol = new Float32BufferAttribute(new Float32Array(max * 3), 3).setUsage(DynamicDrawUsage);
    this.aSize = new Float32BufferAttribute(new Float32Array(max), 1).setUsage(DynamicDrawUsage);
    this.aAlpha = new Float32BufferAttribute(new Float32Array(max), 1).setUsage(DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('aColor', this.aCol);
    geo.setAttribute('aSize', this.aSize);
    geo.setAttribute('aAlpha', this.aAlpha);
    track(geo);
    const mat = track(new ShaderMaterial({
      uniforms: { uScale: scaleUniform },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
    }));
    this.points = new Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  spawn(px, py, pz, vx, vy, vz, life, size, r, g, b, grav, drag) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.max;
    if (this.life[i] <= 0) this.alive++;
    const k = i * 3;
    this.pos[k] = px; this.pos[k + 1] = py; this.pos[k + 2] = pz;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size0[i] = size;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.aCol.array[k] = r; this.aCol.array[k + 1] = g; this.aCol.array[k + 2] = b;
    this.aAlpha.array[i] = 1;
    this.aSize.array[i] = size;
    this.dirty = true;
  }

  update(dt) {
    if (this.alive === 0 && !this.dirty) return;
    const { pos, vel, life, maxLife, size0, grav, drag } = this;
    const sz = this.aSize.array, al = this.aAlpha.array;
    const n = this.max;
    for (let i = 0; i < n; i++) {
      const l = life[i];
      if (l <= 0) continue;
      const nl = l - dt;
      const k = i * 3;
      if (nl <= 0) {
        life[i] = 0;
        sz[i] = 0;
        al[i] = 0;
        pos[k + 1] = -9999;
        this.alive--;
        continue;
      }
      life[i] = nl;
      const damp = Math.max(0, 1 - drag[i] * dt);
      vel[k] *= damp;
      vel[k + 1] = vel[k + 1] * damp + grav[i] * dt;
      vel[k + 2] *= damp;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      const f = nl / maxLife[i];
      al[i] = f < 0.35 ? f / 0.35 : 1;
      sz[i] = size0[i] * (0.4 + 0.6 * f);
    }
    this.aPos.needsUpdate = true;
    this.aSize.needsUpdate = true;
    this.aAlpha.needsUpdate = true;
    this.aCol.needsUpdate = this.dirty;
    this.dirty = false;
  }
}

const _c = new Color();
const CONF = PALETTE.confetti;
const FEATHER = [0xd3d9df, 0xffffff, 0x9aa3ad];

export function createParticles(max = 512) {
  const pool = new PointPool(max);
  const out = pool.points;
  let density = 1;

  function colorOf(color, i) {
    if (Array.isArray(color)) _c.set(color[i % color.length]);
    else _c.set(color == null ? 0xffffff : color);
  }

  function burst(pos, color, n = 12, speed = 4, kind = 'puff') {
    const count = Math.max(1, Math.round(n * density));
    const px = pos.x, py = pos.y, pz = pos.z;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.2832;
      const u = Math.random() * 2 - 1;
      const s = Math.sqrt(1 - u * u);
      const sp = speed * (0.5 + Math.random() * 0.7);
      let vx = Math.cos(a) * s * sp, vy = u * sp, vz = Math.sin(a) * s * sp;
      let life = 0.7, size = 0.3, grav = -3, drag = 1.5;
      if (kind === 'dust') {
        vy = Math.abs(vy) * 0.35 + 0.4;
        vx *= 0.9; vz *= 0.9;
        life = 0.45 + Math.random() * 0.3; size = 0.42; grav = -0.5; drag = 3.2;
      } else if (kind === 'coin') {
        life = 0.4 + Math.random() * 0.3; size = 0.2; grav = -9; drag = 0.8;
        vy = Math.abs(vy) + 1.5;
      } else if (kind === 'confetti') {
        vy = Math.abs(vy) * 1.1 + 3;
        life = 1.5 + Math.random() * 1.0; size = 0.22; grav = -6; drag = 1.1;
      } else if (kind === 'feather') {
        vy = vy * 0.6 + 1;
        life = 1.1 + Math.random() * 0.7; size = 0.32; grav = -1.4; drag = 2.2;
      }
      colorOf(color, i);
      pool.spawn(px, py, pz, vx, vy, vz, life, size, _c.r, _c.g, _c.b, grav, drag);
    }
  }

  out.burst = burst;
  out.dust = (pos, n = 10) => burst(pos, PALETTE.cream, n, 2.6, 'dust');
  out.sparkle = (pos, n = 10) => burst(pos, PALETTE.gold, n, 4, 'coin');
  out.confetti = (pos, n = 40) => burst(pos, CONF, n, 6, 'confetti');
  out.feathers = (pos, n = 10) => burst(pos, FEATHER, n, 3, 'feather');
  out.update = (dt) => pool.update(dt);
  out.setDensity = (f) => { density = Math.max(0, Math.min(1, f)); };
  out.resize = setParticleViewport;
  out.group = out;
  return out;
}
