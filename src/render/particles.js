// UMBRAL 70 — Visual FX Manager + Zero-GC Ambient Embers Pool
import { ROOM_W, ROOM_H, WALL_T } from '../dungeon/generator.js';

const MAX_PARTICLES = 600;
const AMBIENT_COUNT = 38;

export class EffectsManager {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
    this.slashArcs = [];
    this.afterimages = [];
    this.lightningArcs = [];
    this.floatingTexts = [];
    this.decals = [];
    this.ambientTime = 0;

    // Pre-allocated zero-GC ambient floating embers/motes pool
    this.ambientPool = [];
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      this.ambientPool.push({
        x: WALL_T + Math.random() * (ROOM_W - WALL_T * 2),
        y: WALL_T + Math.random() * (ROOM_H - WALL_T * 2),
        vx: 10 + Math.random() * 18,
        vy: -(12 + Math.random() * 24),
        size: 1.5 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        amp: 8 + Math.random() * 16,
        alpha: 0.25 + Math.random() * 0.5,
        bright: i % 4 === 0,
      });
    }
  }

  clearRoomFX() {
    this.particles.length = 0;
    this.shockwaves.length = 0;
    this.slashArcs.length = 0;
    this.afterimages.length = 0;
    this.lightningArcs.length = 0;
    this.floatingTexts.length = 0;
    this.decals.length = 0;

    for (let i = 0; i < this.ambientPool.length; i++) {
      const m = this.ambientPool[i];
      m.x = WALL_T + Math.random() * (ROOM_W - WALL_T * 2);
      m.y = WALL_T + Math.random() * (ROOM_H - WALL_T * 2);
    }
  }

  spawnSlashArc(x, y, angle, radius, arcWidth = 1.6, color = '#2ee6c5', flip = 1) {
    this.slashArcs.push({
      x,
      y,
      angle,
      radius,
      arcWidth,
      color,
      flip,
      life: 0.17,
      maxLife: 0.17,
    });
  }

  spawnBurst(x, y, count, options = {}) {
    const {
      color = '#2ee6c5',
      glow = 'cyan',
      speedMin = 60,
      speedMax = 260,
      sizeMin = 2,
      sizeMax = 4.5,
      lifeMin = 0.2,
      lifeMax = 0.55,
      angle = null,
      spread = Math.PI * 2,
      drag = 0.92,
    } = options;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      const a = angle === null ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * spread;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        life,
        maxLife: life,
        color,
        glow,
        drag,
      });
    }
  }

  spawnShockwave(x, y, maxRadius, color = '#2ee6c5', duration = 0.32, lineWidth = 4) {
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
      lineWidth,
    });
  }

  spawnAfterimage(x, y, angle, radius, color = '#2ee6c5', facing = 1) {
    this.afterimages.push({
      x,
      y,
      angle,
      radius,
      color,
      facing,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  spawnLightning(x1, y1, x2, y2, color = '#2ee6c5') {
    const segments = 5;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = 14;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter * 2,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter * 2,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightningArcs.push({
      pts,
      color,
      life: 0.16,
      maxLife: 0.16,
    });
  }

  spawnDamageText(x, y, text, { color = '#ffffff', size = 14, crit = false } = {}) {
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 10,
      vy: crit ? -64 : -46,
      text: String(text),
      color: crit ? '#ffe066' : color,
      size: crit ? size + 5 : size,
      crit,
      life: crit ? 0.8 : 0.58,
      maxLife: crit ? 0.8 : 0.58,
    });
  }

  spawnDecal(x, y, radius, color = 'rgba(255, 107, 26, 0.2)') {
    if (this.decals.length > 40) this.decals.shift();
    this.decals.push({ x, y, radius, color });
  }

  update(dt) {
    this.ambientTime += dt;
    const minX = WALL_T;
    const maxX = ROOM_W - WALL_T;
    const minY = WALL_T;
    const maxY = ROOM_H - WALL_T;

    for (let i = 0; i < this.ambientPool.length; i++) {
      const m = this.ambientPool[i];
      m.x += (m.vx + Math.sin(this.ambientTime * 1.4 + m.phase) * m.amp) * dt;
      m.y += m.vy * dt;
      if (m.x > maxX) m.x = minX;
      else if (m.x < minX) m.x = maxX;
      if (m.y < minY) m.y = maxY;
      else if (m.y > maxY) m.y = minY;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      s.radius = 8 + (s.maxRadius - 8) * eased;
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.92, dt * 60);
    }
  }
}
