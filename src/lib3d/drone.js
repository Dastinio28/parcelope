import {
  IcosahedronGeometry, ConeGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, InstancedMesh, MeshLambertMaterial,
  DynamicDrawUsage, Object3D, Matrix4, Group,
} from 'three';
import { PALETTE } from './palette.js';
import { track, bake, P, ZERO_MATRIX } from './util.js';

const HALF = Math.PI / 2;
const RX = 0.55, RY = 0.52;

function bodyGeometry() {
  return bake([
    P(new IcosahedronGeometry(0.5, 0), PALETTE.droneGrey, 0, 0, 0, 0, 0, 0, 1, 0.85, 1.2),
    P(new IcosahedronGeometry(0.38, 0), PALETTE.droneLight, 0, -0.12, -0.05, 0, 0, 0, 0.9, 0.6, 1.1),
    P(new IcosahedronGeometry(0.26, 1), PALETTE.droneGrey, 0, 0.28, -0.5),
    P(new ConeGeometry(0.09, 0.3, 5), PALETTE.beak, 0, 0.25, -0.8, -HALF, 0, 0),
    P(new SphereGeometry(0.075, 8, 6), 0xffffff, -0.15, 0.36, -0.62),
    P(new SphereGeometry(0.075, 8, 6), 0xffffff, 0.15, 0.36, -0.62),
    P(new SphereGeometry(0.04, 6, 5), PALETTE.ink, -0.18, 0.36, -0.68),
    P(new SphereGeometry(0.04, 6, 5), PALETTE.ink, 0.18, 0.36, -0.68),
    P(new ConeGeometry(0.15, 0.42, 4), PALETTE.droneLight, 0, 0, 0.78, HALF, 0, 0, 1, 1, 0.45),
    P(new BoxGeometry(0.62, 0.06, 0.07), 0x6e7480, -0.3, 0.3, 0, 0, 0, 0.28),
    P(new BoxGeometry(0.62, 0.06, 0.07), 0x6e7480, 0.3, 0.3, 0, 0, 0, -0.28),
    P(new CylinderGeometry(0.035, 0.035, 0.16, 6), 0x4a4e57, -RX, 0.44, 0),
    P(new CylinderGeometry(0.035, 0.035, 0.16, 6), 0x4a4e57, RX, 0.44, 0),
  ]);
}

function propGeometry() {
  return bake([
    P(new BoxGeometry(1.0, 0.02, 0.14), 0x4a4e57, 0, 0, 0),
    P(new BoxGeometry(0.14, 0.02, 1.0), 0x4a4e57, 0, 0, 0),
    P(new CylinderGeometry(0.06, 0.06, 0.05, 8), 0xf5f5f5, 0, 0.02, 0),
  ]);
}

export function createDroneMesh(capacity = 12) {
  const mat = track(new MeshLambertMaterial({ vertexColors: true }));
  const body = new InstancedMesh(bodyGeometry(), mat, capacity);
  const props = new InstancedMesh(propGeometry(), mat, capacity * 2);
  body.instanceMatrix.setUsage(DynamicDrawUsage);
  props.instanceMatrix.setUsage(DynamicDrawUsage);
  body.frustumCulled = false;
  props.frustumCulled = false;
  for (let i = 0; i < capacity; i++) body.setMatrixAt(i, ZERO_MATRIX);
  for (let i = 0; i < capacity * 2; i++) props.setMatrixAt(i, ZERO_MATRIX);
  body.instanceMatrix.needsUpdate = true;
  props.instanceMatrix.needsUpdate = true;

  const dummy = new Object3D();
  dummy.rotation.order = 'YXZ';
  const local = new Matrix4();
  const rotor = new Matrix4();
  const group = new Group();
  group.add(body, props);

  return {
    group,
    body,
    props,
    meshes: [body, props],
    capacity,
    setInstance(i, pos, rotY, t, active = true, scale = 1) {
      if (i < 0 || i >= capacity) return;
      if (!active) {
        body.setMatrixAt(i, ZERO_MATRIX);
        props.setMatrixAt(i * 2, ZERO_MATRIX);
        props.setMatrixAt(i * 2 + 1, ZERO_MATRIX);
      } else {
        dummy.position.set(pos.x, pos.y + Math.sin(t * 3 + i * 1.7) * 0.08 * scale, pos.z);
        dummy.rotation.set(Math.sin(t * 2.1 + i) * 0.06, rotY, Math.sin(t * 2.6 + i * 0.7) * 0.1);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        body.setMatrixAt(i, dummy.matrix);
        const spin = t * 38 + i;
        local.makeRotationY(spin);
        local.setPosition(-RX, RY, 0);
        rotor.multiplyMatrices(dummy.matrix, local);
        props.setMatrixAt(i * 2, rotor);
        local.makeRotationY(-spin * 1.07);
        local.setPosition(RX, RY, 0);
        rotor.multiplyMatrices(dummy.matrix, local);
        props.setMatrixAt(i * 2 + 1, rotor);
      }
      body.instanceMatrix.needsUpdate = true;
      props.instanceMatrix.needsUpdate = true;
    },
  };
}
