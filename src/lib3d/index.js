import { untrackAll } from './util.js';
import { resetLopiCache } from './lopi.js';

export { PALETTE } from './palette.js';
export { createLopi } from './lopi.js';
export { createDroneMesh } from './drone.js';
export { createBuildingSet } from './buildings.js';
export { createProps } from './props.js';
export { createPickups } from './pickups.js';
export { createSky, createSea } from './sky.js';
export { createParticles, setParticleViewport } from './particles.js';
export { createMarker, createBlobShadow } from './marker.js';
export { createWorldDecor } from './decor.js';
export { sharedLight } from './light.js';

export function disposeAll() {
  untrackAll((x) => { if (x && typeof x.dispose === 'function') x.dispose(); });
  resetLopiCache();
}
