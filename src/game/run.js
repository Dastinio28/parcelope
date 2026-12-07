// Simulation d'une course : joueur, collisions, drones, chrono, score (logique pure).
import { PHYS, extendEndless } from './world.js';
import { emit } from '../core/events.js';

export function createRun(world, opts) {
  const p = world.params;
  const st = {
    world, mode: opts.mode, levelId: opts.levelId || 0, seed: p.seed, modifier: opts.modifier || null,
    stats: opts.stats || { jumpMul: 1, slideMul: 1, magnet: 0, sprintMul: 1, weightPenaltyMul: 1 },
    time: opts.time, timeMax: opts.time, elapsed: 0, over: false, success: false,
    score: 0, coins: 0, bonusDelivered: 0, stamp: false, bestCombo: 0, nearMisses: 0, falls: 0, edges: 0,
    stopIndex: 0, delivered: 0, lowWarned: false, test: !!opts.test,
    gentle: !!opts.gentle, holdClock: !!opts.holdClock, firstJump: false,
    gravMul: p.lowgrav ? 0.72 : 1, wind: p.wind || 0, windT: 0,
    // joueur
    x: 0, y: 12, z: 2, px: 0, py: 12, pz: 2, vx: 0, vy: 0, vz: PHYS.run * 0.6,
    ground: true, coyote: 0, buf: 0, jumps: 0, cut: false, slide: 0, dive: false,
    zip: null, zipT: 0, sprint: 1, sprinting: false, carried: 0, invuln: 0, stun: 0,
    air: 0, airTime: 0, combo: 0, safeX: 0, safeY: 12, safeZ: 2, roof: null,
    parcel: { loose: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0 },
    speedBonus: 0, distance: 0, startedAt: opts.now || 0,
    big: 0, toast: null,
  };
  return st;
}

const tmp = { found: null };
function roofAt(w, x, z, pad) {
  const rs = w.roofs;
  for (let i = 0; i < rs.length; i++) {
    const r = rs[i];
    if (z >= r.z0 - pad && z <= r.z1 + pad && x >= r.x - r.w / 2 - pad && x <= r.x + r.w / 2 + pad) return r;
  }
  return null;
}
function cableY(c, z) {
  const t = (z - c.z0) / (c.z1 - c.z0);
  return c.y0 + (c.y1 - c.y0) * t - c.sag * 4 * t * (1 - t);
}

export function stepRun(st, inp, dt) {
  if (st.over) return;
  const w = st.world, S = st.stats;
  st.elapsed += dt;
  st.px = st.x; st.py = st.y; st.pz = st.z;
  if (st.mode === 'endless') extendEndless(w, st.z);

  // Chrono (gelé avant le premier saut d'une toute première livraison)
  if (inp.pressedJump || inp.jumpHeld || !st.ground || st.elapsed > 8) st.firstJump = true;
  if (!st.holdClock || st.firstJump) st.time -= dt;
  if (!st.lowWarned && st.time < 10) { st.lowWarned = true; emit('timer:low', { left: st.time }); }
  if (st.time <= 0) { st.time = 0; return finish(st, false); }

  // Entrées
  if (inp.pressedJump) st.buf = PHYS.buffer; else st.buf = Math.max(0, st.buf - dt);
  if (inp.pressedLighten && st.carried > 0) { emit('bonus:drop', { count: st.carried }); st.carried = 0; }
  const weight = 1 - 0.06 * st.carried * S.weightPenaltyMul;

  // Sprint (jauge)
  const wantSprint = inp.sprint && st.sprint > 0.05 && st.stun <= 0;
  if (wantSprint !== st.sprinting) { st.sprinting = wantSprint; emit('player:sprint', { on: wantSprint }); }
  st.sprint = Math.min(1, Math.max(0, st.sprint + (st.sprinting ? -0.35 : 0.18) * dt));

  // Vitesse avant
  const base = PHYS.run * (1 + st.speedBonus) * (st.sprinting ? PHYS.sprintMul * S.sprintMul : 1);
  const target = st.stun > 0 ? 2.5 : st.slide > 0 ? base * 1.12 : base;
  st.vz += (target - st.vz) * Math.min(1, dt * (st.stun > 0 ? 10 : 3.5));
  st.stun = Math.max(0, st.stun - dt);
  st.invuln = Math.max(0, st.invuln - dt);

  // Latéral + vent
  st.windT += dt;
  const windF = st.wind ? st.wind * Math.sin(st.windT * 0.6) : 0;
  const ctrl = st.ground ? 1 : 0.8;
  st.vx += (inp.moveX * 7.5 - st.vx) * Math.min(1, dt * 10 * ctrl);
  st.vx += windF * dt * 4;

  if (st.zip) {
    // Tyrolienne
    const c = st.zip;
    st.z += PHYS.zipSpeed * dt;
    st.x += (c.x - st.x) * Math.min(1, dt * 12);
    st.y = cableY(c, Math.min(st.z, c.z1)) - 1.25;
    st.vy = 0; st.vx = 0;
    if (st.buf > 0 || st.z >= c.z1) {
      st.zip = null; st.vy = st.buf > 0 ? PHYS.doubleV * weight : 4; st.buf = 0; st.jumps = 1; st.cut = true;
      st.vz = Math.max(st.vz, PHYS.zipSpeed * 0.85);
      emit('player:unzip');
    }
  } else {
    // Saut
    if (st.buf > 0) {
      if (st.ground || st.coyote > 0) {
        st.vy = PHYS.jumpV * S.jumpMul * weight; st.ground = false; st.coyote = 0; st.jumps = 1; st.buf = 0; st.cut = false; st.slide = 0;
        st.combo++; emit('player:jump', { double: false, combo: st.combo });
      } else if (st.jumps < 2) {
        st.vy = PHYS.doubleV * S.jumpMul * weight; st.jumps = 2; st.buf = 0; st.cut = false; st.dive = false;
        st.combo++; emit('player:jump', { double: true, combo: st.combo });
      }
    }
    // Saut variable : relâcher coupe la montée
    if (!st.ground && !inp.jumpHeld && st.vy > 3 && !st.cut && st.jumps === 1) { st.vy *= 0.6; st.cut = true; }
    // Glissade / plongeon
    if (inp.pressedSlide) {
      if (st.ground) { st.slide = 0.6 * S.slideMul * (1 - 0.1 * st.carried); emit('player:slide'); }
      else if (!st.dive) { st.dive = true; st.vy = Math.min(st.vy, -14); emit('player:slide'); }
    }
    st.slide = Math.max(0, st.slide - dt);
    // Gravité
    st.vy -= PHYS.g * st.gravMul * dt;
    if (st.vy < -40) st.vy = -40;
    st.x += st.vx * dt; st.y += st.vy * dt; st.z += st.vz * dt;
  }
  if (st.x > PHYS.laneMax) { st.x = PHYS.laneMax; st.vx = 0; }
  if (st.x < -PHYS.laneMax) { st.x = -PHYS.laneMax; st.vx = 0; }

  // Collisions toits
  const R = PHYS.radius;
  if (!st.zip) {
    const wasGround = st.ground;
    const r = roofAt(w, st.x, st.z, 0);
    if (r && st.vy <= 0 && st.py >= r.h - 0.05 - (st.vz * dt) * 0 && st.y <= r.h) {
      if (!wasGround) land(st, r);
      st.y = r.h; st.vy = 0; st.ground = true; st.roof = r; st.dive = false;
    } else if (r && st.y < r.h - 0.35) {
      // contre une façade : si on arrive par l'avant, blocage
      if (st.pz < r.z0) { st.z = r.z0 - R; st.vz = 0; st.stun = Math.max(st.stun, 0.25); }
      else if (st.px < r.x - r.w / 2) st.x = r.x - r.w / 2 - R;
      else if (st.px > r.x + r.w / 2) st.x = r.x + r.w / 2 + R;
    } else if (wasGround && (!r || st.y > r.h + 0.05)) {
      st.ground = false; st.coyote = PHYS.coyote; st.jumps = 0;
    }
    if (!st.ground) { st.coyote = Math.max(0, st.coyote - dt); st.airTime += dt; }
    // Cheminées
    const ch = w.chimneys;
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i];
      if (c.hit > 0) { c.hit -= dt; continue; }
      if (Math.abs(c.z - st.z) < 0.75 && Math.abs(c.x - st.x) < 0.8 && st.y < c.y + 1.4 && st.y > c.y - 0.5) {
        c.hit = 1; st.stun = 0.45; st.vz = -2; st.combo = 0;
        emit('player:bonk');
      }
    }
    // Stores-trampolines
    const aw = w.awnings;
    for (let i = 0; i < aw.length; i++) {
      const a = aw[i];
      if (st.vy <= 0.5 && Math.abs(a.z - st.z) < a.d / 2 + 0.2 && Math.abs(a.x - st.x) < a.w / 2 + 0.2 && st.y <= a.y + 0.6 && st.y >= a.y - 0.2) {
        st.vy = PHYS.bounceV * weight; st.ground = false; st.jumps = 1; st.cut = true; st.y = a.y + 0.61; st.combo++;
        emit('player:bounce', { combo: st.combo });
      }
    }
    // Câbles
    if (!st.ground) {
      const cs = w.cables;
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        if (st.z < c.z0 || st.z > c.z1 - 3.5 || Math.abs(st.x - c.x) > 1.8) continue;
        const cy = cableY(c, st.z) - 1.25;
        if (st.y > cy - 1.4 && st.y < cy + 1.6 && st.vy < 6) {
          st.zip = c; st.combo++; st.jumps = 1; emit('player:zip'); break;
        }
      }
    }
  }

  // Chute dans une ruelle
  if (st.y < 1.5) {
    st.falls++; if (!st.gentle) st.time = Math.max(0.01, st.time - 3); st.combo = 0; st.zip = null;
    st.x = st.safeX; st.y = st.safeY + 0.01; st.z = st.safeZ; st.vx = 0; st.vy = 0; st.vz = PHYS.run * 0.5;
    st.ground = true; st.invuln = 1; st.carried = Math.max(0, st.carried - 1);
    st.px = st.x; st.py = st.y; st.pz = st.z;
    if (st.parcel.loose) st.parcel.loose = false;
    emit('player:fall', { gentle: st.gentle });
  }

  pickups(st, w);
  drones(st, w, dt);
  parcel(st, dt);
  deliveries(st, w);
  st.distance = Math.max(st.distance, st.z);
}

function land(st, r) {
  const edgeDist = Math.min(r.z1 - st.z, st.x - (r.x - r.w / 2), r.x + r.w / 2 - st.x);
  const edge = st.airTime > 0.3 && edgeDist < 0.6;
  if (edge) { st.score += 40; st.edges++; st.toast = 'edge'; }
  const fall = st.py - r.h;
  emit('player:land', { combo: st.combo, edge, fall });
  if (st.combo >= 2) {
    const pts = st.combo * 25;
    st.score += pts;
    if (st.combo > st.bestCombo) st.bestCombo = st.combo;
    emit('combo:bank', { combo: st.combo, points: pts });
    if (st.combo >= 5) emit('fx:big', { kind: 'combo' });
  } else if (st.combo > st.bestCombo) st.bestCombo = st.combo;
  st.combo = 0; st.airTime = 0; st.jumps = 0;
  // point de reprise : sur le toit, un peu en avant, à l'intérieur
  st.safeX = Math.max(r.x - r.w / 2 + 0.8, Math.min(r.x + r.w / 2 - 0.8, st.x));
  st.safeZ = Math.min(r.z1 - 1, Math.max(r.z0 + 0.5, st.z));
  st.safeY = r.h;
}

function pickups(st, w) {
  const mag = st.stats.magnet ? 3.2 : 1.1;
  const cs = w.coins;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    if (c.taken || Math.abs(c.z - st.z) > mag) continue;
    const dx = c.x - st.x, dy = c.y - (st.y + 0.9), dz = c.z - st.z;
    if (dx * dx + dy * dy + dz * dz < mag * mag) {
      c.taken = true; st.coins++; st.score += 10;
      emit('pickup:coin', { total: st.coins, x: c.x, y: c.y, z: c.z });
    }
  }
  const bs = w.bonuses;
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i];
    if (b.taken || st.carried >= 3 || Math.abs(b.z - st.z) > 1.3) continue;
    const dx = b.x - st.x, dy = b.y - (st.y + 0.9);
    if (dx * dx + dy * dy < 1.8) { b.taken = true; st.carried++; emit('pickup:bonus', { carried: st.carried }); }
  }
  const s = w.stamp;
  if (s && !s.taken && Math.abs(s.z - st.z) < 1.3) {
    const dx = s.x - st.x, dy = s.y - (st.y + 0.9);
    if (dx * dx + dy * dy < 2) { s.taken = true; st.stamp = true; st.score += 300; emit('pickup:stamp', { levelId: st.levelId }); }
  }
}

function drones(st, w, dt) {
  const ds = w.drones;
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i];
    if (!d.active) continue;
    d.t += dt; d.hitCd = Math.max(0, d.hitCd - dt); d.near = Math.max(0, d.near - dt);
    if (d.boss) {
      // Grand Pigeon : suit au-dessus, pique toutes les ~4 s
      const tx = st.x, tz = st.z + 6, ty = st.y + 6;
      if (d.state === 0) {
        d.x += (tx - d.x) * Math.min(1, dt * 1.5); d.z += (tz - d.z) * Math.min(1, dt * 2); d.y += (ty - d.y) * Math.min(1, dt * 2);
        if (d.t > 4) { d.state = 1; d.t = 0; d.vx = (st.x - d.x) * 1.2; d.vz = st.vz + (st.z + st.vz * 0.7 - d.z) * 1.2; d.vy = -12; }
      } else {
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy += 14 * dt;
        if (d.t > 1.4) { d.state = 0; d.t = 0; }
      }
    } else {
      const ahead = d.homeZ - st.z;
      if (d.state === 0) {
        d.x = d.homeX + Math.sin(d.t * 1.2 * d.speed + d.phase) * 2.5;
        d.y = d.homeY + Math.sin(d.t * 2.1 + d.phase) * 0.4;
        d.z = d.homeZ + Math.cos(d.t * 0.8 + d.phase) * 1.5;
        if (ahead < 13 && ahead > 4) {
          d.state = 1; d.t = 0;
          const tt = 0.75 / d.speed;
          const px = st.x + st.vx * tt * 0.5, pz = st.z + st.vz * tt, py = (st.roof ? st.roof.h : st.y) + 0.9;
          d.vx = (px - d.x) / tt; d.vz = (pz - d.z) / tt; d.vy = (py - d.y) / tt;
        }
      } else if (d.state === 1) {
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.t > 0.75 / d.speed) { d.state = 2; d.t = 0; }
      } else {
        d.y += 6 * dt; d.z += 2 * dt;
        if (d.t > 1.2) { d.state = 3; }
      }
      if (d.state === 3) { d.y += 4 * dt; if (d.y > d.homeY + 12) d.active = false; }
    }
    // contact
    const dx = d.x - st.x, dy = d.y - (st.y + (st.slide > 0 ? 0.4 : 0.9)), dz = d.z - st.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const hitR = d.boss ? 2.2 : 1.15;
    if (d2 < hitR * hitR && st.invuln <= 0 && d.hitCd <= 0 && !st.parcel.loose) {
      d.hitCd = 2; st.invuln = 1.2; st.combo = 0;
      const pc = st.parcel;
      pc.loose = true; pc.x = st.x; pc.y = st.y + 1.2; pc.z = st.z; pc.vx = -st.vx * 0.2; pc.vy = 9; pc.vz = st.vz + 1.5; pc.t = 2;
      emit('drone:hit');
    } else if (d2 < 2.6 * 2.6 && d2 > hitR * hitR && d.near <= 0 && d.state === 1 && d.hitCd <= 0) {
      d.near = 3; st.nearMisses++; st.score += 50; st.combo++; st.toast = 'near';
      emit('drone:near');
    }
  }
}

function parcel(st, dt) {
  const pc = st.parcel;
  if (!pc.loose) return;
  pc.t -= dt;
  pc.vy -= 18 * dt;
  pc.x += pc.vx * dt; pc.y += pc.vy * dt; pc.z += pc.vz * dt;
  const floor = (st.roof ? st.roof.h : 0) + 0.3;
  if (pc.y < floor && pc.vy < 0) { pc.y = floor; pc.vy = 0; pc.vz *= 0.9; }
  const dx = pc.x - st.x, dy = pc.y - (st.y + 0.9), dz = pc.z - st.z;
  if (pc.t < 1.8 && dx * dx + dy * dy + dz * dz < 2.2) {
    pc.loose = false; st.score += 100; emit('parcel:catch'); emit('fx:big', { kind: 'catch' });
  } else if (pc.t <= 0) {
    pc.loose = false; st.time = Math.max(0.01, st.time - 3); emit('parcel:lost');
  }
}

function deliveries(st, w) {
  const s = w.stops[st.stopIndex];
  if (!s || st.parcel.loose) return;
  if (st.z >= s.z - 0.5 && st.ground && st.roof === s.roof) {
    st.stopIndex++; st.delivered++;
    st.bonusDelivered += st.carried; st.score += st.carried * 150; st.carried = 0;
    const total = st.mode === 'endless' ? 0 : w.stops.length;
    emit('deliver', { index: st.delivered, total, x: s.x, y: s.y, z: s.z });
    if (st.mode === 'endless') {
      st.time = Math.min(st.time + 12, 60); st.speedBonus = Math.min(0.45, st.speedBonus + 0.04); st.lowWarned = false;
      s.done = true;
    } else if (st.stopIndex >= w.stops.length) {
      finish(st, true);
    }
  }
}

function finish(st, success) {
  st.over = true; st.success = success;
  if (success) st.score += Math.round(st.time * 20);
}

export function runResult(st, level, now) {
  let stars = 0, almost = false;
  if (st.mode === 'endless') {
    stars = st.delivered >= 8 ? 3 : st.delivered >= 4 ? 2 : st.delivered >= 1 ? 1 : 0;
  } else if (st.success) {
    stars = 1;
    if (level && st.time >= level.s2) stars = 2;
    if (level && st.time >= level.s3) stars = 3;
  } else {
    const total = st.world.stops.length ? st.world.stops[st.world.stops.length - 1].z : st.world.end;
    almost = st.z >= total * 0.85;
  }
  return {
    mode: st.mode, levelId: st.levelId, seed: st.seed, modifier: st.modifier, success: st.success,
    timeLeft: Math.round(st.time * 100) / 100, timeUsed: Math.round(st.elapsed * 100) / 100, distance: Math.round(st.distance),
    coins: st.coins, bonusDelivered: st.bonusDelivered, stamp: st.stamp, bestCombo: st.bestCombo, nearMisses: st.nearMisses,
    gentle: st.gentle, falls: st.falls, edges: st.edges, delivered: st.delivered, score: Math.round(st.score), stars, almost,
    startedAt: st.startedAt, durationMs: Math.round(st.elapsed * 1000), test: st.test,
  };
}
