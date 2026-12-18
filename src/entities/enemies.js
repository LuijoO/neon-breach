// 6 distinct cyberpunk enemy archetypes with telegraphed attacks and wave spawning
import {
  angleBetween,
  clamp,
  dist,
  resolveCircleRect,
  segmentIntersectsRect,
} from '../core/math.js';
import { ROOM_W, ROOM_H, WALL_T } from '../dungeon/generator.js';

export const ENEMY_SPECS = {
  stalker: {
    name: 'Stalker Drone',
    radius: 14,
    hp: 42,
    speed: 175,
    color: '#ff2a85',
    glow: 'magenta',
    contactDmg: 14,
    credits: 6,
    shape: 'diamond',
  },
  sentinel: {
    name: 'Pulse Sentinel',
    radius: 16,
    hp: 58,
    speed: 112,
    color: '#ff7b00',
    glow: 'orange',
    contactDmg: 12,
    credits: 8,
    shape: 'hex',
  },
  sniper: {
    name: 'Rail Sniper',
    radius: 15,
    hp: 46,
    speed: 95,
    color: '#ff1e56',
    glow: 'red',
    contactDmg: 12,
    credits: 10,
    shape: 'tri',
  },
  turret: {
    name: 'Nova Turret',
    radius: 19,
    hp: 88,
    speed: 0,
    color: '#d946ef',
    glow: 'violet',
    contactDmg: 15,
    credits: 10,
    shape: 'oct',
  },
  swarmer: {
    name: 'Volatile Orb',
    radius: 12,
    hp: 28,
    speed: 210,
    color: '#ffb800',
    glow: 'amber',
    contactDmg: 20,
    credits: 5,
    shape: 'orb',
  },
  enforcer: {
    name: 'Aegis Enforcer',
    radius: 22,
    hp: 135,
    speed: 88,
    color: '#f43f5e',
    glow: 'magenta',
    contactDmg: 18,
    credits: 14,
    shape: 'heavy',
  },
};

export function createEnemy(type, x, y, floor) {
  const spec = ENEMY_SPECS[type] || ENEMY_SPECS.stalker;
  const scale = 1 + (floor - 1) * 0.34;
  return {
    id: Math.random().toString(36).slice(2),
    type,
    isBoss: false,
    name: spec.name,
    shape: spec.shape,
    x,
    y,
    vx: 0,
    vy: 0,
    kbX: 0,
    kbY: 0,
    radius: spec.radius,
    maxHp: Math.round(spec.hp * scale),
    hp: Math.round(spec.hp * scale),
    speed: spec.speed * (1 + (floor - 1) * 0.06),
    color: spec.color,
    glow: spec.glow,
    contactDmg: Math.round(spec.contactDmg * (1 + (floor - 1) * 0.16)),
    credits: spec.credits,
    angle: 0,
    aiTimer: 0.5 + Math.random() * 0.9,
    burstLeft: 0,
    burstTimer: 0,
    telegraph: null, // { type: 'laser'|'lunge', timer, maxTimer, angle, tx, ty }
    hitFlash: 0,
    chillTimer: 0,
    stunTimer: 0,
    orbitalHitCd: 0,
    spawnWarmup: 0.55, // Teleport-in telegraph before acting
  };
}

export function buildWaveSpawns(room, floor, rng, player) {
  const count = 3 + floor * 2 + (room.wave > 0 ? 1 : 0);
  const pool =
    floor === 1
      ? ['stalker', 'stalker', 'sentinel', 'swarmer', 'sniper']
      : floor === 2
      ? ['stalker', 'sentinel', 'sniper', 'turret', 'swarmer', 'enforcer']
      : ['stalker', 'sentinel', 'sniper', 'turret', 'swarmer', 'enforcer', 'enforcer'];

  const spawned = [];
  for (let i = 0; i < count; i++) {
    const type = rng.pick(pool);
    const pos = findSafeSpawn(room, player, rng);
    spawned.push(createEnemy(type, pos.x, pos.y, floor));
  }
  return spawned;
}

function findSafeSpawn(room, player, rng) {
  const pad = WALL_T + 44;
  for (let attempt = 0; attempt < 40; attempt++) {
    const x = rng.range(pad, ROOM_W - pad);
    const y = rng.range(pad, ROOM_H - pad);
    if (dist(x, y, player.x, player.y) < 190) continue;

    let blocked = false;
    for (const o of room.obstacles) {
      if (x > o.x - 28 && x < o.x + o.w + 28 && y > o.y - 28 && y < o.y + o.h + 28) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return { x, y };
  }
  return { x: ROOM_W / 2, y: ROOM_H / 2 };
}

function hasLineOfSight(x1, y1, x2, y2, obstacles) {
  for (const o of obstacles) {
    if (segmentIntersectsRect(x1, y1, x2, y2, o)) return false;
  }
  return true;
}

export function updateEnemy(e, dt, player, room, game) {
  if (e.spawnWarmup > 0) {
    e.spawnWarmup = Math.max(0, e.spawnWarmup - dt);
    return;
  }

  if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
  if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
  if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
  if (e.orbitalHitCd > 0) e.orbitalHitCd = Math.max(0, e.orbitalHitCd - dt);

  // Decay knockback
  const kbDecay = Math.pow(0.84, dt * 60);
  e.kbX *= kbDecay;
  e.kbY *= kbDecay;

  const speedMult = (e.chillTimer > 0 ? 0.62 : 1) * (e.stunTimer > 0 ? 0.1 : 1);
  const toPlayerAng = angleBetween(e.x, e.y, player.x, player.y);
  const d = dist(e.x, e.y, player.x, player.y);

  if (e.stunTimer <= 0) {
    if (e.type === 'stalker') {
      updateStalker(e, dt, toPlayerAng, d, speedMult, game);
    } else if (e.type === 'sentinel') {
      updateSentinel(e, dt, toPlayerAng, d, speedMult, player, room, game);
    } else if (e.type === 'sniper') {
      updateSniper(e, dt, toPlayerAng, d, speedMult, player, room, game);
    } else if (e.type === 'turret') {
      updateTurret(e, dt, toPlayerAng, speedMult, game);
    } else if (e.type === 'swarmer') {
      e.angle = toPlayerAng;
      const rush = d < 180 ? 1.25 : 1;
      e.vx = Math.cos(toPlayerAng) * e.speed * rush * speedMult;
      e.vy = Math.sin(toPlayerAng) * e.speed * rush * speedMult;
    } else if (e.type === 'enforcer') {
      updateEnforcer(e, dt, toPlayerAng, d, speedMult, game);
    }
  } else {
    e.vx *= 0.85;
    e.vy *= 0.85;
  }

  e.x += (e.vx + e.kbX) * dt;
  e.y += (e.vy + e.kbY) * dt;

  // Room wall bounds
  const pad = WALL_T + e.radius;
  e.x = clamp(e.x, pad, ROOM_W - pad);
  e.y = clamp(e.y, pad, ROOM_H - pad);

  // Obstacles collision
  for (const obs of room.obstacles) {
    resolveCircleRect(e, obs);
  }
}

function updateStalker(e, dt, ang, d, speedMult, game) {
  if (e.telegraph && e.telegraph.type === 'lunge') {
    e.telegraph.timer -= dt;
    e.vx *= 0.82;
    e.vy *= 0.82;
    if (e.telegraph.timer <= 0) {
      const a = e.telegraph.angle;
      e.kbX += Math.cos(a) * 520;
      e.kbY += Math.sin(a) * 520;
      e.telegraph = null;
      e.aiTimer = 1.65;
      game.fx.spawnBurst(e.x, e.y, 6, { color: '#ff2a85', glow: 'magenta', speedMax: 160 });
    }
    return;
  }

  e.angle = ang;
  e.vx = Math.cos(ang) * e.speed * speedMult;
  e.vy = Math.sin(ang) * e.speed * speedMult;
  e.aiTimer -= dt;
  if (e.aiTimer <= 0 && d < 230) {
    e.telegraph = { type: 'lunge', timer: 0.36, maxTimer: 0.36, angle: ang };
  }
}

function updateSentinel(e, dt, ang, d, speedMult, player, room, game) {
  e.angle = ang;
  // Maintain mid-range strafe
  let moveAng = ang;
  let spd = e.speed;
  if (d < 190) {
    moveAng = ang + Math.PI;
  } else if (d < 340) {
    moveAng = ang + Math.PI * 0.5;
    spd *= 0.72;
  }
  e.vx = Math.cos(moveAng) * spd * speedMult;
  e.vy = Math.sin(moveAng) * spd * speedMult;

  if (e.burstLeft > 0) {
    e.burstTimer -= dt;
    if (e.burstTimer <= 0) {
      e.burstLeft -= 1;
      e.burstTimer = 0.14;
      const spread = (Math.random() - 0.5) * 0.1;
      game.spawnProjectile({
        owner: 'enemy',
        x: e.x + Math.cos(ang) * 16,
        y: e.y + Math.sin(ang) * 16,
        vx: Math.cos(ang + spread) * 340,
        vy: Math.sin(ang + spread) * 340,
        radius: 5.5,
        damage: 12,
        color: '#ff7b00',
        glow: 'orange',
        rangeLeft: 640,
      });
    }
    return;
  }

  e.aiTimer -= dt;
  if (e.aiTimer <= 0 && hasLineOfSight(e.x, e.y, player.x, player.y, room.obstacles)) {
    e.burstLeft = 3;
    e.burstTimer = 0;
    e.aiTimer = 2.0;
  }
}

function updateSniper(e, dt, ang, d, speedMult, player, room, game) {
  if (e.telegraph && e.telegraph.type === 'laser') {
    e.vx *= 0.78;
    e.vy *= 0.78;
    e.telegraph.timer -= dt;
    // Track slowly early, lock-in during final 0.25s so player can dodge!
    if (e.telegraph.timer > 0.25) {
      e.telegraph.angle = ang;
      e.angle = ang;
    }
    if (e.telegraph.timer <= 0) {
      const a = e.telegraph.angle;
      e.telegraph = null;
      e.aiTimer = 2.5;
      game.spawnProjectile({
        owner: 'enemy',
        x: e.x + Math.cos(a) * 18,
        y: e.y + Math.sin(a) * 18,
        vx: Math.cos(a) * 760,
        vy: Math.sin(a) * 760,
        radius: 5,
        damage: 18,
        color: '#ff1e56',
        glow: 'red',
        rangeLeft: 950,
      });
      game.fx.spawnBurst(e.x, e.y, 7, { color: '#ff1e56', glow: 'red', angle: a, spread: 0.4 });
    }
    return;
  }

  e.angle = ang;
  const moveAng = d < 280 ? ang + Math.PI : ang;
  e.vx = Math.cos(moveAng) * e.speed * speedMult;
  e.vy = Math.sin(moveAng) * e.speed * speedMult;

  e.aiTimer -= dt;
  if (e.aiTimer <= 0 && hasLineOfSight(e.x, e.y, player.x, player.y, room.obstacles)) {
    e.telegraph = { type: 'laser', timer: 0.92, maxTimer: 0.92, angle: ang };
  }
}

function updateTurret(e, dt, ang, speedMult, game) {
  e.vx = 0;
  e.vy = 0;
  e.angle += dt * 1.15 * speedMult;
  e.aiTimer -= dt;
  if (e.aiTimer <= 0) {
    e.aiTimer = 1.65;
    const petals = 8;
    for (let i = 0; i < petals; i++) {
      const a = e.angle + (i * Math.PI * 2) / petals;
      game.spawnProjectile({
        owner: 'enemy',
        x: e.x + Math.cos(a) * 18,
        y: e.y + Math.sin(a) * 18,
        vx: Math.cos(a) * 255,
        vy: Math.sin(a) * 255,
        radius: 5.5,
        damage: 13,
        color: '#d946ef',
        glow: 'violet',
        rangeLeft: 660,
      });
    }
  }
}

function updateEnforcer(e, dt, ang, d, speedMult, game) {
  e.angle = ang;
  e.vx = Math.cos(ang) * e.speed * speedMult;
  e.vy = Math.sin(ang) * e.speed * speedMult;

  e.aiTimer -= dt;
  if (e.aiTimer <= 0 && d < 420) {
    e.aiTimer = 2.25;
    const count = 5;
    for (let i = 0; i < count; i++) {
      const offset = (i / (count - 1) - 0.5) * 0.65;
      const a = ang + offset;
      game.spawnProjectile({
        owner: 'enemy',
        x: e.x + Math.cos(a) * 22,
        y: e.y + Math.sin(a) * 22,
        vx: Math.cos(a) * 310,
        vy: Math.sin(a) * 310,
        radius: 6,
        damage: 14,
        color: '#ff2a85',
        glow: 'magenta',
        rangeLeft: 560,
      });
    }
  }
}
