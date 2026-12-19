// UMBRAL 70 — Kael Vance: Young male psychic mage with Mental Potential (15% -> 70%), melee-magic Filo Astral, Paso Astral & Colapso Psíquico
import { angleBetween, clamp, dist, resolveCircleRect } from '../core/math.js';
import { WEAPONS } from '../combat/weapons.js';
import { ROOM_W, ROOM_H, WALL_T, getDoorRect } from '../dungeon/generator.js';

export class Player {
  constructor(weaponId, metaBonuses) {
    this.weapon = WEAPONS[weaponId] || WEAPONS.astral_blade;

    this.x = ROOM_W / 2;
    this.y = ROOM_H / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = 15;
    this.aimAngle = 0;
    this.walkCycle = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.cloakTrail = [];

    // Health & regenerating Astral Shield
    this.maxHp = 100 + (metaBonuses.bonusHp || 0);
    this.hp = this.maxHp;
    this.maxShield = 1 + (metaBonuses.bonusShield || 0);
    this.shield = this.maxShield;

    // Mental Potential progression (15% -> 70%)
    this.mentalPotential = clamp(15 + (metaBonuses.bonusPotential || 0), 15, 70);
    this.milestonesTriggered = new Set();

    // Paso Astral (Hades-style multi-charge i-frame Dash)
    this.maxDashCharges = 2;
    this.dashCharges = 2;
    this.dashRechargeTimer = 0;
    this.baseDashCooldown = 1.2 * (metaBonuses.dashCooldownMult || 1);
    this.dashTimer = 0;
    this.dashDuration = 0.16;
    this.dashDirX = 1;
    this.dashDirY = 0;
    this.dashSpeed = 900;
    this.afterimageAccum = 0;

    // Colapso Psíquico (RMB / Q)
    this.empCooldown = 0;
    this.baseEmpCooldown = 5.2;

    // Combat timers
    this.fireTimer = 0;
    this.slashFlip = 1;
    this.shotsFiredCount = 0;
    this.invulnTimer = 0;
    this.hitFlash = 0;
    this.orbitalAngle = 0;

    // Currencies
    this.credits = 25 + (metaBonuses.startingCredits || 0);
    this.shardsRun = 0;

    // Acquired Sinapsis (Boons)
    this.acquiredMods = [];
    this.mods = {
      damageMult: metaBonuses.damageMult || 1,
      fireRateMult: 1,
      bulletSpeedMult: 1,
      rangeMult: 1,
      moveSpeedMult: metaBonuses.moveSpeedMult || 1,
      dashCooldownMult: 1,
      empCooldownMult: 1,
      empDamageMult: 1,
      gravityPull: false,
      critChance: metaBonuses.bonusCritChance || 0,
      critMult: 1.78,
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

  get potentialTier() {
    if (this.mentalPotential >= 70) return 3; // Ascendido (70%)
    if (this.mentalPotential >= 50) return 2; // Distorsión (50%)
    if (this.mentalPotential >= 30) return 1; // Arcos Psiónicos (30%)
    return 0; // Chispa (15%)
  }

  get potentialTierName() {
    return ['CHISPA', 'ARCOS PSIÓNICOS', 'DISTORSIÓN', 'ASCENDIDO 70%'][this.potentialTier];
  }

  get potentialDamageBonus() {
    if (this.mentalPotential >= 70) return 1.45;
    if (this.mentalPotential >= 50) return 1.25;
    if (this.mentalPotential >= 30) return 1.15;
    return 1.0;
  }

  get potentialFireRateBonus() {
    return this.mentalPotential >= 50 ? 1.16 : 1.0;
  }

  get potentialCritBonus() {
    return this.mentalPotential >= 70 ? 0.18 : 0;
  }

  get moveSpeed() {
    return 320 * this.mods.moveSpeedMult;
  }

  get dashCooldown() {
    const mentalMult = this.mentalPotential >= 50 ? 0.85 : 1.0;
    return Math.max(0.42, this.baseDashCooldown * this.mods.dashCooldownMult * mentalMult);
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

  addMentalPotential(amount, game = null) {
    const before = this.mentalPotential;
    this.mentalPotential = clamp(this.mentalPotential + amount, 15, 70);
    if (!game) return;

    for (const milestone of [30, 50, 70]) {
      if (before < milestone && this.mentalPotential >= milestone && !this.milestonesTriggered.has(milestone)) {
        this.milestonesTriggered.add(milestone);
        game.onPotentialMilestone(milestone);
      }
    }
  }

  applyUpgrade(upgrade, game = null) {
    this.acquiredMods.push(upgrade);
    upgrade.apply(this, game);
    this.addMentalPotential(5, game);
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
      game.fx.spawnShockwave(this.x, this.y, 72, '#d4a843', 0.26, 3);
      game.fx.spawnDamageText(this.x, this.y - 12, 'ÉGIDA', { color: '#ffd166', size: 13 });
      return true;
    }

    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.82;
    this.hitFlash = 0.18;
    game.hurtVignette = 0.72;
    game.camera.addTrauma(0.5);
    game.hitstop = Math.max(game.hitstop, 0.05);
    game.audio.playPlayerHurt(false);
    game.fx.spawnBurst(this.x, this.y, 18, { color: '#ff3b6b', glow: 'magenta', speedMax: 260 });
    game.fx.spawnDamageText(this.x, this.y - 12, `-${dmg}`, { color: '#ff4d7d', size: 16 });
    return true;
  }

  heal(amount, game) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    const gained = this.hp - before;
    if (gained > 0 && game) {
      game.fx.spawnDamageText(this.x, this.y - 14, `+${gained} HP`, { color: '#2ee6c5', size: 14 });
      game.fx.spawnBurst(this.x, this.y, 10, { color: '#2ee6c5', glow: 'cyan', speedMax: 130 });
    }
  }

  update(dt, input, room, game) {
    this.aimAngle = Math.atan2(input.mouseWorld.y - this.y, input.mouseWorld.x - this.x);
    this.orbitalAngle += dt * 3.8;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.empCooldown > 0) this.empCooldown = Math.max(0, this.empCooldown - dt);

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

    // Paso Astral (Dash)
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
      this.squashX = 1.32;
      this.squashY = 0.74;
      game.audio.playDash();
      const dashCol = this.mentalPotential >= 70 ? '#ffe066' : '#2ee6c5';
      game.fx.spawnBurst(this.x, this.y, 12, {
        color: dashCol,
        glow: this.mentalPotential >= 70 ? 'amber' : 'cyan',
        angle: Math.atan2(-this.dashDirY, -this.dashDirX),
        spread: 0.9,
        speedMin: 80,
        speedMax: 230,
      });

      if (this.mods.dashMines > 0) {
        room.mines.push({
          x: this.x,
          y: this.y,
          radius: 14,
          triggerRadius: 84,
          blastRadius: 120 + this.mods.dashMines * 22,
          damage: (44 + this.mods.dashMines * 22) * this.mods.damageMult * this.potentialDamageBonus,
          armTimer: 0.2,
          life: 12,
        });
      }

      if (this.mods.dashNova > 0) {
        const radius = 135 + (this.mods.dashNova - 1) * 30;
        const dmg = (26 + this.mods.dashNova * 15) * this.mods.damageMult * this.potentialDamageBonus;
        game.triggerNova(this.x, this.y, radius, dmg, '#ff6b1a', true, false, false);
      }
    }

    // Colapso Psíquico (RMB / Q)
    if (this.empCooldown <= 0 && input.consumeEmp()) {
      this.empCooldown = this.empMaxCooldown;
      const radius = 210;
      const dmg = 30 * this.mods.damageMult * this.potentialDamageBonus * this.mods.empDamageMult;
      game.audio.playEmp();
      game.camera.addTrauma(0.35);
      game.triggerNova(this.x, this.y, radius, dmg, '#b45cff', true, true, this.mods.gravityPull);

      // 70% Ascended bonus: unleash 6 homing astral shards!
      if (this.mentalPotential >= 70) {
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6;
          game.spawnProjectile({
            owner: 'player',
            x: this.x + Math.cos(a) * 18,
            y: this.y + Math.sin(a) * 18,
            vx: Math.cos(a) * 480,
            vy: Math.sin(a) * 480,
            radius: 5.5,
            damage: 28 * this.mods.damageMult * this.potentialDamageBonus,
            crit: true,
            color: '#ffe066',
            glow: 'amber',
            rangeLeft: 760,
            pierceLeft: 1,
            bouncesLeft: 0,
            knockback: 100,
            homing: true,
            turnRate: 7.2,
          });
        }
      }
    }

    // Movement integration
    if (this.isDashing) {
      this.dashTimer -= dt;
      this.vx = this.dashDirX * this.dashSpeed;
      this.vy = this.dashDirY * this.dashSpeed;
      this.afterimageAccum += dt;
      if (this.afterimageAccum >= 0.025) {
        this.afterimageAccum = 0;
        game.fx.spawnAfterimage(
          this.x,
          this.y,
          this.aimAngle,
          this.radius,
          this.mentalPotential >= 70 ? '#ffe066' : '#2ee6c5',
          Math.cos(this.aimAngle) < 0 ? -1 : 1
        );
      }
    } else {
      const targetVx = move.x * this.moveSpeed;
      const targetVy = move.y * this.moveSpeed;
      const accel = 1 - Math.exp(-18 * dt);
      this.vx += (targetVx - this.vx) * accel;
      this.vy += (targetVy - this.vy) * accel;
    }

    const spd = Math.hypot(this.vx, this.vy);
    if (spd > 20) this.walkCycle += dt * (spd * 0.045);

    // Smoothly damp squash & stretch back to (1, 1)
    const sqDamp = 1 - Math.exp(-14 * dt);
    this.squashX += (1 - this.squashX) * sqDamp;
    this.squashY += (1 - this.squashY) * sqDamp;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Cloak trail positions for flowing Hades scarf/cape feel
    this.cloakTrail.unshift({ x: this.x, y: this.y });
    if (this.cloakTrail.length > 7) this.cloakTrail.pop();

    this._constrainToRoom(room);
    for (const obs of room.obstacles) {
      resolveCircleRect(this, obs);
    }

    if (input.mouseDownLeft && this.fireTimer <= 0) {
      this._castDiscipline(game);
    }
  }

  _constrainToRoom(room) {
    const r = this.radius;
    const minX = WALL_T + r;
    const maxX = ROOM_W - WALL_T - r;
    const minY = WALL_T + r;
    const maxY = ROOM_H - WALL_T - r;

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

    this.x = clamp(this.x, r, ROOM_W - r);
    this.y = clamp(this.y, r, ROOM_H - r);
  }

  _castDiscipline(game) {
    const w = this.weapon;
    const rate = w.fireRate * this.mods.fireRateMult * this.potentialFireRateBonus;
    this.fireTimer = 1 / rate;
    this.shotsFiredCount += 1;
    this.squashX = 1.22;
    this.squashY = 0.84;

    const totalProj = w.projectiles + this.mods.extraProjectiles;
    const spread = w.spread + this.mods.extraSpread;
    const speed = w.bulletSpeed * this.mods.bulletSpeedMult;
    const baseDmg = w.damage * this.mods.damageMult * this.potentialDamageBonus;
    const critChance = clamp(w.critChance + this.mods.critChance + this.potentialCritBonus, 0, 0.92);
    const muzzleDist = this.radius + 10;
    const mx = this.x + Math.cos(this.aimAngle) * muzzleDist;
    const my = this.y + Math.sin(this.aimAngle) * muzzleDist;

    // Hades-style Melee Astral Slash Arc (for Filo Astral!)
    if (w.meleeArc) {
      this.slashFlip *= -1;
      const slashRange = w.meleeArc.range * this.mods.rangeMult;
      const halfArc = w.meleeArc.angle * 0.5;
      const slashColor = this.mentalPotential >= 70 ? '#ffe066' : w.color;
      game.fx.spawnSlashArc(this.x, this.y, this.aimAngle, slashRange, w.meleeArc.angle, slashColor, this.slashFlip);

      // Cleave enemies inside crescent arc (snapshot prevents array-mutation crash on multi-kills)
      for (const e of game.enemies.slice()) {
        if (!e || e.hp <= 0 || e.spawnWarmup > 0) continue;
        const d = dist(this.x, this.y, e.x, e.y);
        if (d <= slashRange + e.radius) {
          let diff = angleBetween(this.x, this.y, e.x, e.y) - this.aimAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= halfArc + 0.25) {
            const isCrit = Math.random() < critChance;
            const dmg = baseDmg * w.meleeArc.damageMult * (isCrit ? this.mods.critMult : 1);
            game.damageEnemy(e, dmg, isCrit, {
              triggerHooks: true,
              hitAngle: this.aimAngle,
              knockback: w.knockback * 1.15,
            });
          }
        }
      }

      // Deflect/slice weak enemy projectiles caught in the astral slash!
      for (let i = game.projectiles.length - 1; i >= 0; i--) {
        const p = game.projectiles[i];
        if (p.owner !== 'enemy') continue;
        if (dist(this.x, this.y, p.x, p.y) <= slashRange) {
          let diff = angleBetween(this.x, this.y, p.x, p.y) - this.aimAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= halfArc) {
            game.fx.spawnBurst(p.x, p.y, 4, { color: slashColor, glow: 'cyan', speedMax: 120 });
            game.projectiles.splice(i, 1);
          }
        }
      }
    }

    // Launch psionic wave / shards / lance projectiles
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
      const dmg = (w.meleeArc ? baseDmg * 0.65 : baseDmg) * (isCrit ? this.mods.critMult : 1);

      game.spawnProjectile({
        owner: 'player',
        x: mx,
        y: my,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        radius: (isCrit ? w.bulletRadius + 1.4 : w.bulletRadius) * Math.min(1.35, 0.85 + this.mods.rangeMult * 0.15),
        damage: dmg,
        crit: isCrit,
        color: isCrit ? '#ffe066' : w.color,
        glow: isCrit ? 'amber' : w.glow,
        rangeLeft: w.bulletRange * this.mods.rangeMult,
        pierceLeft: w.pierce + this.mods.extraPierce,
        bouncesLeft: this.mods.bounces,
        knockback: w.knockback,
        homing: false,
      });
    }

    // Homing Astral Wisps
    if (this.mods.homingMissiles > 0 && this.shotsFiredCount % 3 === 0) {
      for (let m = 0; m < this.mods.homingMissiles; m++) {
        const side = m % 2 === 0 ? 0.55 : -0.55;
        const ang = this.aimAngle + side;
        game.spawnProjectile({
          owner: 'player',
          x: this.x,
          y: this.y,
          vx: Math.cos(ang) * 440,
          vy: Math.sin(ang) * 440,
          radius: 5,
          damage: 22 * this.mods.damageMult * this.potentialDamageBonus,
          crit: false,
          color: '#2ee6c5',
          glow: 'cyan',
          rangeLeft: 700,
          pierceLeft: 0,
          bouncesLeft: 0,
          knockback: 80,
          homing: true,
          turnRate: 6.8,
        });
      }
    }

    game.audio.playShoot(w.sound);
    game.camera.addTrauma(w.recoilTrauma);
    game.fx.spawnBurst(mx, my, 4, {
      color: w.color,
      glow: w.glow,
      angle: this.aimAngle,
      spread: 0.75,
      speedMin: 80,
      speedMax: 185,
      lifeMin: 0.08,
      lifeMax: 0.16,
      sizeMin: 1.8,
      sizeMax: 3.2,
    });
  }

  getOrbitalBladePositions() {
    // At 50% Mental Potential, Kael gains +1 free passive arcane rune orbiting him!
    const count = this.mods.orbitalBlades + (this.mentalPotential >= 50 ? 1 : 0);
    if (count <= 0) return [];
    const list = [];
    const orbitR = 54;
    for (let i = 0; i < count; i++) {
      const a = this.orbitalAngle + (i * Math.PI * 2) / count;
      list.push({
        x: this.x + Math.cos(a) * orbitR,
        y: this.y + Math.sin(a) * orbitR,
        angle: a,
        radius: 11.5,
      });
    }
    return list;
  }
}
