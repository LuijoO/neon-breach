// Player cyber-operator entity: crisp movement, i-frame dash, EMP pulse, orbital blades, hook-ready mods
import { clamp, resolveCircleRect } from '../core/math.js';
import { WEAPONS } from '../combat/weapons.js';
import { ROOM_W, ROOM_H, WALL_T, getDoorRect } from '../dungeon/generator.js';

export class Player {
  constructor(weaponId, metaBonuses) {
    this.weapon = WEAPONS[weaponId] || WEAPONS.pulse_carbine;

    this.x = ROOM_W / 2;
    this.y = ROOM_H / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = 15;
    this.aimAngle = 0;

    // Health & regenerating shield
    this.maxHp = 100 + (metaBonuses.bonusHp || 0);
    this.hp = this.maxHp;
    this.maxShield = 1 + (metaBonuses.bonusShield || 0);
    this.shield = this.maxShield;

    // Dash (Hades-style multi-charge with i-frames)
    this.maxDashCharges = 2;
    this.dashCharges = 2;
    this.dashRechargeTimer = 0;
    this.baseDashCooldown = 1.25 * (metaBonuses.dashCooldownMult || 1);
    this.dashTimer = 0;
    this.dashDuration = 0.17;
    this.dashDirX = 1;
    this.dashDirY = 0;
    this.dashSpeed = 880;
    this.afterimageAccum = 0;

    // EMP Pulse (Right-click / Q): clears enemy projectiles + stuns/damages nearby foes
    this.empCooldown = 0;
    this.baseEmpCooldown = 5.5;

    // Combat timers
    this.fireTimer = 0;
    this.shotsFiredCount = 0;
    this.invulnTimer = 0;
    this.hitFlash = 0;
    this.orbitalAngle = 0;

    // Currencies for current run
    this.credits = 20 + (metaBonuses.startingCredits || 0);
    this.shardsRun = 0;

    // Acquired Cyber-Mods and aggregated modifiers
    this.acquiredMods = [];
    this.mods = {
      damageMult: metaBonuses.damageMult || 1,
      fireRateMult: 1,
      bulletSpeedMult: 1,
      moveSpeedMult: metaBonuses.moveSpeedMult || 1,
      dashCooldownMult: 1,
      empCooldownMult: 1,
      empDamageMult: 1,
      critChance: metaBonuses.bonusCritChance || 0,
      critMult: 1.75,
      extraProjectiles: 0,
      extraSpread: 0,
      extraPierce: 0,
      bounces: 0,
      chainLightning: 0,
      cryoLevel: 0,
      explodeOnKill: 0,
      dashNova: 0,
      dashMines: 0,
      orbitalBlades: 0,
      homingMissiles: 0,
      vampLevel: 0,
    };
  }

  get moveSpeed() {
    return 315 * this.mods.moveSpeedMult;
  }

  get dashCooldown() {
    return Math.max(0.45, this.baseDashCooldown * this.mods.dashCooldownMult);
  }

  get empMaxCooldown() {
    return Math.max(1.8, this.baseEmpCooldown * this.mods.empCooldownMult);
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get isInvulnerable() {
    return this.dashTimer > 0 || this.invulnTimer > 0;
  }

  applyUpgrade(upgrade) {
    this.acquiredMods.push(upgrade);
    upgrade.apply(this);
  }

  onRoomClear() {
    this.shield = this.maxShield;
  }

  takeDamage(amount, game) {
    if (this.isInvulnerable) return false;

    if (this.shield > 0) {
      this.shield -= 1;
      this.invulnTimer = 0.65;
      this.hitFlash = 0.14;
      game.camera.addTrauma(0.28);
      game.audio.playPlayerHurt(true);
      game.fx.spawnShockwave(this.x, this.y, 70, '#38bdf8', 0.26, 3);
      game.fx.spawnDamageText(this.x, this.y - 12, 'ESCUDO', { color: '#38bdf8', size: 13 });
      return true;
    }

    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.8;
    this.hitFlash = 0.18;
    game.hurtVignette = 0.7;
    game.camera.addTrauma(0.5);
    game.hitstop = Math.max(game.hitstop, 0.05);
    game.audio.playPlayerHurt(false);
    game.fx.spawnBurst(this.x, this.y, 18, { color: '#ff2a85', glow: 'magenta', speedMax: 260 });
    game.fx.spawnDamageText(this.x, this.y - 12, `-${dmg}`, { color: '#ff4d8d', size: 16 });
    return true;
  }

  heal(amount, game) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    const gained = this.hp - before;
    if (gained > 0 && game) {
      game.fx.spawnDamageText(this.x, this.y - 14, `+${gained} HP`, { color: '#39ff88', size: 14 });
      game.fx.spawnBurst(this.x, this.y, 10, { color: '#39ff88', glow: 'lime', speedMax: 130 });
    }
  }

  update(dt, input, room, game) {
    this.aimAngle = Math.atan2(input.mouseWorld.y - this.y, input.mouseWorld.x - this.x);
    this.orbitalAngle += dt * 3.8;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.empCooldown > 0) this.empCooldown = Math.max(0, this.empCooldown - dt);

    // Recharge dash charges smoothly
    if (this.dashCharges < this.maxDashCharges) {
      this.dashRechargeTimer += dt;
      if (this.dashRechargeTimer >= this.dashCooldown) {
        this.dashRechargeTimer -= this.dashCooldown;
        this.dashCharges += 1;
      }
    } else {
      this.dashRechargeTimer = 0;
    }

    const move = input.getMoveVector();

    // Trigger buffered Dash
    if (!this.isDashing && this.dashCharges > 0 && input.consumeDash()) {
      this.dashCharges -= 1;
      this.dashTimer = this.dashDuration;
      if (Math.hypot(move.x, move.y) > 0.1) {
        this.dashDirX = move.x;
        this.dashDirY = move.y;
      } else {
        this.dashDirX = Math.cos(this.aimAngle);
        this.dashDirY = Math.sin(this.aimAngle);
      }
      this.afterimageAccum = 0;
      game.audio.playDash();
      game.fx.spawnBurst(this.x, this.y, 10, {
        color: '#00f0ff',
        glow: 'cyan',
        angle: Math.atan2(-this.dashDirY, -this.dashDirX),
        spread: 0.9,
        speedMin: 80,
        speedMax: 220,
      });

      // Hook: onDash -> Phantom Mines
      if (this.mods.dashMines > 0) {
        room.mines.push({
          x: this.x,
          y: this.y,
          radius: 14,
          triggerRadius: 82,
          blastRadius: 115 + this.mods.dashMines * 20,
          damage: (42 + this.mods.dashMines * 22) * this.mods.damageMult,
          armTimer: 0.2,
          life: 12,
        });
      }

      // Hook: onDash -> Dash Nova
      if (this.mods.dashNova > 0) {
        const radius = 125 + (this.mods.dashNova - 1) * 30;
        const dmg = (24 + this.mods.dashNova * 14) * this.mods.damageMult;
        game.triggerNova(this.x, this.y, radius, dmg, '#00f0ff', true);
      }
    }

    // Trigger buffered EMP Pulse
    if (this.empCooldown <= 0 && input.consumeEmp()) {
      this.empCooldown = this.empMaxCooldown;
      const radius = 175;
      const dmg = 26 * this.mods.damageMult * this.mods.empDamageMult;
      game.audio.playEmp();
      game.camera.addTrauma(0.32);
      game.triggerNova(this.x, this.y, radius, dmg, '#a855f7', true, true);
    }

    // Movement integration
    if (this.isDashing) {
      this.dashTimer -= dt;
      this.vx = this.dashDirX * this.dashSpeed;
      this.vy = this.dashDirY * this.dashSpeed;
      this.afterimageAccum += dt;
      if (this.afterimageAccum >= 0.025) {
        this.afterimageAccum = 0;
        game.fx.spawnAfterimage(this.x, this.y, this.aimAngle, this.radius, '#00f0ff');
      }
    } else {
      const targetVx = move.x * this.moveSpeed;
      const targetVy = move.y * this.moveSpeed;
      const accel = 1 - Math.exp(-18 * dt);
      this.vx += (targetVx - this.vx) * accel;
      this.vy += (targetVy - this.vy) * accel;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Collide with walls (allow stepping slightly into open doors when cleared)
    this._constrainToRoom(room);

    // Collide with room obstacles
    for (const obs of room.obstacles) {
      resolveCircleRect(this, obs);
    }

    // Firing weapon
    if (input.mouseDownLeft && this.fireTimer <= 0) {
      this._fireWeapon(game);
    }
  }

  _constrainToRoom(room) {
    const r = this.radius;
    const minX = WALL_T + r;
    const maxX = ROOM_W - WALL_T - r;
    const minY = WALL_T + r;
    const maxY = ROOM_H - WALL_T - r;

    // Check if aligned with an open door when room is cleared
    const openDoorPass = (dir) => {
      if (!room.cleared || !room.doors[dir]) return false;
      const dRect = getDoorRect(dir);
      if (dir === 'N' || dir === 'S') {
        return this.x > dRect.x + r && this.x < dRect.x + dRect.w - r;
      }
      return this.y > dRect.y + r && this.y < dRect.y + dRect.h - r;
    };

    if (this.x < minX && !openDoorPass('W')) this.x = minX;
    if (this.x > maxX && !openDoorPass('E')) this.x = maxX;
    if (this.y < minY && !openDoorPass('N')) this.y = minY;
    if (this.y > maxY && !openDoorPass('S')) this.y = maxY;

    // Absolute hard clamp
    this.x = clamp(this.x, r, ROOM_W - r);
    this.y = clamp(this.y, r, ROOM_H - r);
  }

  _fireWeapon(game) {
    const w = this.weapon;
    const rate = w.fireRate * this.mods.fireRateMult;
    this.fireTimer = 1 / rate;
    this.shotsFiredCount += 1;

    const totalProj = w.projectiles + this.mods.extraProjectiles;
    const spread = w.spread + this.mods.extraSpread;
    const speed = w.bulletSpeed * this.mods.bulletSpeedMult;
    const baseDmg = w.damage * this.mods.damageMult;
    const critChance = clamp(w.critChance + this.mods.critChance, 0, 0.9);
    const muzzleDist = this.radius + 10;
    const mx = this.x + Math.cos(this.aimAngle) * muzzleDist;
    const my = this.y + Math.sin(this.aimAngle) * muzzleDist;

    for (let i = 0; i < totalProj; i++) {
      let angleOffset = 0;
      if (totalProj > 1) {
        const frac = i / (totalProj - 1) - 0.5;
        angleOffset = frac * spread + (Math.random() - 0.5) * 0.03;
      } else {
        angleOffset = (Math.random() - 0.5) * spread;
      }

      const ang = this.aimAngle + angleOffset;
      const isCrit = Math.random() < critChance;
      const dmg = isCrit ? baseDmg * this.mods.critMult : baseDmg;

      game.spawnProjectile({
        owner: 'player',
        x: mx,
        y: my,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        radius: isCrit ? w.bulletRadius + 1.4 : w.bulletRadius,
        damage: dmg,
        crit: isCrit,
        color: isCrit ? '#ffd43b' : w.color,
        glow: isCrit ? 'amber' : w.glow,
        rangeLeft: w.bulletRange,
        pierceLeft: w.pierce + this.mods.extraPierce,
        bouncesLeft: this.mods.bounces,
        knockback: w.knockback,
        homing: false,
      });
    }

    // Hook: onFire -> Homing Micro-Missiles
    if (this.mods.homingMissiles > 0 && this.shotsFiredCount % 3 === 0) {
      for (let m = 0; m < this.mods.homingMissiles; m++) {
        const side = m % 2 === 0 ? 0.55 : -0.55;
        const ang = this.aimAngle + side;
        game.spawnProjectile({
          owner: 'player',
          x: this.x,
          y: this.y,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          radius: 5,
          damage: 20 * this.mods.damageMult,
          crit: false,
          color: '#39ff88',
          glow: 'lime',
          rangeLeft: 680,
          pierceLeft: 0,
          bouncesLeft: 0,
          knockback: 80,
          homing: true,
          turnRate: 6.5,
        });
      }
    }

    game.audio.playShoot(w.sound);
    game.camera.addTrauma(w.recoilTrauma);
    game.fx.spawnBurst(mx, my, 4, {
      color: w.color,
      glow: w.glow,
      angle: this.aimAngle,
      spread: 0.7,
      speedMin: 80,
      speedMax: 180,
      lifeMin: 0.08,
      lifeMax: 0.16,
      sizeMin: 1.8,
      sizeMax: 3,
    });
  }

  getOrbitalBladePositions() {
    const count = this.mods.orbitalBlades;
    if (count <= 0) return [];
    const list = [];
    const orbitR = 54;
    for (let i = 0; i < count; i++) {
      const a = this.orbitalAngle + (i * Math.PI * 2) / count;
      list.push({
        x: this.x + Math.cos(a) * orbitR,
        y: this.y + Math.sin(a) * orbitR,
        angle: a,
        radius: 12,
      });
    }
    return list;
  }
}
