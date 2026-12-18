// Layered 60 FPS Cyberpunk Neon Canvas 2D Renderer with additive pre-rendered bloom
import { GlowCache } from './glowCache.js';
import { ROOM_W, ROOM_H, WALL_T, getDoorRect } from '../dungeon/generator.js';

export class Renderer {
  constructor() {
    this.glow = new GlowCache();
    this.time = 0;
  }

  render(ctx, viewW, viewH, game, dt) {
    this.time += dt;
    ctx.save();
    ctx.fillStyle = '#050812';
    ctx.fillRect(0, 0, viewW, viewH);

    // If on Hub without active game, draw ambient neon grid showcase
    if (!game.currentRoom || !game.player) {
      this._drawAmbientBackdrop(ctx, viewW, viewH);
      ctx.restore();
      return;
    }

    const cam = game.camera;
    const room = game.currentRoom;
    const player = game.player;

    // Camera transform
    ctx.translate(viewW / 2 + cam.shakeX, viewH / 2 + cam.shakeY);
    if (cam.shakeRot !== 0) ctx.rotate(cam.shakeRot);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // 1. Floor & cyber grid
    this._drawRoomFloor(ctx, room);

    // 2. Floor decals (scorch marks)
    for (const d of game.fx.decals) {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Walls & Doors
    this._drawWallsAndDoors(ctx, room, game.dungeon);

    // 4. Obstacles (2.5D beveled neon pillars)
    for (const obs of room.obstacles) {
      this._drawObstacle(ctx, obs);
    }

    // 5. Interactables (Terminals, Shop, Sector Portal)
    for (const it of room.interactables) {
      this._drawInteractable(ctx, it);
    }

    // 6. Explosive barrels & player phantom mines
    for (const b of room.barrels) {
      if (!b.exploded) this._drawBarrel(ctx, b);
    }
    for (const m of room.mines) {
      this._drawMine(ctx, m);
    }

    // 7. Pickups (Credits, Shards, Med-Nanites)
    for (const p of room.pickups) {
      this._drawPickup(ctx, p);
    }

    // 8. Dash Afterimages
    for (const a of game.fx.afterimages) {
      const alpha = (a.life / a.maxLife) * 0.48;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(a.x, a.y);
      ctx.rotate(a.angle);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(0, 0, a.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Enemy telegraphs (under entities)
    for (const e of game.enemies) {
      this._drawEnemyTelegraph(ctx, e);
    }

    // 10. Entities: Enemies & Bosses
    for (const e of game.enemies) {
      if (e.spawnWarmup > 0) {
        this._drawSpawnPortal(ctx, e);
      } else {
        this._drawEnemy(ctx, e);
      }
    }

    // 11. Player & Orbital Blades
    this._drawPlayer(ctx, player);

    // 12. Projectiles (solid cores)
    for (const p of game.projectiles) {
      this._drawProjectileCore(ctx, p);
    }

    // 13. Additive Neon Bloom Layer (fast drawImage glow sprites)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Player glow
    this.glow.drawGlow(ctx, player.isDashing ? 'white' : 'cyan', player.x, player.y, player.isDashing ? 42 : 34, 0.55);

    // Orbital blades glow
    for (const blade of player.getOrbitalBladePositions()) {
      this.glow.drawGlow(ctx, 'cyan', blade.x, blade.y, 24, 0.6);
    }

    // Barrels glow
    for (const b of room.barrels) {
      if (!b.exploded) this.glow.drawGlow(ctx, 'amber', b.x, b.y, 34, 0.45);
    }

    // Interactables glow
    for (const it of room.interactables) {
      if (!it.used) {
        const gCol = it.type === 'shop_kiosk' ? 'amber' : it.type === 'next_floor' ? 'cyan' : 'lime';
        this.glow.drawGlow(ctx, gCol, it.x, it.y, 62 + Math.sin(this.time * 4) * 6, 0.55);
      }
    }

    // Pickups glow
    for (const p of room.pickups) {
      const gCol = p.kind === 'shard' ? 'violet' : p.kind === 'heal' ? 'lime' : 'amber';
      this.glow.drawGlow(ctx, gCol, p.x, p.y, 20, 0.52);
    }

    // Enemies glow
    for (const e of game.enemies) {
      if (e.spawnWarmup <= 0) {
        this.glow.drawGlow(ctx, e.hitFlash > 0 ? 'white' : e.glow, e.x, e.y, e.radius * 2.25, e.isBoss ? 0.65 : 0.48);
      }
    }

    // Projectiles glow
    for (const p of game.projectiles) {
      this.glow.drawGlow(ctx, p.glow || 'cyan', p.x, p.y, p.radius * 3.4, 0.72);
    }

    // Particles
    for (const pt of game.fx.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      this.glow.drawGlow(ctx, pt.glow || 'cyan', pt.x, pt.y, pt.size * 3.1, alpha * 0.7);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.globalAlpha = 1;
    }

    // Shockwaves
    for (const s of game.fx.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = s.lineWidth * alpha + 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Lightning arcs
    for (const arc of game.fx.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      arc.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }

    ctx.restore();

    // 14. Floating damage numbers
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of game.fx.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px Consolas, monospace`;
      ctx.fillStyle = '#04060d';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 15. Custom Neon Aim Reticle in world space
    if (game.state === 'playing') {
      this._drawReticle(ctx, game.input.mouseWorld.x, game.input.mouseWorld.y, player);
    }

    ctx.restore();

    // 16. Screen-space hurt vignette & room transition fade
    if (game.hurtVignette > 0.01) {
      const grad = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.3,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.72
      );
      grad.addColorStop(0, 'rgba(255, 20, 90, 0)');
      grad.addColorStop(1, `rgba(255, 25, 100, ${game.hurtVignette * 0.55})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (game.roomFade > 0.01) {
      ctx.fillStyle = `rgba(4, 7, 16, ${game.roomFade})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  _drawAmbientBackdrop(ctx, w, h) {
    const step = 48;
    const offset = (this.time * 18) % step;
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offset; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = offset; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.glow.drawGlow(ctx, 'cyan', w * 0.25, h * 0.35, 260, 0.22);
    this.glow.drawGlow(ctx, 'magenta', w * 0.76, h * 0.65, 280, 0.2);
    ctx.restore();
  }

  _drawRoomFloor(ctx, room) {
    // Deep dark floor
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(WALL_T, WALL_T, ROOM_W - WALL_T * 2, ROOM_H - WALL_T * 2);

    // Subtle cyber tile grid
    const grid = 52;
    ctx.strokeStyle = room.type === 'boss' ? 'rgba(255, 42, 133, 0.08)' : 'rgba(0, 240, 255, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = WALL_T; x <= ROOM_W - WALL_T; x += grid) {
      ctx.moveTo(x, WALL_T);
      ctx.lineTo(x, ROOM_H - WALL_T);
    }
    for (let y = WALL_T; y <= ROOM_H - WALL_T; y += grid) {
      ctx.moveTo(WALL_T, y);
      ctx.lineTo(ROOM_W - WALL_T, y);
    }
    ctx.stroke();

    // Center floor emblem
    ctx.save();
    ctx.translate(ROOM_W / 2, ROOM_H / 2);
    ctx.strokeStyle =
      room.type === 'boss'
        ? 'rgba(255, 42, 133, 0.22)'
        : room.type === 'shop'
        ? 'rgba(255, 184, 0, 0.22)'
        : room.type === 'treasure'
        ? 'rgba(57, 255, 136, 0.22)'
        : 'rgba(0, 240, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawWallsAndDoors(ctx, room, dungeon) {
    // Outer wall chassis
    ctx.fillStyle = '#111a30';
    ctx.fillRect(0, 0, ROOM_W, WALL_T);
    ctx.fillRect(0, ROOM_H - WALL_T, ROOM_W, WALL_T);
    ctx.fillRect(0, 0, WALL_T, ROOM_H);
    ctx.fillRect(ROOM_W - WALL_T, 0, WALL_T, ROOM_H);

    // Neon inner trim
    ctx.strokeStyle = room.cleared ? 'rgba(0, 240, 255, 0.55)' : 'rgba(255, 42, 133, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(WALL_T, WALL_T, ROOM_W - WALL_T * 2, ROOM_H - WALL_T * 2);

    // Doors
    for (const [dir, targetKey] of Object.entries(room.doors)) {
      const rect = getDoorRect(dir);
      const target = dungeon.rooms.get(targetKey);

      let doorColor = '#00f0ff';
      if (target) {
        if (target.type === 'boss') doorColor = '#ff2a85';
        else if (target.type === 'shop') doorColor = '#ffb800';
        else if (target.type === 'treasure') doorColor = '#39ff88';
      }

      if (room.cleared) {
        // Open glowing passage
        ctx.fillStyle = '#050812';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

        ctx.strokeStyle = doorColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);

        // Pulsing directional chevron
        const pulse = 0.55 + Math.sin(this.time * 5) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = doorColor;
        ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
        const rot = dir === 'N' ? -Math.PI / 2 : dir === 'S' ? Math.PI / 2 : dir === 'W' ? Math.PI : 0;
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -9);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-7, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        // Locked laser barrier
        ctx.fillStyle = 'rgba(255, 42, 133, 0.2)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.strokeStyle = '#ff2a85';
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (dir === 'N' || dir === 'S') {
          const y = dir === 'N' ? WALL_T - 4 : ROOM_H - WALL_T + 4;
          ctx.moveTo(rect.x, y);
          ctx.lineTo(rect.x + rect.w, y);
        } else {
          const x = dir === 'W' ? WALL_T - 4 : ROOM_W - WALL_T + 4;
          ctx.moveTo(x, rect.y);
          ctx.lineTo(x, rect.y + rect.h);
        }
        ctx.stroke();
      }
    }
  }

  _drawObstacle(ctx, o) {
    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);

    // Body
    ctx.fillStyle = '#14203b';
    ctx.fillRect(o.x, o.y, o.w, o.h);

    // Top beveled highlight
    ctx.fillStyle = '#1c2d52';
    ctx.fillRect(o.x + 4, o.y + 4, o.w - 8, o.h - 10);

    // Neon rim
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(o.x, o.y, o.w, o.h);
  }

  _drawBarrel(ctx, b) {
    const pulse = 0.75 + Math.sin(this.time * 6 + b.x) * 0.25;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = '#2b1608';
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffb800';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = `rgba(255, 184, 0, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawMine(ctx, m) {
    const pulse = 0.5 + Math.sin(this.time * 12) * 0.5;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, m.triggerRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0e1b33';
    ctx.beginPath();
    ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pulse > 0.5 ? '#00f0ff' : '#ff2a85';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawInteractable(ctx, it) {
    ctx.save();
    ctx.translate(it.x, it.y);
    const pulse = Math.sin(this.time * 4) * 4;

    if (it.type === 'next_floor') {
      // Swirling extraction portal
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, it.radius + pulse * 0.5, 0, Math.PI * 1.65);
      ctx.stroke();

      ctx.rotate(-this.time * 3.4);
      ctx.strokeStyle = '#39ff88';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, it.radius * 0.65, 0, Math.PI * 1.5);
      ctx.stroke();
    } else {
      const col = it.used ? '#475569' : it.type === 'shop_kiosk' ? '#ffb800' : '#39ff88';
      ctx.fillStyle = '#0e172a';
      ctx.beginPath();
      ctx.arc(0, 0, it.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.stroke();

      if (!it.used) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, it.radius + 8 + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = col;
      ctx.font = '900 18px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.type === 'shop_kiosk' ? '◈' : '⚡', 0, 1);
    }
    ctx.restore();
  }

  _drawPickup(ctx, p) {
    const bob = Math.sin(this.time * 6 + p.x) * 2.5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    if (p.kind === 'credit') {
      ctx.fillStyle = '#ffb800';
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
    } else if (p.kind === 'shard') {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      // Med-nanite cross
      ctx.fillStyle = '#39ff88';
      ctx.fillRect(-3, -7, 6, 14);
      ctx.fillRect(-7, -3, 14, 6);
    }
    ctx.restore();
  }

  _drawSpawnPortal(ctx, e) {
    const progress = 1 - e.spawnWarmup / (e.isBoss ? 0.85 : 0.55);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * (1.8 - progress * 0.8), 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.25 + progress * 0.4;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * progress, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawEnemyTelegraph(ctx, e) {
    if (!e.telegraph) return;
    const t = e.telegraph;
    const urgency = 1 - t.timer / t.maxTimer;

    if (t.type === 'laser') {
      ctx.save();
      ctx.strokeStyle = urgency > 0.72 ? '#ffffff' : '#ff1e56';
      ctx.globalAlpha = 0.35 + urgency * 0.65;
      ctx.lineWidth = 1.5 + urgency * 2.4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(t.angle) * 900, e.y + Math.sin(t.angle) * 900);
      ctx.stroke();
      ctx.restore();
    } else if (t.type === 'lunge') {
      ctx.save();
      ctx.strokeStyle = '#ff2a85';
      ctx.globalAlpha = 0.4 + urgency * 0.5;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(t.angle) * 165, e.y + Math.sin(t.angle) * 165);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawEnemy(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);

    const fill = e.hitFlash > 0 ? '#ffffff' : e.chillTimer > 0 ? '#38bdf8' : '#130c1f';
    const stroke = e.hitFlash > 0 ? '#ffffff' : e.chillTimer > 0 ? '#7dd3fc' : e.color;

    ctx.save();
    ctx.rotate(e.isBoss ? e.spinAngle : e.angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = e.isBoss ? 3.5 : 2.5;

    if (e.isBoss) {
      // Multi-layered imposing geometric boss
      this._polygon(ctx, 8, e.radius);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(-e.spinAngle * 2);
      ctx.strokeStyle = e.phase === 2 ? '#ffb800' : '#ffffff';
      ctx.lineWidth = 2;
      this._polygon(ctx, 4, e.radius * 0.58);
      ctx.stroke();

      ctx.fillStyle = e.phase === 2 ? '#ffb800' : e.color;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(e.radius + 4, 0);
      ctx.lineTo(0, e.radius * 0.82);
      ctx.lineTo(-e.radius, 0);
      ctx.lineTo(0, -e.radius * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.shape === 'tri') {
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(-e.radius, e.radius * 0.9);
      ctx.lineTo(-e.radius * 0.5, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.shape === 'hex' || e.shape === 'heavy') {
      this._polygon(ctx, 6, e.radius);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = stroke;
      ctx.fillRect(0, -3, e.radius + 4, 6);
    } else if (e.shape === 'oct') {
      this._polygon(ctx, 8, e.radius);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Swarmer orb
      const pulse = 1 + Math.sin(this.time * 16) * 0.12;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Small HP bar above non-boss damaged enemies
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = e.radius * 2.2;
      const bh = 4;
      const bx = -bw / 2;
      const by = -e.radius - 11;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = e.color;
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }

    ctx.restore();
  }

  _drawPlayer(ctx, player) {
    // Draw orbiting plasma blades
    for (const blade of player.getOrbitalBladePositions()) {
      ctx.save();
      ctx.translate(blade.x, blade.y);
      ctx.rotate(blade.angle + this.time * 8);
      ctx.fillStyle = '#00f0ff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      this._polygon(ctx, 3, blade.radius);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Invuln blink
    if (player.invulnTimer > 0 && !player.isDashing && Math.floor(this.time * 24) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    // Shield ring aura
    if (player.shield > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(player.aimAngle);

    // Weapon barrel
    ctx.fillStyle = player.weapon.color;
    ctx.fillRect(6, -3.5, 16, 7);

    // Operator sleek cyber chassis
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#0b182e';
    ctx.strokeStyle = player.isDashing ? '#ffffff' : '#00f0ff';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(player.radius + 3, 0);
    ctx.lineTo(-player.radius * 0.85, player.radius * 0.88);
    ctx.lineTo(-player.radius * 0.45, 0);
    ctx.lineTo(-player.radius * 0.85, -player.radius * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing visor core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawProjectileCore(ctx, p) {
    ctx.save();
    const ang = Math.atan2(p.vy, p.vx);
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);

    // Elongated energy bolt
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.45, p.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawReticle(ctx, x, y, player) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = player.weapon.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(14, 0);
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();
  }

  _polygon(ctx, sides, radius) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
}
