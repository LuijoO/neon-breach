// 3 unique multi-phase Sector Bosses with telegraphed bullet-hell & dash-slam state machines
import { angleBetween, clamp, resolveCircleRect } from '../core/math.js';
import { ROOM_W, ROOM_H, WALL_T } from '../dungeon/generator.js';
import { createEnemy } from './enemies.js';

const BOSS_DEFS = [
  {
    id: 'warden',
    name: 'WARDEN-09 // AEGIS CORE',
    hp: 620,
    radius: 36,
    color: '#ff2a85',
    glow: 'magenta',
    speed: 120,
  },
  {
    id: 'hydra',
    name: 'VIPER-X // PHANTOM HYDRA',
    hp: 880,
    radius: 34,
    color: '#ff7b00',
    glow: 'orange',
    speed: 155,
  },
  {
    id: 'overmind',
    name: 'OVERMIND // NEXUS PRIME',
    hp: 1180,
    radius: 40,
    color: '#d946ef',
    glow: 'violet',
    speed: 135,
  },
];

export function createBoss(floor) {
  const idx = (floor - 1) % BOSS_DEFS.length;
  const def = BOSS_DEFS[idx];
  const loopScale = floor > 3 ? 1 + (floor - 3) * 0.45 : 1;
  const maxHp = Math.round(def.hp * loopScale);

  return {
    id: `boss_${def.id}_${floor}`,
    type: def.id,
    isBoss: true,
    name: floor > 3 ? `${def.name} [MK.${floor - 2}]` : def.name,
    shape: 'boss',
    x: ROOM_W / 2,
    y: ROOM_H / 2,
    vx: 0,
    vy: 0,
    kbX: 0,
    kbY: 0,
    radius: def.radius,
    maxHp,
    hp: maxHp,
    speed: def.speed,
    color: def.color,
    glow: def.glow,
    contactDmg: 22,
    credits: 50 + floor * 18,
    shards: 18 + floor * 8,
    angle: 0,
    spinAngle: 0,
    phase: 1,
    state: 'idle',
    stateTimer: 1.0,
    subTimer: 0,
    attackIndex: 0,
    telegraph: null,
    hitFlash: 0,
    chillTimer: 0,
    stunTimer: 0,
    orbitalHitCd: 0,
    spawnWarmup: 0.85,
  };
}

export function updateBoss(b, dt, player, room, game) {
  if (b.spawnWarmup > 0) {
    b.spawnWarmup = Math.max(0, b.spawnWarmup - dt);
    return;
  }

  if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
  if (b.chillTimer > 0) b.chillTimer = Math.max(0, b.chillTimer - dt);
  if (b.orbitalHitCd > 0) b.orbitalHitCd = Math.max(0, b.orbitalHitCd - dt);

  // Trigger Phase 2 overdrive at 50% HP!
  if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
    b.phase = 2;
    b.state = 'idle';
    b.stateTimer = 0.7;
    b.telegraph = null;
    game.audio.playBossPhase();
    game.camera.addTrauma(0.65);
    game.fx.spawnShockwave(b.x, b.y, 260, b.color, 0.45, 5);
    game.fx.spawnBurst(b.x, b.y, 32, { color: b.color, glow: b.glow, speedMax: 340 });
    game.showToast(`⚠ ${b.name} — FASE II: SOBRECARGA`, 2.6);
  }

  const speedMult = (b.chillTimer > 0 ? 0.78 : 1) * (b.phase === 2 ? 1.2 : 1);
  const toPlayer = angleBetween(b.x, b.y, player.x, player.y);
  b.angle = toPlayer;
  b.spinAngle += dt * (b.phase === 2 ? 3.2 : 1.8);

  if (b.type === 'warden') {
    stepWarden(b, dt, toPlayer, speedMult, game);
  } else if (b.type === 'hydra') {
    stepHydra(b, dt, toPlayer, speedMult, room, game);
  } else {
    stepOvermind(b, dt, toPlayer, speedMult, game);
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;

  const pad = WALL_T + b.radius + 4;
  b.x = clamp(b.x, pad, ROOM_W - pad);
  b.y = clamp(b.y, pad, ROOM_H - pad);

  for (const obs of room.obstacles) {
    resolveCircleRect(b, obs);
  }
}

function stepWarden(b, dt, toPlayer, speedMult, game) {
  b.stateTimer -= dt;

  if (b.state === 'idle') {
    b.vx = Math.cos(toPlayer) * b.speed * 0.7 * speedMult;
    b.vy = Math.sin(toPlayer) * b.speed * 0.7 * speedMult;
    if (b.stateTimer <= 0) {
      const pattern = b.attackIndex++ % 3;
      if (pattern === 0) {
        b.state = 'spiral';
        b.stateTimer = b.phase === 2 ? 2.5 : 2.1;
        b.subTimer = 0;
      } else if (pattern === 1) {
        b.state = 'charge_prep';
        b.stateTimer = 0.62;
        b.telegraph = { type: 'lunge', timer: 0.62, maxTimer: 0.62, angle: toPlayer };
        game.audio.playBossTelegraph();
      } else {
        b.state = 'fan_burst';
        b.stateTimer = 1.6;
        b.subTimer = 0;
      }
    }
  } else if (b.state === 'spiral') {
    b.vx *= 0.88;
    b.vy *= 0.88;
    b.subTimer -= dt;
    const rate = b.phase === 2 ? 0.12 : 0.16;
    if (b.subTimer <= 0) {
      b.subTimer = rate;
      const arms = b.phase === 2 ? 5 : 4;
      for (let i = 0; i < arms; i++) {
        const a = b.spinAngle + (i * Math.PI * 2) / arms;
        game.spawnProjectile({
          owner: 'enemy',
          x: b.x + Math.cos(a) * 30,
          y: b.y + Math.sin(a) * 30,
          vx: Math.cos(a) * 285,
          vy: Math.sin(a) * 285,
          radius: 6,
          damage: 14,
          color: '#ff2a85',
          glow: 'magenta',
          rangeLeft: 820,
        });
      }
    }
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = b.phase === 2 ? 0.85 : 1.15;
    }
  } else if (b.state === 'charge_prep') {
    b.vx *= 0.8;
    b.vy *= 0.8;
    if (b.telegraph) b.telegraph.timer = Math.max(0, b.stateTimer);
    if (b.stateTimer <= 0) {
      const ang = b.telegraph ? b.telegraph.angle : toPlayer;
      b.telegraph = null;
      b.state = 'charge';
      b.stateTimer = 0.42;
      b.vx = Math.cos(ang) * 620 * speedMult;
      b.vy = Math.sin(ang) * 620 * speedMult;
      game.camera.addTrauma(0.25);
    }
  } else if (b.state === 'charge') {
    if (b.stateTimer <= 0) {
      // Slam ring at end of charge
      const count = b.phase === 2 ? 14 : 10;
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count;
        game.spawnProjectile({
          owner: 'enemy',
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * 265,
          vy: Math.sin(a) * 265,
          radius: 6,
          damage: 14,
          color: '#ffb800',
          glow: 'amber',
          rangeLeft: 650,
        });
      }
      game.fx.spawnShockwave(b.x, b.y, 140, '#ff2a85', 0.3, 4);
      b.state = 'idle';
      b.stateTimer = 0.9;
    }
  } else if (b.state === 'fan_burst') {
    b.vx = Math.cos(toPlayer + Math.PI * 0.5) * b.speed * 0.65;
    b.vy = Math.sin(toPlayer + Math.PI * 0.5) * b.speed * 0.65;
    b.subTimer -= dt;
    if (b.subTimer <= 0) {
      b.subTimer = b.phase === 2 ? 0.42 : 0.55;
      const spreadCount = b.phase === 2 ? 7 : 5;
      for (let i = 0; i < spreadCount; i++) {
        const off = (i / (spreadCount - 1) - 0.5) * 0.95;
        const a = toPlayer + off;
        game.spawnProjectile({
          owner: 'enemy',
          x: b.x + Math.cos(a) * 32,
          y: b.y + Math.sin(a) * 32,
          vx: Math.cos(a) * 370,
          vy: Math.sin(a) * 370,
          radius: 6,
          damage: 14,
          color: '#ff2a85',
          glow: 'magenta',
          rangeLeft: 760,
        });
      }
    }
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 0.9;
    }
  }
}

function stepHydra(b, dt, toPlayer, speedMult, room, game) {
  b.stateTimer -= dt;

  if (b.state === 'idle') {
    b.vx = Math.cos(toPlayer + 0.6) * b.speed * speedMult;
    b.vy = Math.sin(toPlayer + 0.6) * b.speed * speedMult;
    if (b.stateTimer <= 0) {
      const p = b.attackIndex++ % 3;
      if (p === 0) {
        b.state = 'snipe_prep';
        b.stateTimer = 0.72;
        b.telegraph = { type: 'laser', timer: 0.72, maxTimer: 0.72, angle: toPlayer };
        game.audio.playBossTelegraph();
      } else if (p === 1) {
        // Blink dash + cross volley
        game.fx.spawnBurst(b.x, b.y, 18, { color: '#ff7b00', glow: 'orange', speedMax: 240 });
        const corner = [
          { x: 200, y: 170 },
          { x: ROOM_W - 200, y: 170 },
          { x: 200, y: ROOM_H - 170 },
          { x: ROOM_W - 200, y: ROOM_H - 170 },
        ][b.attackIndex % 4];
        b.x = corner.x;
        b.y = corner.y;
        game.fx.spawnShockwave(b.x, b.y, 130, '#ff7b00', 0.3, 4);
        const count = b.phase === 2 ? 12 : 8;
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI * 2) / count;
          game.spawnProjectile({
            owner: 'enemy',
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * 310,
            vy: Math.sin(a) * 310,
            radius: 6,
            damage: 15,
            color: '#ff7b00',
            glow: 'orange',
            rangeLeft: 760,
          });
        }
        b.state = 'idle';
        b.stateTimer = b.phase === 2 ? 0.65 : 0.95;
      } else {
        // Summon drones (capped) + rapid spread
        if (game.enemies.length < 4) {
          game.enemies.push(createEnemy('swarmer', b.x + 50, b.y, game.floor));
          if (b.phase === 2) game.enemies.push(createEnemy('stalker', b.x - 50, b.y, game.floor));
        }
        b.state = 'barrage';
        b.stateTimer = 1.6;
        b.subTimer = 0;
      }
    }
  } else if (b.state === 'snipe_prep') {
    b.vx *= 0.8;
    b.vy *= 0.8;
    if (b.telegraph) {
      b.telegraph.timer = Math.max(0, b.stateTimer);
      if (b.stateTimer > 0.24) b.telegraph.angle = toPlayer;
    }
    if (b.stateTimer <= 0) {
      const baseA = b.telegraph ? b.telegraph.angle : toPlayer;
      b.telegraph = null;
      const offsets = b.phase === 2 ? [-0.22, -0.11, 0, 0.11, 0.22] : [-0.14, 0, 0.14];
      for (const off of offsets) {
        const a = baseA + off;
        game.spawnProjectile({
          owner: 'enemy',
          x: b.x + Math.cos(a) * 28,
          y: b.y + Math.sin(a) * 28,
          vx: Math.cos(a) * 680,
          vy: Math.sin(a) * 680,
          radius: 6,
          damage: 18,
          color: '#ff1e56',
          glow: 'red',
          rangeLeft: 950,
        });
      }
      game.camera.addTrauma(0.28);
      b.state = 'idle';
      b.stateTimer = 0.85;
    }
  } else if (b.state === 'barrage') {
    b.vx = Math.cos(toPlayer) * b.speed * 0.5;
    b.vy = Math.sin(toPlayer) * b.speed * 0.5;
    b.subTimer -= dt;
    if (b.subTimer <= 0) {
      b.subTimer = 0.2;
      const a = toPlayer + (Math.random() - 0.5) * 0.35;
      game.spawnProjectile({
        owner: 'enemy',
        x: b.x + Math.cos(a) * 26,
        y: b.y + Math.sin(a) * 26,
        vx: Math.cos(a) * 380,
        vy: Math.sin(a) * 380,
        radius: 5.5,
        damage: 14,
        color: '#ffb800',
        glow: 'amber',
        rangeLeft: 760,
      });
    }
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 0.8;
    }
  }
}

function stepOvermind(b, dt, toPlayer, speedMult, game) {
  b.stateTimer -= dt;

  if (b.state === 'idle') {
    // Drift toward center-ish tactical orbit
    const cx = ROOM_W / 2;
    const cy = ROOM_H / 2;
    const toCenter = angleBetween(b.x, b.y, cx, cy);
    b.vx = Math.cos(toCenter) * b.speed * 0.65 * speedMult;
    b.vy = Math.sin(toCenter) * b.speed * 0.65 * speedMult;

    if (b.stateTimer <= 0) {
      const p = b.attackIndex++ % 3;
      if (p === 0) {
        b.state = 'double_helix';
        b.stateTimer = b.phase === 2 ? 2.8 : 2.3;
        b.subTimer = 0;
      } else if (p === 1) {
        b.state = 'nova_rings';
        b.stateTimer = 2.0;
        b.subTimer = 0;
      } else {
        b.state = 'snipe_cross';
        b.stateTimer = 0.72;
        b.telegraph = { type: 'laser', timer: 0.72, maxTimer: 0.72, angle: toPlayer };
        game.audio.playBossTelegraph();
      }
    }
  } else if (b.state === 'double_helix') {
    b.vx *= 0.85;
    b.vy *= 0.85;
    b.subTimer -= dt;
    if (b.subTimer <= 0) {
      b.subTimer = b.phase === 2 ? 0.11 : 0.14;
      const arms = b.phase === 2 ? 6 : 4;
      for (let i = 0; i < arms; i++) {
        const a1 = b.spinAngle + (i * Math.PI * 2) / arms;
        game.spawnProjectile({
          owner: 'enemy',
          x: b.x + Math.cos(a1) * 32,
          y: b.y + Math.sin(a1) * 32,
          vx: Math.cos(a1) * 280,
          vy: Math.sin(a1) * 280,
          radius: 6,
          damage: 15,
          color: '#d946ef',
          glow: 'violet',
          rangeLeft: 860,
        });
      }
    }
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 0.75;
    }
  } else if (b.state === 'nova_rings') {
    b.vx = Math.cos(toPlayer) * b.speed * 0.45 * speedMult;
    b.vy = Math.sin(toPlayer) * b.speed * 0.45 * speedMult;
    b.subTimer -= dt;
    if (b.subTimer <= 0) {
      b.subTimer = b.phase === 2 ? 0.55 : 0.72;
      const petals = b.phase === 2 ? 16 : 12;
      const offset = b.spinAngle * 0.5;
      for (let i = 0; i < petals; i++) {
        const a = offset + (i * Math.PI * 2) / petals;
        game.spawnProjectile({
          owner: 'enemy',
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * 250,
          vy: Math.sin(a) * 250,
          radius: 6,
          damage: 15,
          color: '#ff2a85',
          glow: 'magenta',
          rangeLeft: 860,
        });
      }
      game.fx.spawnShockwave(b.x, b.y, 120, '#d946ef', 0.25, 3);
    }
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 0.8;
    }
  } else if (b.state === 'snipe_cross') {
    b.vx *= 0.8;
    b.vy *= 0.8;
    if (b.telegraph) {
      b.telegraph.timer = Math.max(0, b.stateTimer);
      if (b.stateTimer > 0.22) b.telegraph.angle = toPlayer;
    }
    if (b.stateTimer <= 0) {
      const baseA = b.telegraph ? b.telegraph.angle : toPlayer;
      b.telegraph = null;
      const rays = b.phase === 2 ? 8 : 4;
      for (let r = 0; r < rays; r++) {
        const a = baseA + (r * Math.PI * 2) / rays;
        for (let k = 0; k < 3; k++) {
          const spd = 420 + k * 125;
          game.spawnProjectile({
            owner: 'enemy',
            x: b.x + Math.cos(a) * 28,
            y: b.y + Math.sin(a) * 28,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: 6,
            damage: 17,
            color: '#ff1e56',
            glow: 'red',
            rangeLeft: 950,
          });
        }
      }
      game.camera.addTrauma(0.32);
      b.state = 'idle';
      b.stateTimer = 0.85;
    }
  }
}
