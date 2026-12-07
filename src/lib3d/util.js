import { BufferGeometry, Float32BufferAttribute, Color, Matrix4, Object3D } from 'three';

const registry = new Set();
export function track(x) { registry.add(x); return x; }
export function untrackAll(fn) {
  for (const x of registry) fn(x);
  registry.clear();
}

const _c = new Color();
export function bake(parts) {
  let total = 0;
  const prepared = [];
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.matrix) g.applyMatrix4(p.matrix);
    prepared.push({ g, color: p.color });
    total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  let o = 0;
  for (const { g, color } of prepared) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    _c.set(color);
    for (let i = 0; i < n; i++) {
      col[(o + i) * 3] = _c.r;
      col[(o + i) * 3 + 1] = _c.g;
      col[(o + i) * 3 + 2] = _c.b;
    }
    o += n;
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new Float32BufferAttribute(col, 3));
  return track(out);
}

const _o = new Object3D();
export function M(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _o.position.set(x, y, z);
  _o.rotation.set(rx, ry, rz);
  _o.scale.set(sx, sy, sz);
  _o.updateMatrix();
  return { geo, matrix: _o.matrix.clone() };
}
export function withColor(part, color) { part.color = color; return part; }
export function P(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
  const part = M(geo, x, y, z, rx, ry, rz, sx, sy, sz);
  part.color = color;
  return part;
}

export const ZERO_MATRIX = new Matrix4().makeScale(0, 0, 0);

export function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
export function damp(cur, target, k, dt) { return cur + (target - cur) * (1 - Math.exp(-k * dt)); }
