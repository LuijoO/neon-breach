// UMBRAL 70 — Hades-inspired Post-Apocalyptic Arcane Renderer (2.5D ruins, flickering braziers, Kael character sprite & slash arcs)
import { GlowCache } from './glowCache.js';
import { ROOM_W, ROOM_H, WALL_T, getDoorRect } from '../dungeon/generator.js';

const SECTOR_THEMES = [
  {
    bg: '#0b070a',
    floor: '#191216',
    tileLine: 'rgba(212, 168, 67, 0.08)',
    wall: '#2b1c22',
    wallTrim: '#d4a843',
    wallAlert: '#ff3b6b',
    pillar: '#352328',
    pillarTop: '#4a3136',
    pillarRim: 'rgba(212, 168, 67, 0.5)',
    brazier: '#ff6b1a',
    brazierGlow: 'orange',
    seal: 'rgba(212, 168, 67, 0.16)',
  },
  {
    bg: '#060c0e',
    floor: '#101c1d',
    tileLine: 'rgba(46, 230, 197, 0.08)',
    wall: '#192c2e',
    wallTrim: '#2ee6c5',
    wallAlert: '#ff3b6b',
    pillar: '#1f3638',
    pillarTop: '#2c4c4e',
    pillarRim: 'rgba(46, 230, 197, 0.48)',
    brazier: '#2ee6c5',
    brazierGlow: 'cyan',
    seal: 'rgba(46, 230, 197, 0.16)',
  },
  {
    bg: '#090611',
    floor: '#161021',
    tileLine: 'rgba(180, 92, 255, 0.09)',
    wall: '#261a38',
    wallTrim: '#d4a843',
    wallAlert: '#ff3b6b',
    pillar: '#302045',
    pillarTop: '#422c5e',
    pillarRim: 'rgba(212, 168, 67, 0.55)',
    brazier: '#b45cff',
    brazierGlow: 'violet',
    seal: 'rgba(180, 92, 255, 0.18)',
  },
];

export class Renderer {
  constructor() {
    this.glow = new GlowCache();
    this.time = 0;
  }

  _themeFor(floor) {
    return SECTOR_THEMES[(Math.max(1, floor) - 1) % SECTOR_THEMES.length];
  }

  render(ctx, viewW, viewH, game, dt) {
    if (viewW <= 0 || viewH <= 0) return;
    this.time += dt;
    const theme = this._themeFor(game.floor || 1);

    ctx.save();
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, viewW, viewH);

    if (!game.currentRoom || !game.player) {
      this._drawAmbientBackdrop(ctx, viewW, viewH);
      ctx.restore();
      return;
    }

    const cam = game.camera;
    const room = game.currentRoom;
    const player = game.player;

    ctx.translate(viewW / 2 + cam.shakeX, viewH / 2 + cam.shakeY);
    if (cam.shakeRot !== 0) ctx.rotate(cam.shakeRot);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // 1. Stone floor, cracks & rotating arcane seal
    this._drawRoomFloor(ctx, room, theme);

    // 2. Floor scorch decals
    for (const d of game.fx.decals) {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Ruined walls, ornate doors & corner fire braziers
    this._drawWallsAndDoors(ctx, room, game.dungeon, theme);
    const braziers = this._getBraziers();
    for (const br of braziers) {
      this._drawBrazier(ctx, br, theme);
    }

    // 4. Beveled stone pillars
    for (const obs of room.obstacles) {
      this._drawObstacle(ctx, obs, theme);
    }

    // 5. Interactables (Altar de Sinapsis, Mercader, Portal)
    for (const it of room.interactables) {
      this._drawInteractable(ctx, it);
    }

    // 6. Explosive ember urns/barrels & astral mines
    for (const b of room.barrels) {
      if (!b.exploded) this._drawBarrel(ctx, b);
    }
    for (const m of room.mines) {
      this._drawMine(ctx, m);
    }

    // 7. Pickups
    for (const p of room.pickups) {
      this._drawPickup(ctx, p);
    }

    // 8. Paso Astral Afterimages
    for (const a of game.fx.afterimages) {
      const alpha = (a.life / a.maxLife) * 0.45;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(a.x, a.y);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(0, 0, a.radius * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Enemy telegraphs
    for (const e of game.enemies) {
      this._drawEnemyTelegraph(ctx, e);
    }

    // 10. Enemies & Bosses
    for (const e of game.enemies) {
      if (e.spawnWarmup > 0) this._drawSpawnPortal(ctx, e);
      else this._drawEnemy(ctx, e);
    }

    // 11. Kael (young male psychic protagonist + cloak + mental potential aura)
    this._drawKael(ctx, player);

    // 12. Hades-style Crescent Melee Slash Arcs
    for (const sl of game.fx.slashArcs) {
      this._drawSlashArc(ctx, sl);
    }

    // 13. Projectiles
    for (const p of game.projectiles) {
      this._drawProjectileCore(ctx, p);
    }

    // 14. Additive Glow & Bloom Layer
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Brazier fire halos
    const flicker = 0.55 + Math.sin(this.time * 9.5) * 0.12 + Math.cos(this.time * 15) * 0.06;
    for (const br of braziers) {
      this.glow.drawGlow(ctx, theme.brazierGlow, br.x, br.y, 76, flicker);
    }

    // Kael aura glow (scales with Mental Potential!)
    const kaelGlowCol = player.mentalPotential >= 70 ? 'amber' : player.mentalPotential >= 50 ? 'violet' : 'cyan';
    const kaelGlowR = 34 + player.potentialTier * 10 + (player.isDashing ? 14 : 0);
    this.glow.drawGlow(ctx, player.isDashing ? 'white' : kaelGlowCol, player.x, player.y, kaelGlowR, 0.56);

    // Orbital runes glow
    for (const blade of player.getOrbitalBladePositions()) {
      this.glow.drawGlow(ctx, player.mentalPotential >= 70 ? 'amber' : 'cyan', blade.x, blade.y, 24, 0.62);
    }

    for (const b of room.barrels) {
      if (!b.exploded) this.glow.drawGlow(ctx, 'orange', b.x, b.y, 34, 0.45);
    }

    for (const it of room.interactables) {
      if (!it.used) {
        const gCol = it.type === 'shop_kiosk' ? 'amber' : it.type === 'next_floor' ? 'violet' : 'cyan';
        this.glow.drawGlow(ctx, gCol, it.x, it.y, 64 + Math.sin(this.time * 4) * 6, 0.58);
      }
    }

    for (const p of room.pickups) {
      const gCol = p.kind === 'shard' ? 'violet' : p.kind === 'heal' ? 'cyan' : 'amber';
      this.glow.drawGlow(ctx, gCol, p.x, p.y, 20, 0.52);
    }

    for (const e of game.enemies) {
      if (e.spawnWarmup <= 0) {
        this.glow.drawGlow(ctx, e.hitFlash > 0 ? 'white' : e.glow, e.x, e.y, e.radius * 2.25, e.isBoss ? 0.65 : 0.48);
      }
    }

    for (const p of game.projectiles) {
      this.glow.drawGlow(ctx, p.glow || 'cyan', p.x, p.y, p.radius * 3.4, 0.72);
    }

    for (const pt of game.fx.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      this.glow.drawGlow(ctx, pt.glow || 'cyan', pt.x, pt.y, pt.size * 3.0, alpha * 0.68);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.globalAlpha = 1;
    }

    for (const s of game.fx.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = s.lineWidth * alpha + 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(1, s.radius), 0, Math.PI * 2);
      ctx.stroke();
    }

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

    // 15. Floating damage text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of game.fx.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px Georgia, Consolas, serif`;
      ctx.fillStyle = '#090508';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 16. Arcane Reticle
    if (game.state === 'playing') {
      this._drawReticle(ctx, game.input.mouseWorld.x, game.input.mouseWorld.y, player);
    }

    ctx.restore();

    // Screen-space vignette
    if (game.hurtVignette > 0.01) {
      const grad = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.3,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.72
      );
      grad.addColorStop(0, 'rgba(255, 30, 60, 0)');
      grad.addColorStop(1, `rgba(220, 20, 60, ${game.hurtVignette * 0.55})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (game.roomFade > 0.01) {
      ctx.fillStyle = `rgba(9, 5, 10, ${game.roomFade})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  _getBraziers() {
    const m = WALL_T + 26;
    return [
      { x: m, y: m },
      { x: ROOM_W - m, y: m },
      { x: m, y: ROOM_H - m },
      { x: ROOM_W - m, y: ROOM_H - m },
    ];
  }

  _drawBrazier(ctx, br, theme) {
    ctx.save();
    ctx.translate(br.x, br.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.arc(3, 5, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#24181c';
    ctx.strokeStyle = '#d4a843';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const flameR = 7 + Math.sin(this.time * 12 + br.x) * 1.8;
    ctx.fillStyle = theme.brazier;
    ctx.beginPath();
    ctx.arc(0, 0, flameR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(0, -1, flameR * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawAmbientBackdrop(ctx, w, h) {
    // Warm obsidian + ember + psionic mist for Sanctuary Hub
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grad.addColorStop(0, '#1e1218');
    grad.addColorStop(0.55, '#110a0f');
    grad.addColorStop(1, '#070407');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.glow.drawGlow(ctx, 'orange', w * 0.2, h * 0.75, 290, 0.22);
    this.glow.drawGlow(ctx, 'cyan', w * 0.8, h * 0.28, 260, 0.18);
    this.glow.drawGlow(ctx, 'violet', w * 0.55, h * 0.78, 250, 0.15);
    ctx.restore();
  }

  _drawRoomFloor(ctx, room, theme) {
    ctx.fillStyle = theme.floor;
    ctx.fillRect(WALL_T, WALL_T, ROOM_W - WALL_T * 2, ROOM_H - WALL_T * 2);

    // Stone slab grid
    const grid = 64;
    ctx.strokeStyle = theme.tileLine;
    ctx.lineWidth = 1.2;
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

    // Subtle ruined stone fracture lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(140, 120);
    ctx.lineTo(205, 165);
    ctx.lineTo(240, 150);
    ctx.moveTo(ROOM_W - 180, ROOM_H - 130);
    ctx.lineTo(ROOM_W - 245, ROOM_H - 180);
    ctx.lineTo(ROOM_W - 290, ROOM_H - 165);
    ctx.stroke();

    // Hades-style rotating ornate arcane seal in center
    ctx.save();
    ctx.translate(ROOM_W / 2, ROOM_H / 2);
    ctx.rotate(this.time * 0.12);
    ctx.strokeStyle =
      room.type === 'boss'
        ? 'rgba(255, 59, 107, 0.24)'
        : room.type === 'shop'
        ? 'rgba(212, 168, 67, 0.25)'
        : room.type === 'treasure'
        ? 'rgba(46, 230, 197, 0.24)'
        : theme.seal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    this._polygon(ctx, 6, 82);
    ctx.stroke();
    ctx.restore();
  }

  _drawWallsAndDoors(ctx, room, dungeon, theme) {
    ctx.fillStyle = theme.wall;
    ctx.fillRect(0, 0, ROOM_W, WALL_T);
    ctx.fillRect(0, ROOM_H - WALL_T, ROOM_W, WALL_T);
    ctx.fillRect(0, 0, WALL_T, ROOM_H);
    ctx.fillRect(ROOM_W - WALL_T, 0, WALL_T, ROOM_H);

    // Ornate double-border trim
    ctx.strokeStyle = room.cleared ? theme.wallTrim : theme.wallAlert;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(WALL_T, WALL_T, ROOM_W - WALL_T * 2, ROOM_H - WALL_T * 2);

    ctx.strokeStyle = 'rgba(212, 168, 67, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(WALL_T - 6, WALL_T - 6, ROOM_W - (WALL_T - 6) * 2, ROOM_H - (WALL_T - 6) * 2);

    for (const [dir, targetKey] of Object.entries(room.doors)) {
      const rect = getDoorRect(dir);
      const target = dungeon.rooms.get(targetKey);

      let doorColor = '#2ee6c5';
      if (target) {
        if (target.type === 'boss') doorColor = '#ff3b6b';
        else if (target.type === 'shop') doorColor = '#d4a843';
        else if (target.type === 'treasure') doorColor = '#b45cff';
      }

      if (room.cleared) {
        ctx.fillStyle = '#090609';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

        ctx.strokeStyle = doorColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);

        const pulse = 0.58 + Math.sin(this.time * 5) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = doorColor;
        ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
        const rot = dir === 'N' ? -Math.PI / 2 : dir === 'S' ? Math.PI / 2 : dir === 'W' ? Math.PI : 0;
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-7, -9);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-7, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(255, 59, 107, 0.2)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.strokeStyle = '#ff3b6b';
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

  _drawObstacle(ctx, o, theme) {
    // Deep cast shadow (2.5D Hades feel)
    ctx.fillStyle = 'rgba(5, 3, 6, 0.65)';
    ctx.fillRect(o.x + 8, o.y + 10, o.w, o.h);

    ctx.fillStyle = theme.pillar;
    ctx.fillRect(o.x, o.y, o.w, o.h);

    ctx.fillStyle = theme.pillarTop;
    ctx.fillRect(o.x + 4, o.y + 4, o.w - 8, o.h - 11);

    ctx.strokeStyle = theme.pillarRim;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(o.x, o.y, o.w, o.h);
  }

  _drawBarrel(ctx, b) {
    const pulse = 0.75 + Math.sin(this.time * 6 + b.x) * 0.25;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(3, 5, b.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#36160c';
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ff6b1a';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawMine(ctx, m) {
    const pulse = 0.5 + Math.sin(this.time * 12) * 0.5;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.strokeStyle = 'rgba(46, 230, 197, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, m.triggerRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#181024';
    ctx.beginPath();
    ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pulse > 0.5 ? '#d4a843' : '#2ee6c5';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawInteractable(ctx, it) {
    ctx.save();
    ctx.translate(it.x, it.y);
    const pulse = Math.sin(this.time * 4) * 4;

    if (it.type === 'next_floor') {
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = '#b45cff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, it.radius + pulse * 0.5, 0, Math.PI * 1.65);
      ctx.stroke();

      ctx.rotate(-this.time * 3.4);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, it.radius * 0.65, 0, Math.PI * 1.5);
      ctx.stroke();
    } else {
      const col = it.used ? '#524756' : it.type === 'shop_kiosk' ? '#d4a843' : '#2ee6c5';
      ctx.fillStyle = '#160e16';
      ctx.beginPath();
      ctx.arc(0, 0, it.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.stroke();

      if (!it.used) {
        ctx.strokeStyle = '#d4a843';
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, it.radius + 8 + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = col;
      ctx.font = '900 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.type === 'shop_kiosk' ? '◈' : '✦', 0, 1);
    }
    ctx.restore();
  }

  _drawPickup(ctx, p) {
    const bob = Math.sin(this.time * 6 + p.x) * 2.5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    if (p.kind === 'credit') {
      ctx.fillStyle = '#ffd166';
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
      ctx.fillStyle = '#2ee6c5';
      ctx.fillRect(-3, -7, 6, 14);
      ctx.fillRect(-7, -3, 14, 6);
    }
    ctx.restore();
  }

  _drawSpawnPortal(ctx, e) {
    const progress = Math.max(0.02, Math.min(1, 1 - e.spawnWarmup / (e.isBoss ? 0.85 : 0.55)));
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, e.radius * (1.8 - progress * 0.8)), 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.25 + progress * 0.4;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, e.radius * progress), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawEnemyTelegraph(ctx, e) {
    if (!e.telegraph) return;
    const t = e.telegraph;
    const urgency = 1 - t.timer / t.maxTimer;

    if (t.type === 'laser') {
      ctx.save();
      ctx.strokeStyle = urgency > 0.72 ? '#ffe066' : '#ff2454';
      ctx.globalAlpha = 0.38 + urgency * 0.62;
      ctx.lineWidth = 1.5 + urgency * 2.4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(t.angle) * 900, e.y + Math.sin(t.angle) * 900);
      ctx.stroke();
      ctx.restore();
    } else if (t.type === 'lunge') {
      ctx.save();
      ctx.strokeStyle = '#ff3b6b';
      ctx.globalAlpha = 0.42 + urgency * 0.5;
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

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(2, e.radius * 0.65, e.radius * 0.9, e.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    const fill = e.hitFlash > 0 ? '#ffffff' : e.chillTimer > 0 ? '#38bdf8' : '#1b111b';
    const stroke = e.hitFlash > 0 ? '#ffffff' : e.chillTimer > 0 ? '#7dd3fc' : e.color;

    ctx.save();
    ctx.rotate(e.isBoss ? e.spinAngle : e.angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = e.isBoss ? 3.5 : 2.5;

    if (e.isBoss) {
      this._polygon(ctx, 8, e.radius);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(-e.spinAngle * 2);
      ctx.strokeStyle = e.phase === 2 ? '#ffe066' : '#d4a843';
      ctx.lineWidth = 2.2;
      this._polygon(ctx, 4, e.radius * 0.58);
      ctx.stroke();

      ctx.fillStyle = e.phase === 2 ? '#ffe066' : e.color;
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
      const pulse = 1 + Math.sin(this.time * 16) * 0.12;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = e.radius * 2.2;
      const bh = 4;
      const bx = -bw / 2;
      const by = -e.radius - 11;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = e.color;
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }

    ctx.restore();
  }

  _drawKael(ctx, player) {
    // 1. Mental Potential Ground Sigil (unlocks visually at 30%, 50%, 70%!)
    if (player.potentialTier >= 1) {
      ctx.save();
      ctx.translate(player.x, player.y + 4);
      ctx.rotate(this.time * (player.potentialTier >= 3 ? 2.2 : 1.0));
      const auraCol =
        player.potentialTier >= 3
          ? 'rgba(255, 224, 102, 0.55)'
          : player.potentialTier >= 2
          ? 'rgba(180, 92, 255, 0.42)'
          : 'rgba(46, 230, 197, 0.34)';
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = player.potentialTier >= 3 ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 14, 0, Math.PI * 2);
      ctx.stroke();
      if (player.potentialTier >= 2) {
        this._polygon(ctx, 3, player.radius + 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Orbiting Arcane Runes / Filos Orbitales
    for (const blade of player.getOrbitalBladePositions()) {
      ctx.save();
      ctx.translate(blade.x, blade.y);
      ctx.rotate(blade.angle + this.time * 8);
      ctx.fillStyle = player.mentalPotential >= 70 ? '#ffe066' : '#2ee6c5';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      this._polygon(ctx, 4, blade.radius);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (player.invulnTimer > 0 && !player.isDashing && Math.floor(this.time * 24) % 2 === 0) {
      return;
    }

    // 3. Flowing tattered crimson-charcoal cloak trail (Hades scarf/cloak motion!)
    if (player.cloakTrail.length > 2) {
      const tail = player.cloakTrail[player.cloakTrail.length - 1];
      ctx.save();
      ctx.strokeStyle = '#7f1d2d';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y + 2);
      ctx.lineTo(tail.x - Math.cos(player.aimAngle) * 10, tail.y - Math.sin(player.aimAngle) * 10 + 4);
      ctx.stroke();

      ctx.strokeStyle = '#251c22';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(tail.x - Math.cos(player.aimAngle) * 7, tail.y - Math.sin(player.aimAngle) * 7 + 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Astral Shield ring
    if (player.shield > 0) {
      ctx.strokeStyle = 'rgba(212, 168, 67, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    const bob = Math.sin(player.walkCycle) * 1.8;
    ctx.translate(0, bob);

    // Shoulders & crimson-charcoal hooded mantle
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#2c1e24';
    ctx.strokeStyle = '#090609';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 4, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crimson cloak mantle + golden clasp
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#991b32';
    ctx.beginPath();
    ctx.arc(0, 4, 11, Math.PI * 0.15, Math.PI * 0.85);
    ctx.fill();
    ctx.fillStyle = '#d4a843';
    ctx.fillRect(-4, 2, 8, 3);

    // Casting hand / Astral Blade aimed toward cursor
    const hx = Math.cos(player.aimAngle) * 16;
    const hy = Math.sin(player.aimAngle) * 16;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(player.aimAngle);
    ctx.fillStyle = player.mentalPotential >= 70 ? '#ffe066' : player.weapon.color;
    if (player.weapon.meleeArc) {
      // Glowing psionic blade
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
    } else {
      // Levitating arcane rune orb in casting hand
      ctx.beginPath();
      ctx.arc(3, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Kael's head & windswept dark hair
    ctx.fillStyle = '#e7bfa5';
    ctx.strokeStyle = '#090609';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -4, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spiky dark hair silhouette
    ctx.fillStyle = '#181924';
    ctx.beginPath();
    ctx.arc(0, -6.5, 8.8, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(10, -8);
    ctx.lineTo(5, -15);
    ctx.lineTo(0, -13);
    ctx.lineTo(-6, -15);
    ctx.lineTo(-10, -8);
    ctx.closePath();
    ctx.fill();

    // Glowing psychic cyan eyes facing aim direction
    const eyeDirX = Math.cos(player.aimAngle) * 3.2;
    const eyeDirY = Math.sin(player.aimAngle) * 1.8;
    ctx.fillStyle = player.mentalPotential >= 70 ? '#ffe066' : '#2ee6c5';
    ctx.fillRect(eyeDirX - 3, -4.5 + eyeDirY, 2.5, 2.2);
    ctx.fillRect(eyeDirX + 1, -4.5 + eyeDirY, 2.5, 2.2);

    ctx.restore();
  }

  _drawSlashArc(ctx, sl) {
    const t = Math.max(0.01, Math.min(1, sl.life / sl.maxLife));
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.rotate(sl.angle);
    ctx.scale(1, sl.flip);

    // Outer luminous crescent slash
    ctx.globalAlpha = t * 0.92;
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = 18 * t + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, sl.radius * (0.85 + (1 - t) * 0.18), -sl.arcWidth * 0.5, sl.arcWidth * 0.5);
    ctx.stroke();

    // White-hot inner edge
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6 * t + 1;
    ctx.beginPath();
    ctx.arc(0, 0, sl.radius * (0.88 + (1 - t) * 0.16), -sl.arcWidth * 0.46, sl.arcWidth * 0.46);
    ctx.stroke();
    ctx.restore();
  }

  _drawProjectileCore(ctx, p) {
    ctx.save();
    const ang = Math.atan2(p.vy, p.vx);
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.5, p.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawReticle(ctx, x, y, player) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = player.mentalPotential >= 70 ? '#ffe066' : '#d4a843';
    ctx.lineWidth = 1.6;
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.fillStyle = player.weapon.color;
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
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
