// Rendu : relie la simulation (world/run) à la bibliothèque 3D.
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, PlaneGeometry, MeshLambertMaterial, Vector3 } from 'three';
import * as L from '../lib3d/index.js';
import { createDynRes } from '../core/quality.js';
import { on } from '../core/events.js';
import { generateLevel } from './world.js';
import { hashString } from '../core/rng.js';
import { getStats, SHOP } from '../progression/index.js';

const CAP_B = 420, CAP_P = 160, CAP_C = 520, CAP_D = 24;

export function createView(canvas, preset) {
  let q = preset;
  const renderer = new WebGLRenderer({ canvas, antialias: !!q.antialias, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pixelRatio));
  const scene = new Scene();
  const camera = new PerspectiveCamera(62, 1, 0.1, 700);
  const decor = L.createWorldDecor(scene, { night: false, fog: false });
  const street = new Mesh(new PlaneGeometry(400, 400), new MeshLambertMaterial({ color: 0x8a7b86 }));
  street.rotation.x = -Math.PI / 2; street.position.y = 0.01;
  scene.add(street);
  const buildings = L.createBuildingSet(CAP_B); scene.add(buildings.group);
  const props = L.createProps(CAP_P); scene.add(props.group);
  const pickups = L.createPickups(CAP_C, { bonus: 48, stamps: 4 }); scene.add(pickups.group);
  const drones = L.createDroneMesh(CAP_D); scene.add(drones.group);
  const particles = L.createParticles(700); scene.add(particles);
  const marker = L.createMarker(); scene.add(marker);
  const blob = L.createBlobShadow(); scene.add(blob);
  const lopi = L.createLopi(); scene.add(lopi.group); if (lopi.trail) scene.add(lopi.trail);
  const ghost = L.createLopi(); scene.add(ghost.group);
  ghost.group.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.38; o.material.depthWrite = false; } });
  ghost.group.visible = false;
  const dyn = createDynRes(renderer, () => q);
  particles.setDensity && particles.setDensity(q.particles);

  let world = null, worldVersion = -1, coinShown = [], bonusShown = [], stampShown = false;
  let shakeAmt = 0, reduced = false, time = 0, fpsAvg = 60;
  const camPos = new Vector3(0, 16, -8), camLook = new Vector3(0, 12, 10), tmpV = new Vector3(), tmpL = new Vector3();
  const pose = { x: 0, y: 0, z: 0, yaw: Math.PI };
  const gpose = { x: 0, y: 0, z: 0, yaw: Math.PI };
  const ls = { speed: 0, air: false, vy: 0, sliding: false, zipping: false, carried: 0, sprint: 0, outfitColor: null, bagColor: null, trailColor: null };
  const gs = { speed: 10, air: false, vy: 0, sliding: false, zipping: false, carried: 0, sprint: 0, outfitColor: 0xffffff, bagColor: 0xffffff, trailColor: null };
  const pos = { x: 0, y: 0, z: 0 };
  let prox = 0, ghostData = null, ghostT = 0, menuWorld = null, menuZ = 0;

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 75 : 62;
    camera.updateProjectionMatrix();
    L.setParticleViewport(renderer.domElement.height, camera.fov);
  }
  addEventListener('resize', resize);
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  resize();

  // Particules sur événements
  on('player:land', (o) => { if (o && o.fall > 1.2) { pos.x = lopiX(); pos.y = lopiY(); pos.z = lopiZ(); particles.dust(pos, 8); } });
  on('drone:hit', () => { pos.x = lopiX(); pos.y = lopiY() + 1; pos.z = lopiZ(); particles.feathers(pos, 14); });
  on('player:bounce', () => { pos.x = lopiX(); pos.y = lopiY(); pos.z = lopiZ(); particles.dust(pos, 6); });
  on('combo:bank', (o) => { if (o && o.combo >= 4) { pos.x = lopiX(); pos.y = lopiY() + 1.4; pos.z = lopiZ(); particles.sparkle(pos, 6 + o.combo); } });
  let lx = 0, ly = 0, lz = 0;
  function lopiX() { return lx; } function lopiY() { return ly; } function lopiZ() { return lz; }

  function buildWorld(w, opts) {
    world = w; worldVersion = -1;
    decor.setNight && decor.setNight(opts && opts.night ? 1 : 0);
    decor.setFog && decor.setFog(!!(opts && opts.fog));
    syncStatic();
  }
  function syncStatic() {
    const w = world;
    worldVersion = w.version;
    let b = 0;
    for (const r of w.roofs) { if (b >= CAP_B) break; buildings.setBuilding(b++, r.x, (r.z0 + r.z1) / 2, r.w, r.len, r.h, r.color, (r.color + 1) % 4); }
    for (const d of w.decor) { if (b >= CAP_B) break; buildings.setBuilding(b++, d.x, d.z, d.w, d.d, d.h, d.color, d.color % 4); }
    for (let i = b; i < CAP_B; i++) buildings.hide(i);
    buildings.count = b;
    // accessoires (count remis au maximum, puis réduit à l'usage réel : moins de sommets traités)
    props.tanks.count = props.antennas.count = props.chimneys.count = props.awnings.count = props.cables.count = CAP_P;
    props.laundry.count = CAP_P * 4; props.rails.count = 0;
    let ch = 0, aw = 0, ca = 0, la = 0, tk = 0, an = 0;
    for (const c of w.chimneys) if (ch < CAP_P) props.setChimney(ch++, c.x, c.y, c.z, 1, 1.4, 0);
    for (const a of w.awnings) if (aw < CAP_P) props.setAwning(aw++, a.x, a.y, a.z, a.w, a.d, 0, (aw * 3) % 5);
    for (const c of w.cables) {
      if (ca >= CAP_P) break;
      props.setCable(ca, c.x, c.y0, c.z0, c.x, c.y1, c.z1);
      la = props.dressCable(ca, la, c.x, c.y0, c.z0, c.x, c.y1, c.z1, 6) || la;
      ca++;
    }
    for (let k = 0; k < w.roofs.length; k++) {
      const r = w.roofs[k];
      if (k % 2 === 0 && tk < CAP_P) props.setTank(tk++, r.x + r.w / 2 - 1.1, r.h, r.z0 + 1.6, 1, 0);
      if (k % 3 === 1 && an < CAP_P) props.setAntenna(an++, r.x - r.w / 2 + 0.7, r.h, r.z1 - 1.2, 1, 0);
    }
    for (let i = ch; i < CAP_P; i++) props.hideChimney && props.hideChimney(i);
    for (let i = aw; i < CAP_P; i++) props.hideAwning && props.hideAwning(i);
    for (let i = ca; i < CAP_P; i++) props.hideCable && props.hideCable(i);
    for (let i = la; i < CAP_P * 4; i++) props.hideLaundry && props.hideLaundry(i);
    for (let i = tk; i < CAP_P; i++) props.hideTank && props.hideTank(i);
    for (let i = an; i < CAP_P; i++) props.hideAntenna && props.hideAntenna(i);
    props.setWind && props.setWind(w.params.wind || 0.3);
    props.tanks.count = tk; props.antennas.count = an; props.chimneys.count = ch; props.awnings.count = aw; props.cables.count = ca; props.laundry.count = la;
    // pickups
    coinShown.length = 0; bonusShown.length = 0;
    for (let i = 0; i < CAP_C; i++) {
      const c = w.coins[i];
      if (c && !c.taken) { pickups.setCoin(i, c.x, c.y, c.z); coinShown[i] = true; } else { pickups.hideCoin(i); coinShown[i] = false; }
    }
    for (let i = 0; i < 48; i++) {
      const c = w.bonuses[i];
      if (c && !c.taken) { pickups.setBonus(i, c.x, c.y, c.z); bonusShown[i] = true; } else { pickups.hideBonus(i); bonusShown[i] = false; }
    }
    pickups.coins.count = Math.min(CAP_C, w.coins.length);
    for (let i = 1; i < 4; i++) pickups.hideStamp(i);
    if (w.stamp && !w.stamp.taken) { pickups.setStamp(0, w.stamp.x, w.stamp.y, w.stamp.z); stampShown = true; } else { pickups.hideStamp(0); stampShown = false; }
    for (let i = 0; i < CAP_D; i++) drones.setInstance(i, pos, 0, 0, false);
  }

  function setLopi(eq) {
    const col = (id) => { const it = SHOP.find((s) => s.id === id); return it && it.color != null ? it.color : null; };
    ls.outfitColor = col(eq && eq.outfit) ?? L.PALETTE.lilac;
    ls.bagColor = col(eq && eq.bag) ?? L.PALETTE.coral;
    ls.trailColor = eq && eq.trail && eq.trail !== 'trail_none' ? col(eq.trail) ?? 0xffffff : null;
  }
  function setGhost(g) { ghostData = g; ghostT = 0; ghost.group.visible = !!g; }

  function roofUnder(x, z, y) {
    if (!world) return null;
    let best = null;
    for (const r of world.roofs) {
      if (z >= r.z0 && z <= r.z1 && x >= r.x - r.w / 2 && x <= r.x + r.w / 2 && r.h <= y + 0.1) { if (!best || r.h > best.h) best = r; }
    }
    return best;
  }

  function update(st, alpha, dt, live) {
    time += dt;
    if (world !== st.world) buildWorld(st.world, { night: st.world.params.night, fog: st.world.params.fog });
    if (world.version !== worldVersion) syncStatic();
    const x = st.px + (st.x - st.px) * alpha, y = st.py + (st.y - st.py) * alpha, z = st.pz + (st.z - st.pz) * alpha;
    lx = x; ly = y; lz = z;
    pose.x = x; pose.y = y; pose.z = z; pose.yaw = Math.PI - st.vx * 0.04;
    lopi.setPose(pose);
    ls.speed = live ? st.vz : 0; ls.air = st.ground ? false : st.jumps >= 2 ? 2 : true; ls.vy = st.vy;
    ls.sliding = st.slide > 0 || st.dive; ls.zipping = !!st.zip; ls.carried = st.carried; ls.sprint = st.sprinting ? 1 : 0;
    lopi.update(live ? dt : 0, ls);
    lopi.group.visible = !(st.invuln > 0 && ((time * 12) | 0) % 2 === 0);
    // pickups pris
    const cs = world.coins;
    for (let i = 0; i < cs.length && i < CAP_C; i++) if (coinShown[i] && cs[i].taken) { pickups.hideCoin(i); coinShown[i] = false; }
    const bs = world.bonuses;
    for (let i = 0; i < bs.length && i < 48; i++) if (bonusShown[i] && bs[i].taken) { pickups.hideBonus(i); bonusShown[i] = false; }
    if (stampShown && world.stamp && world.stamp.taken) { pickups.hideStamp(0); stampShown = false; pos.x = x; pos.y = y + 1.5; pos.z = z; particles.confetti(pos, 30); }
    // colis éjecté : affiché via le timbre n°1 (objet distinct et lisible)
    if (st.parcel.loose) { pickups.setBonus(47, st.parcel.x, st.parcel.y, st.parcel.z); bonusShown[47] = true; }
    else if (bonusShown[47] && !(bs[47] && !bs[47].taken)) { pickups.hideBonus(47); bonusShown[47] = false; }
    // drones
    const ds = world.drones;
    prox = 0;
    for (let i = 0; i < CAP_D; i++) {
      const d = ds[i];
      if (d && d.active) { const dd = Math.hypot(d.x - x, d.y - y, d.z - z); if (dd < 14) prox = Math.max(prox, 1 - dd / 14); pos.x = d.x; pos.y = d.y; pos.z = d.z; drones.setInstance(i, pos, Math.atan2(x - d.x, z - d.z), time, true, d.boss ? 3 : 1); }
      else drones.setInstance(i, pos, 0, 0, false);
    }
    // ombre et repère d'atterrissage
    const r = roofUnder(x, z, y);
    if (r) { blob.place(x, r.h, z, y - r.h); blob.landing(st.ground ? null : x, r.h, z); } else { blob.hideBlob(); blob.landing(null); }
    // marqueur de livraison
    const stop = world.stops[st.stopIndex];
    if (stop) { marker.setActive(true); marker.setTarget(stop.x, stop.y, stop.z); marker.setArrowVisible && marker.setArrowVisible(false); }
    else marker.setActive(false);
    // fantôme : échantillons toutes les 0,1 s
    if (ghostData && live) {
      ghostT += dt;
      const n = Math.floor(ghostData.length / 3), f = Math.min(n - 1.001, ghostT * 10), i0 = Math.floor(f), t = f - i0;
      const a = i0 * 3, b = a + 3;
      gpose.x = ghostData[a] + (ghostData[b] - ghostData[a]) * t; gpose.y = ghostData[a + 1] + (ghostData[b + 1] - ghostData[a + 1]) * t; gpose.z = ghostData[a + 2] + (ghostData[b + 2] - ghostData[a + 2]) * t;
      ghost.setPose(gpose); ghost.update(dt, gs);
    }
    // caméra
    const sp = st.zip ? 1.1 : 1;
    tmpV.set(x * 0.55, y + 4.4 * sp, z - 8.2);
    tmpL.set(x * 0.8, y + 1.2, z + 9);
    const k = 1 - Math.exp(-dt * 7);
    camPos.lerp(tmpV, k); camLook.lerp(tmpL, k * 1.3);
    camera.position.copy(camPos);
    if (shakeAmt > 0 && !reduced) {
      camera.position.x += (Math.random() - 0.5) * shakeAmt; camera.position.y += (Math.random() - 0.5) * shakeAmt;
      shakeAmt = Math.max(0, shakeAmt - dt * 2.5);
    } else shakeAmt = 0;
    camera.lookAt(camLook);
    const fovT = (camera.aspect < 1 ? 75 : 62) + (st.sprinting && !reduced ? 6 : 0);
    if (Math.abs(camera.fov - fovT) > 0.05) { camera.fov += (fovT - camera.fov) * k; camera.updateProjectionMatrix(); }
    street.position.set(x, 0.01, z + 60);
    common(dt, x, z);
  }

  function common(dt, x, z) {
    decor(time, x, z);
    props.update(time);
    pickups.update(time);
    particles.update(dt);
    marker.update(time);
    blob.update(time);
  }

  function menuScene() {
    if (!menuWorld) menuWorld = generateLevel({ len: 600, gap: 3.2, drones: 0, cables: 3, awnings: 3, bonus: 3, stops: 1, district: 'port', seed: hashString('parcelope:menu') });
    buildWorld(menuWorld, { night: false, fog: false });
    menuZ = 0; ghost.group.visible = false; marker.setActive(false); blob.hideBlob(); blob.landing(null);
    for (let i = 0; i < CAP_D; i++) drones.setInstance(i, pos, 0, 0, false);
  }
  function menuUpdate(dt) {
    time += dt;
    menuZ += dt * 3;
    if (menuZ > 520) menuZ = 0;
    const r = menuWorld.roofs[0];
    pose.x = 2.5; pose.y = r.h; pose.z = 8; pose.yaw = 0.35 + Math.sin(time * 0.3) * 0.15;
    lopi.setPose(pose);
    ls.speed = 0; ls.air = false; ls.sliding = false; ls.zipping = false; ls.carried = 1; ls.sprint = 0;
    lopi.update(dt, ls);
    lopi.group.visible = true;
    const a = 0.55 + Math.sin(time * 0.08) * 0.25;
    const wide = camera.aspect > 1.2;
    camera.position.set(pose.x + Math.sin(a) * 7, r.h + 1.0 + Math.sin(time * 0.2) * 0.2, pose.z - Math.cos(a) * 7);
    camera.lookAt(pose.x + (wide ? 4.2 : 0.6), r.h + (wide ? 0.1 : -1.2), pose.z + 1);
    common(dt, 0, 8);
  }

  let last = performance.now();
  function render() {
    const now = performance.now(), ms = now - last; last = now;
    fpsAvg = fpsAvg * 0.95 + (1000 / Math.max(1, ms)) * 0.05;
    dyn.sample(ms);
    renderer.render(scene, camera);
  }

  return {
    buildWorld, update, menuScene, menuUpdate, render, setLopi, setGhost,
    shake(a) { if (!reduced) shakeAmt = Math.max(shakeAmt, a); },
    burst(kind, o) {
      if (!o) return;
      pos.x = o.x; pos.y = o.y + (kind === 'deliver' ? 1 : 0); pos.z = o.z;
      if (kind === 'deliver') particles.confetti(pos, 50); else if (kind === 'coin') particles.sparkle(pos, 6);
    },
    setQuality(p) { q = p; dyn.reset(); particles.setDensity && particles.setDensity(p.particles); camera.far = Math.max(450, p.drawDist + 250); camera.updateProjectionMatrix(); },
    setReducedMotion(v) { reduced = !!v; },
    info() { const i = renderer.info; return { render: { calls: i.render.calls, triangles: i.render.triangles }, memory: { geometries: i.memory.geometries, textures: i.memory.textures } }; },
    fps() { return fpsAvg; },
    droneProximity() { return prox; },
    stats: getStats,
  };
}
