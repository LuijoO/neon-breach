// UMBRAL 70 — Main Game Engine: Hades-style Combat Loop, Mental Potential 15%->70%, Narrative Triggers & Synergies
import {
  RNG,
  angleBetween,
  circleIntersectsRect,
  clamp,
  dist,
  distSq,
} from './core/math.js';
import { InputManager } from './core/input.js';
import { Camera } from './core/camera.js';
import { MetaStorage } from './core/storage.js';
import { SynthAudio } from './audio/synth.js';
import { EffectsManager } from './render/particles.js';
import { Renderer } from './render/renderer.js';
import {
  DIRS,
  ROOM_H,
  ROOM_W,
  WALL_T,
  generateFloor,
  getDoorTriggerRect,
  getSpawnPosForEntry,
} from './dungeon/generator.js';
import { Player } from './entities/player.js';
import { buildWaveSpawns, updateEnemy } from './entities/enemies.js';
import { createBoss, updateBoss } from './entities/bosses.js';
import { rollUpgrades } from './combat/upgrades.js';
import { DIALOGUE } from './narrative/dialogue.js';
import { UIController } from './ui/ui.js';

const FIXED_DT = 1 / 60;

class Umbral70Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;

    this.storage = new MetaStorage();
    this.audio = new SynthAudio(this.storage.data.muted);
    this.input = new InputManager(this.canvas);
    this.camera = new Camera();
    this.fx = new EffectsManager();
    this.renderer = new Renderer();
    this.ui = new UIController(this);

    this.state = 'hub';
    this.rng = new RNG();
    this.floor = 1;
    this.dungeon = null;
    this.currentRoom = null;
    this.player = null;
    this.enemies = [];
    this.projectiles = [];
    this.nearbyInteractable = null;

    this.hitstop = 0;
    this.hurtVignette = 0;
    this.roomFade = 0;
    this.doorCooldown = 0;
    this.rerollCost = 20;
    this.currentUpgradeOffer = [];
    this.activeUpgradeTerminal = null;
    this.runStats = { kills: 0, roomsCleared: 0, time: 0 };

    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());

    this.ui.showOnlyOverlay('hub');

    this._lastTime = performance.now();
    this._accum = 0;
    requestAnimationFrame((t) => this._loop(t));
  }

  _handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  toggleMute() {
    const next = !this.audio.muted;
    this.audio.setMuted(next);
    this.storage.setMuted(next);
    this.ui.updateMuteIcon(next);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'pause';
      this.ui.openPauseModal();
    } else if (this.state === 'pause') {
      this.state = 'playing';
      this.ui.showOnlyOverlay(null);
    } else if (this.state === 'shop') {
      this.closeShop();
    }
  }

  showToast(msg, duration = 2.0) {
    this.ui.showToast(msg, duration);
  }

  onPotentialMilestone(milestone) {
    this.audio.playAscend();
    this.camera.addTrauma(0.45);
    const col = milestone >= 70 ? '#ffe066' : milestone >= 50 ? '#b45cff' : '#2ee6c5';
    this.fx.spawnShockwave(this.player.x, this.player.y, 200, col, 0.45, 5);
    this.fx.spawnBurst(this.player.x, this.player.y, 28, {
      color: col,
      glow: milestone >= 70 ? 'amber' : milestone >= 50 ? 'violet' : 'cyan',
      speedMax: 300,
    });
    this.showToast(`✦ POTENCIAL MENTAL AL ${milestone}% — ${this.player.potentialTierName}`, 3.0);
    this.ui.showDialogue(DIALOGUE.potentialMilestones[milestone], 5.4);
  }

  startNewRun(seedStr = '') {
    this.rng = new RNG(seedStr);
    this.floor = 1;
    this.runStats = { kills: 0, roomsCleared: 0, time: 0 };
    this.rerollCost = 20;

    const bonuses = this.storage.getMetaBonuses();
    this.player = new Player(this.storage.data.selectedWeapon, bonuses);
    this.ui.refreshModsBar();

    this._enterFloor(1);
    this.state = 'playing';
    this.ui.showOnlyOverlay(null);
  }

  _enterFloor(floorNum) {
    this.floor = floorNum;
    this.dungeon = generateFloor(floorNum, this.rng);
    this._enterRoom(this.dungeon.startKey, null);
    this.showToast(`▼ ${this.dungeon.title}`, 2.5);

    const sectorLine = DIALOGUE.sectors[floorNum] || DIALOGUE.sectors.endless;
    this.ui.showDialogue(sectorLine, 5.2);
  }

  _enterRoom(roomKey, entryFromDir) {
    const room = this.dungeon.rooms.get(roomKey);
    if (!room) return;

    this.currentRoom = room;
    room.visited = true;
    room.discovered = true;
    for (const nKey of Object.values(room.doors)) {
      const nb = this.dungeon.rooms.get(nKey);
      if (nb) nb.discovered = true;
    }

    this.enemies = [];
    this.projectiles = [];
    this.fx.clearRoomFX();
    this.nearbyInteractable = null;
    this.roomFade = 0.65;
    this.doorCooldown = 0.45;

    const spawn = getSpawnPosForEntry(entryFromDir);
    this.player.x = spawn.x;
    this.player.y = spawn.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.cloakTrail = [];
    this.camera.snap(ROOM_W / 2, ROOM_H / 2);

    if (!room.cleared) {
      if (room.type === 'boss') {
        room.wave = 1;
        const boss = createBoss(this.floor);
        this.enemies.push(boss);
        this.audio.playBossPhase();
        this.camera.addTrauma(0.45);
        this.ui.showDialogue(DIALOGUE.bossIntros[boss.type], 6.0);
      } else if (room.type === 'combat') {
        room.wave = 1;
        this.enemies = buildWaveSpawns(room, this.floor, this.rng, this.player);
      }
    }
  }

  spawnProjectile(proj) {
    this.projectiles.push({
      hitIds: new Set(),
      pierceLeft: 0,
      bouncesLeft: 0,
      knockback: 0,
      homing: false,
      turnRate: 5,
      crit: false,
      ...proj,
    });
  }

  triggerNova(x, y, radius, damage, color, clearEnemyBullets = false, stunEnemies = false, gravityPull = false) {
    this.fx.spawnShockwave(x, y, radius, color, 0.34, 4);
    this.fx.spawnBurst(x, y, 22, {
      color,
      glow: color === '#b45cff' ? 'violet' : color === '#ff6b1a' ? 'orange' : 'cyan',
      speedMax: 280,
    });

    if (clearEnemyBullets) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.owner === 'enemy' && distSq(x, y, p.x, p.y) <= radius * radius) {
          this.fx.spawnBurst(p.x, p.y, 4, { color: '#2ee6c5', glow: 'cyan', speedMax: 110 });
          this.projectiles.splice(i, 1);
        }
      }
    }

    for (const e of this.enemies.slice()) {
      if (!e || e.hp <= 0 || e.spawnWarmup > 0) continue;
      const d = dist(x, y, e.x, e.y);
      if (d <= radius + e.radius) {
        const ang = angleBetween(x, y, e.x, e.y);
        if (!e.isBoss) {
          const force = gravityPull ? -240 : 300;
          e.kbX += Math.cos(ang) * force;
          e.kbY += Math.sin(ang) * force;
          if (stunEnemies) e.stunTimer = Math.max(e.stunTimer, 1.35);
        }
        this.damageEnemy(e, damage, false, { triggerHooks: false });
      }
    }
  }

  detonateBarrel(barrel) {
    if (barrel.exploded) return;
    barrel.exploded = true;
    const blastR = 138;
    const dmg = 82 + this.floor * 24;

    this.audio.playExplosion();
    this.camera.addTrauma(0.55);
    this.hitstop = Math.max(this.hitstop, 0.04);
    this.fx.spawnShockwave(barrel.x, barrel.y, blastR, '#ff6b1a', 0.35, 5);
    this.fx.spawnBurst(barrel.x, barrel.y, 28, { color: '#ff6b1a', glow: 'orange', speedMax: 340 });
    this.fx.spawnDecal(barrel.x, barrel.y, 44, 'rgba(255, 107, 26, 0.24)');

    for (const other of this.currentRoom.barrels) {
      if (!other.exploded && dist(barrel.x, barrel.y, other.x, other.y) <= blastR) {
        this.detonateBarrel(other);
      }
    }

    for (const e of this.enemies.slice()) {
      if (!e || e.hp <= 0 || e.spawnWarmup > 0) continue;
      if (dist(barrel.x, barrel.y, e.x, e.y) <= blastR + e.radius) {
        this.damageEnemy(e, dmg, true, { triggerHooks: false });
      }
    }

    if (dist(barrel.x, barrel.y, this.player.x, this.player.y) <= blastR * 0.65) {
      this.player.takeDamage(14, this);
    }
  }

  damageEnemy(e, amount, isCrit = false, { triggerHooks = true, hitAngle = 0, knockback = 0 } = {}) {
    if (e.hp <= 0) return;

    const dmg = Math.max(1, Math.round(amount));
    e.hp -= dmg;
    e.hitFlash = 0.09;

    if (!e.isBoss && knockback > 0) {
      e.kbX += Math.cos(hitAngle) * knockback;
      e.kbY += Math.sin(hitAngle) * knockback;
    }

    if (this.player.mods.cryoLevel > 0) {
      e.chillTimer = Math.max(e.chillTimer, 1.9 + this.player.mods.cryoLevel * 0.6);
    }

    this.audio.playHit(isCrit);
    this.fx.spawnDamageText(e.x, e.y - e.radius, isCrit ? `${dmg}!` : dmg, {
      color: isCrit ? '#ffe066' : '#ffffff',
      crit: isCrit,
    });
    this.fx.spawnBurst(e.x, e.y, isCrit ? 9 : 4, {
      color: isCrit ? '#ffe066' : e.color,
      glow: isCrit ? 'amber' : e.glow,
      angle: hitAngle,
      spread: 1.2,
      speedMin: 70,
      speedMax: 210,
    });

    if (isCrit) {
      this.hitstop = Math.max(this.hitstop, 0.025);
    }

    if (triggerHooks && this.player.mods.chainLightning > 0 && Math.random() < 0.45) {
      const jumps = 2 + this.player.mods.chainLightning;
      const arcDmg = Math.max(8, Math.round(dmg * (0.45 + this.player.mods.chainLightning * 0.15)));
      let from = e;
      const visited = new Set([e.id]);
      for (let j = 0; j < jumps; j++) {
        let nearest = null;
        let bestD = 220;
        for (const other of this.enemies) {
          if (other.hp <= 0 || other.spawnWarmup > 0 || visited.has(other.id)) continue;
          const d = dist(from.x, from.y, other.x, other.y);
          if (d < bestD) {
            bestD = d;
            nearest = other;
          }
        }
        if (!nearest) break;
        visited.add(nearest.id);
        this.fx.spawnLightning(from.x, from.y, nearest.x, nearest.y, '#2ee6c5');
        this.damageEnemy(nearest, arcDmg, false, { triggerHooks: false });
        from = nearest;
      }
    }

    if (e.hp <= 0) {
      this._killEnemy(e);
    }
  }

  _killEnemy(e) {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.runStats.kills += 1;
    // Grow Kael's Mental Potential on every defeat!
    this.player.addMentalPotential(e.isBoss ? 10 : 0.85, this);

    this.audio.playKill();
    this.camera.addTrauma(e.isBoss ? 0.8 : 0.18);
    this.hitstop = Math.max(this.hitstop, e.isBoss ? 0.09 : 0.03);

    this.fx.spawnBurst(e.x, e.y, e.isBoss ? 48 : 16, {
      color: e.color,
      glow: e.glow,
      speedMin: 70,
      speedMax: e.isBoss ? 380 : 250,
    });
    this.fx.spawnShockwave(e.x, e.y, e.isBoss ? 220 : 54, e.color, e.isBoss ? 0.5 : 0.24, e.isBoss ? 5 : 2.5);
    this.fx.spawnDecal(e.x, e.y, e.isBoss ? 55 : 20, 'rgba(180, 92, 255, 0.18)');

    if (e.type === 'swarmer') {
      this.fx.spawnShockwave(e.x, e.y, 76, '#ffd166', 0.25, 3);
      if (dist(e.x, e.y, this.player.x, this.player.y) < 76) {
        this.player.takeDamage(14, this);
      }
    }

    if (this.player.mods.explodeOnKill > 0) {
      const r = 98 + this.player.mods.explodeOnKill * 24;
      const blastDmg = (28 + this.player.mods.explodeOnKill * 18) * this.player.mods.damageMult * this.player.potentialDamageBonus;
      this.fx.spawnShockwave(e.x, e.y, r, '#b45cff', 0.28, 3);
      for (const other of this.enemies.slice()) {
        if (!other || other.hp <= 0 || other.spawnWarmup > 0) continue;
        if (dist(e.x, e.y, other.x, other.y) <= r + other.radius) {
          this.damageEnemy(other, blastDmg, false, { triggerHooks: false });
        }
      }
    }

    if (this.player.mods.vampLevel > 0 && Math.random() < 0.25 * this.player.mods.vampLevel) {
      this.player.heal(6, this);
    }

    const creditDrops = e.isBoss ? 10 : Math.max(1, Math.round(e.credits / 5));
    for (let i = 0; i < creditDrops; i++) {
      this._spawnPickup(e.x, e.y, 'credit', e.isBoss ? Math.round(e.credits / 10) : 5);
    }

    if (e.isBoss) {
      const shardDrops = 6;
      const each = Math.max(2, Math.round(e.shards / shardDrops));
      for (let i = 0; i < shardDrops; i++) {
        this._spawnPickup(e.x, e.y, 'shard', each);
      }
      this._spawnPickup(e.x, e.y, 'heal', 40);
    } else {
      if (Math.random() < 0.24) this._spawnPickup(e.x, e.y, 'shard', 2 + this.floor);
      if (Math.random() < 0.09) this._spawnPickup(e.x, e.y, 'heal', 18);
    }
  }

  _spawnPickup(x, y, kind, value) {
    const a = Math.random() * Math.PI * 2;
    const spd = 70 + Math.random() * 110;
    this.currentRoom.pickups.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      kind,
      value,
      radius: 10,
    });
  }

  _checkRoomWaveProgression() {
    const room = this.currentRoom;
    if (room.cleared || this.enemies.length > 0) return;

    if (room.type === 'combat' && room.wave < room.totalWaves) {
      room.wave += 1;
      this.enemies = buildWaveSpawns(room, this.floor, this.rng, this.player);
      this.showToast(`⚠ OLEADA ${room.wave} EMERGIENDO`, 1.6);
      return;
    }

    room.cleared = true;
    this.runStats.roomsCleared += 1;
    this.player.onRoomClear();
    this.player.addMentalPotential(3.0, this);
    this.audio.playRoomClear();

    if (room.type === 'boss') {
      this.projectiles = this.projectiles.filter((p) => p.owner === 'player');
      room.interactables.push({
        type: 'upgrade_terminal',
        x: ROOM_W / 2 - 90,
        y: ROOM_H / 2,
        radius: 30,
        used: false,
        label: 'Pulsa [E] — Altar de Sinapsis del Guardián',
      });
      room.interactables.push({
        type: 'next_floor',
        x: ROOM_W / 2 + 90,
        y: ROOM_H / 2,
        radius: 34,
        used: false,
        label:
          this.floor === 3
            ? 'Pulsa [E] — Alcanzar la Cúpula del Cénit (Victoria / Infinito)'
            : `Pulsa [E] — Avanzar al Sector 0${this.floor + 1}`,
      });
      this.showToast('✦ GUARDIÁN DERROTADO — ALTAR Y PORTAL DESBLOQUEADOS', 3.4);
    } else {
      if (this.runStats.roomsCleared % 2 === 0) {
        room.interactables.push({
          type: 'upgrade_terminal',
          x: ROOM_W / 2,
          y: ROOM_H / 2,
          radius: 28,
          used: false,
          label: 'Pulsa [E] — Altar de Sinapsis (Bendición)',
        });
        this.showToast('✓ RUINAS DESPEJADAS — ALTAR DE SINAPSIS ACTIVO', 2.2);
      } else {
        this._spawnPickup(ROOM_W / 2, ROOM_H / 2, 'credit', 12 + this.floor * 4);
        this.showToast('✓ RUINAS DESPEJADAS — +3% POTENCIAL MENTAL', 1.8);
      }
    }
  }

  _interactWith(it) {
    if (it.used) return;
    if (it.type === 'upgrade_terminal') {
      this.activeUpgradeTerminal = it;
      this.currentUpgradeOffer = rollUpgrades(this.player, this.rng, 3);
      if (this.currentUpgradeOffer.length === 0) {
        it.used = true;
        this.player.heal(40, this);
        this.player.addMentalPotential(5, this);
        this.showToast('Todas las Sinapsis completas — +40 HP y +5% PSI', 2.2);
        return;
      }
      this.state = 'upgrade';
      this.ui.openUpgradeModal(this.currentUpgradeOffer, this.rerollCost);
    } else if (it.type === 'shop_kiosk') {
      this.state = 'shop';
      this.ui.openShopModal(this.currentRoom.shopItems || []);
    } else if (it.type === 'next_floor') {
      if (this.floor === 3) {
        this._endRun(true);
      } else {
        this._enterFloor(this.floor + 1);
      }
    }
  }

  selectUpgrade(upg) {
    this.player.applyUpgrade(upg, this);
    if (this.activeUpgradeTerminal) {
      this.activeUpgradeTerminal.used = true;
      this.activeUpgradeTerminal = null;
    }
    this.audio.playUpgrade();
    this.ui.refreshModsBar();
    this.state = 'playing';
    this.ui.showOnlyOverlay(null);
    this.showToast(`✦ SINAPSIS ACTIVADA: ${upg.name.toUpperCase()} (+5% PSI)`, 2.3);
  }

  rerollUpgradeOffer() {
    if (this.player.credits < this.rerollCost) return;
    this.player.credits -= this.rerollCost;
    this.rerollCost += 12;
    this.currentUpgradeOffer = rollUpgrades(this.player, this.rng, 3);
    this.audio.playPickup('credit');
    this.ui.openUpgradeModal(this.currentUpgradeOffer, this.rerollCost);
  }

  buyShopItem(item) {
    if (item.sold || this.player.credits < item.cost) return;
    this.player.credits -= item.cost;
    item.sold = true;
    this.audio.playUpgrade();

    if (item.type === 'heal') {
      this.player.heal(item.amount, this);
    } else if (item.type === 'potential') {
      this.player.addMentalPotential(item.amount, this);
    } else if (item.type === 'maxhp') {
      this.player.maxHp += item.amount;
      this.player.heal(item.amount, this);
    } else if (item.type === 'shield') {
      this.player.maxShield += item.amount;
      this.player.shield = this.player.maxShield;
    } else if (item.type === 'shards') {
      this.player.shardsRun += item.amount;
    } else if (item.type === 'upgrade') {
      this.activeUpgradeTerminal = null;
      this.currentUpgradeOffer = rollUpgrades(this.player, this.rng, 3);
      this.state = 'upgrade';
      this.ui.openUpgradeModal(this.currentUpgradeOffer, this.rerollCost);
      return;
    }

    this.ui.openShopModal(this.currentRoom.shopItems || []);
  }

  closeShop() {
    if (this.state === 'shop') {
      this.state = 'playing';
      this.ui.showOnlyOverlay(null);
    }
  }

  continueEndless() {
    this.state = 'playing';
    this.ui.showOnlyOverlay(null);
    this._enterFloor(this.floor + 1);
    this.showToast('∞ BRECHA ASTRAL ACTIVADA — MODO INFINITO', 2.8);
  }

  abandonRun() {
    this._endRun(false);
  }

  returnToHub(tab = 'deploy') {
    this.state = 'hub';
    this.ui.showOnlyOverlay('hub');
    this.ui.activateHubTab(tab);
  }

  _endRun(victory) {
    this.state = 'end';
    const floorBonus = this.floor * 7 + (victory ? 35 : 0);
    const totalShards = this.player.shardsRun + floorBonus;
    this.storage.recordRunEnd({
      floor: this.floor,
      shardsEarned: totalShards,
      victory,
      peakPotential: this.player.mentalPotential,
    });
    this.ui.openEndModal({
      victory,
      floor: this.floor,
      stats: this.runStats,
      shardsEarned: totalShards,
    });
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    const rawDt = clamp((now - this._lastTime) / 1000, 0, 0.05);
    this._lastTime = now;

    try {
      if (this.input.consumeMute()) this.toggleMute();
      if (this.input.consumePause()) {
        if (this.state === 'playing' || this.state === 'pause' || this.state === 'shop') {
          this.togglePause();
        }
      }

      if (this.state === 'playing') {
        this._accum += rawDt;
        while (this._accum >= FIXED_DT) {
          this._fixedUpdate(FIXED_DT);
          this._accum -= FIXED_DT;
        }
        this.ui.updateHUD(rawDt);
      } else {
        this.input.clearTransient();
      }

      this.renderer.render(this.ctx, this.viewW, this.viewH, this, rawDt);
    } catch (err) {
      console.error('[UMBRAL 70] Runtime error caught in loop:', err);
    }
  }

  _fixedUpdate(dt) {
    this.input.stepTimers(dt);
    this.input.updateWorldMouse(this.camera, this.viewW, this.viewH);

    if (this.hurtVignette > 0) this.hurtVignette = Math.max(0, this.hurtVignette - dt * 2.2);
    if (this.roomFade > 0) this.roomFade = Math.max(0, this.roomFade - dt * 2.8);
    if (this.doorCooldown > 0) this.doorCooldown = Math.max(0, this.doorCooldown - dt);

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.camera.update(
        dt,
        this.player.x,
        this.player.y,
        this.input.mouseWorld.x,
        this.input.mouseWorld.y,
        { width: ROOM_W, height: ROOM_H },
        this.viewW,
        this.viewH
      );
      this.fx.update(dt * 0.45);
      return;
    }

    this.runStats.time += dt;
    const room = this.currentRoom;
    const player = this.player;

    player.update(dt, this.input, room, this);

    this.camera.update(
      dt,
      player.x,
      player.y,
      this.input.mouseWorld.x,
      this.input.mouseWorld.y,
      { width: ROOM_W, height: ROOM_H },
      this.viewW,
      this.viewH
    );

    for (const e of this.enemies.slice()) {
      if (!e || e.hp <= 0) continue;
      if (e.isBoss) updateBoss(e, dt, player, room, this);
      else updateEnemy(e, dt, player, room, this);

      if (e.hp > 0 && e.spawnWarmup <= 0 && dist(e.x, e.y, player.x, player.y) < e.radius + player.radius) {
        player.takeDamage(e.contactDmg, this);
        if (e.type === 'swarmer' && e.hp > 0) {
          this._killEnemy(e);
        }
      }
    }

    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i];
        const b = this.enemies[j];
        const minD = a.radius + b.radius;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          if (!a.isBoss && a.type !== 'turret') {
            a.x -= nx * push;
            a.y -= ny * push;
          }
          if (!b.isBoss && b.type !== 'turret') {
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }
    }

    const blades = player.getOrbitalBladePositions();
    if (blades.length > 0) {
      const bladeDmg = 18 * player.mods.damageMult * player.potentialDamageBonus;
      for (const blade of blades) {
        for (const e of this.enemies.slice()) {
          if (!e || e.hp <= 0 || e.spawnWarmup > 0 || e.orbitalHitCd > 0) continue;
          if (dist(blade.x, blade.y, e.x, e.y) < blade.radius + e.radius) {
            e.orbitalHitCd = 0.28;
            this.damageEnemy(e, bladeDmg, false, {
              hitAngle: angleBetween(player.x, player.y, e.x, e.y),
              knockback: 140,
            });
          }
        }
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const p = this.projectiles[i];
          if (p.owner === 'enemy' && dist(blade.x, blade.y, p.x, p.y) < blade.radius + p.radius + 3) {
            this.fx.spawnBurst(p.x, p.y, 4, { color: '#2ee6c5', glow: 'cyan', speedMax: 100 });
            this.projectiles.splice(i, 1);
          }
        }
      }
    }

    for (let i = room.mines.length - 1; i >= 0; i--) {
      const m = room.mines[i];
      m.life -= dt;
      if (m.armTimer > 0) m.armTimer -= dt;
      if (m.life <= 0) {
        room.mines.splice(i, 1);
        continue;
      }
      if (m.armTimer <= 0) {
        const triggered = this.enemies.some(
          (e) => e.spawnWarmup <= 0 && dist(m.x, m.y, e.x, e.y) <= m.triggerRadius + e.radius
        );
        if (triggered) {
          this.audio.playExplosion();
          this.camera.addTrauma(0.32);
          this.triggerNova(m.x, m.y, m.blastRadius, m.damage, '#2ee6c5', true, false, false);
          room.mines.splice(i, 1);
        }
      }
    }

    this._updateProjectiles(dt, room);
    this._updatePickups(dt, room);
    this.fx.update(dt);
    this._checkRoomWaveProgression();

    this.nearbyInteractable = null;
    for (const it of room.interactables) {
      if (!it.used && dist(player.x, player.y, it.x, it.y) <= it.radius + player.radius + 24) {
        this.nearbyInteractable = it;
        break;
      }
    }
    if (this.input.consumeInteract() && this.nearbyInteractable) {
      this._interactWith(this.nearbyInteractable);
    }

    if (room.cleared && this.doorCooldown <= 0) {
      for (const [dir, targetKey] of Object.entries(room.doors)) {
        const trigger = getDoorTriggerRect(dir);
        if (circleIntersectsRect(player.x, player.y, player.radius, trigger)) {
          this._enterRoom(targetKey, DIRS[dir].opp);
          break;
        }
      }
    }

    if (player.hp <= 0) {
      this._endRun(false);
    }
  }

  _updateProjectiles(dt, room) {
    const player = this.player;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      if (p.homing && p.owner === 'player' && this.enemies.length > 0) {
        let best = null;
        let bestD = 520;
        for (const e of this.enemies) {
          if (e.spawnWarmup > 0) continue;
          const d = dist(p.x, p.y, e.x, e.y);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        if (best) {
          const spd = Math.hypot(p.vx, p.vy);
          const curAng = Math.atan2(p.vy, p.vx);
          const targetAng = angleBetween(p.x, p.y, best.x, best.y);
          let diff = targetAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const newAng = curAng + clamp(diff, -p.turnRate * dt, p.turnRate * dt);
          p.vx = Math.cos(newAng) * spd;
          p.vy = Math.sin(newAng) * spd;
        }
      }

      const stepX = p.vx * dt;
      const stepY = p.vy * dt;
      p.x += stepX;
      p.y += stepY;
      p.rangeLeft -= Math.hypot(stepX, stepY);

      if (p.rangeLeft <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let hitWallX = p.x - p.radius < WALL_T || p.x + p.radius > ROOM_W - WALL_T;
      let hitWallY = p.y - p.radius < WALL_T || p.y + p.radius > ROOM_H - WALL_T;
      if (hitWallX || hitWallY) {
        if (p.bouncesLeft > 0) {
          p.bouncesLeft -= 1;
          p.damage *= 1.18;
          if (hitWallX) {
            p.vx = -p.vx;
            p.x = clamp(p.x, WALL_T + p.radius, ROOM_W - WALL_T - p.radius);
          }
          if (hitWallY) {
            p.vy = -p.vy;
            p.y = clamp(p.y, WALL_T + p.radius, ROOM_H - WALL_T - p.radius);
          }
          this.fx.spawnBurst(p.x, p.y, 4, { color: p.color, glow: p.glow, speedMax: 130 });
        } else {
          this.fx.spawnBurst(p.x, p.y, 4, { color: p.color, glow: p.glow, speedMax: 120 });
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      let destroyedByObstacle = false;
      for (const obs of room.obstacles) {
        if (circleIntersectsRect(p.x, p.y, p.radius, obs)) {
          if (p.bouncesLeft > 0) {
            p.bouncesLeft -= 1;
            p.damage *= 1.18;
            const cx = obs.x + obs.w / 2;
            const cy = obs.y + obs.h / 2;
            const dx = (p.x - cx) / (obs.w / 2);
            const dy = (p.y - cy) / (obs.h / 2);
            if (Math.abs(dx) > Math.abs(dy)) p.vx = -p.vx;
            else p.vy = -p.vy;
            p.x += p.vx * dt * 2;
            p.y += p.vy * dt * 2;
          } else {
            destroyedByObstacle = true;
          }
          this.fx.spawnBurst(p.x, p.y, 4, { color: p.color, glow: p.glow, speedMax: 120 });
          break;
        }
      }
      if (destroyedByObstacle) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.owner === 'player') {
        let hitBarrel = false;
        for (const barrel of room.barrels) {
          if (!barrel.exploded && dist(p.x, p.y, barrel.x, barrel.y) <= p.radius + barrel.radius) {
            barrel.hp -= p.damage;
            this.fx.spawnBurst(p.x, p.y, 6, { color: '#ff6b1a', glow: 'orange', speedMax: 150 });
            if (barrel.hp <= 0) this.detonateBarrel(barrel);
            hitBarrel = true;
            break;
          }
        }
        if (hitBarrel && p.pierceLeft <= 0) {
          this.projectiles.splice(i, 1);
          continue;
        }

        let consumed = false;
        for (const e of this.enemies.slice()) {
          if (!e || e.hp <= 0 || e.spawnWarmup > 0 || p.hitIds.has(e.id)) continue;
          if (dist(p.x, p.y, e.x, e.y) <= p.radius + e.radius) {
            p.hitIds.add(e.id);
            const ang = Math.atan2(p.vy, p.vx);
            this.damageEnemy(e, p.damage, p.crit, {
              triggerHooks: true,
              hitAngle: ang,
              knockback: p.knockback,
            });
            if (p.pierceLeft > 0) {
              p.pierceLeft -= 1;
            } else {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (!player.isInvulnerable && dist(p.x, p.y, player.x, player.y) <= p.radius + player.radius - 2) {
          player.takeDamage(p.damage, this);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  _updatePickups(dt, room) {
    const player = this.player;
    const magnetDist = room.cleared ? 360 : 125;

    for (let i = room.pickups.length - 1; i >= 0; i--) {
      const pk = room.pickups[i];
      const damp = Math.pow(0.88, dt * 60);
      pk.vx *= damp;
      pk.vy *= damp;

      const d = dist(pk.x, pk.y, player.x, player.y);
      if (d < magnetDist) {
        const ang = angleBetween(pk.x, pk.y, player.x, player.y);
        const pull = room.cleared ? 620 : 340;
        pk.vx += Math.cos(ang) * pull * dt * 8;
        pk.vy += Math.sin(ang) * pull * dt * 8;
      }

      pk.x = clamp(pk.x + pk.vx * dt, WALL_T + 14, ROOM_W - WALL_T - 14);
      pk.y = clamp(pk.y + pk.vy * dt, WALL_T + 14, ROOM_H - WALL_T - 14);

      if (d < player.radius + pk.radius + 6) {
        if (pk.kind === 'credit') {
          player.credits += pk.value;
          this.audio.playPickup('credit');
          this.fx.spawnDamageText(pk.x, pk.y, `+${pk.value}◈`, { color: '#ffd166', size: 12 });
        } else if (pk.kind === 'shard') {
          player.shardsRun += pk.value;
          this.audio.playPickup('shard');
          this.fx.spawnDamageText(pk.x, pk.y, `+${pk.value}✦`, { color: '#e2b8ff', size: 13 });
        } else if (pk.kind === 'heal') {
          player.heal(pk.value, this);
          this.audio.playPickup('heal');
        }
        room.pickups.splice(i, 1);
      }
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__umbral70 = new Umbral70Game();
});
