// UMBRAL 70 — Professional Hades-Style Painterly 2.5D Renderer
// Features: pre-baked hand-painted sector arena floors, 2.5D beveled stone architecture + diagonal cast shadows,
// Hades floating door reward medallions, bold ink-outlined Kael/enemies/bosses, ambient embers & brazier smoke
import { GlowCache } from './glowCache.js';
import { ROOM_W, ROOM_H, WALL_T, getDoorRect } from '../dungeon/generator.js';

const FLOOR_W = ROOM_W - WALL_T * 2;
const FLOOR_H = ROOM_H - WALL_T * 2;

const SECTOR_THEMES = [
  {
    key: 'ash',
    floorImg: 'assets/arena_ash.jpg',
    bg: '#090609',
    floor: '#1a1216',
    wallTop: '#2a1e24',
    wallBevel: '#171015',
    wallTrim: '#d4a843',
    wallAlert: '#ff3b6b',
    pillarTop: '#3d2c33',
    pillarBevel: '#22171d',
    pillarRim: '#d4a843',
    brazier: '#ff7b29',
    brazierGlow: 'orange',
    emberColor: '#ffb347',
    emberGlow: 'orange',
    tint: 'rgba(26, 14, 20, 0.24)',
    seal: 'rgba(212, 168, 67, 0.2)',
  },
  {
    key: 'metro',
    floorImg: 'assets/arena_metro.jpg',
    bg: '#050b0d',
    floor: '#101d1e',
    wallTop: '#1d3235',
    wallBevel: '#0f1c1e',
    wallTrim: '#2ee6c5',
    wallAlert: '#ff3b6b',
    pillarTop: '#264246',
    pillarBevel: '#132427',
    pillarRim: '#2ee6c5',
    brazier: '#2ee6c5',
    brazierGlow: 'cyan',
    emberColor: '#66ffe0',
    emberGlow: 'cyan',
    tint: 'rgba(10, 26, 28, 0.22)',
    seal: 'rgba(46, 230, 197, 0.2)',
  },
  {
    key: 'spire',
    floorImg: 'assets/arena_spire.jpg',
    bg: '#080510',
    floor: '#160f22',
    wallTop: '#2a1d3e',
    wallBevel: '#150d22',
    wallTrim: '#d4a843',
    wallAlert: '#ff3b6b',
    pillarTop: '#3c2a57',
    pillarBevel: '#1f1430',
    pillarRim: '#e0b453',
    brazier: '#b45cff',
    brazierGlow: 'violet',
    emberColor: '#d99bff',
    emberGlow: 'violet',
    tint: 'rgba(20, 10, 34, 0.22)',
    seal: 'rgba(212, 168, 67, 0.22)',
  },
];

export class Renderer {
  constructor() {
    this.glow = new GlowCache();
    this.time = 0;
    this.bakedFloors = new Map();
    this.sanctuaryImg = null;
    this._preloadTextures();
  }

  _preloadTextures() {
    // Sanctuary backdrop image (for smooth Canvas ambient rendering behind Hub)
    const sImg = new Image();
    sImg.decoding = 'async';
    sImg.onload = () => {
      this.sanctuaryImg = sImg;
    };
    sImg.src = 'assets/sanctuary_bg.jpg';

    // Pre-bake each sector's illustrated arena floor onto an offscreen canvas (60 FPS single drawImage!)
    for (const theme of SECTOR_THEMES) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const off = document.createElement('canvas');
        off.width = FLOOR_W;
        off.height = FLOOR_H;
        const octx = off.getContext('2d');

        // Cover-fit the 16:9 hand-painted floor into the arena floor rectangle
        const imgRatio = img.width / img.height;
        const boxRatio = FLOOR_W / FLOOR_H;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (imgRatio > boxRatio) {
          sw = img.height * boxRatio;
          sx = (img.width - sw) * 0.5;
        } else {
          sh = img.width / boxRatio;
          sy = (img.height - sh) * 0.5;
        }
        octx.drawImage(img, sx, sy, sw, sh, 0, 0, FLOOR_W, FLOOR_H);

        // Soft moody atmospheric tint so entities & projectiles pop crisply
        octx.fillStyle = theme.tint;
        octx.fillRect(0, 0, FLOOR_W, FLOOR_H);

        // Baked perimeter vignette (darker along walls, subtly warmer center)
        const vig = octx.createRadialGradient(
          FLOOR_W * 0.5,
          FLOOR_H * 0.5,
          Math.min(FLOOR_W, FLOOR_H) * 0.25,
          FLOOR_W * 0.5,
          FLOOR_H * 0.5,
          Math.max(FLOOR_W, FLOOR_H) * 0.68
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(6, 3, 9, 0.56)');
        octx.fillStyle = vig;
        octx.fillRect(0, 0, FLOOR_W, FLOOR_H);

        this.bakedFloors.set(theme.key, off);
      };
      img.src = theme.floorImg;
    }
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
      this._drawSanctuaryBackdrop(ctx, viewW, viewH);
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

    // 1. Hand-painted arena floor + subtle rotating arcane center ring
    this._drawRoomFloor(ctx, room, theme);

    // 2. Floor scorch decals
    for (const d of game.fx.decals) {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 2.5D beveled ruin walls, doors & corner fire braziers
    this._drawWallsAndDoors(ctx, room, game.dungeon, theme);
    const braziers = this._getBraziers();
    for (const br of braziers) {
      this._drawBrazier(ctx, br, theme);
    }

    // 4. 2.5D Carved Stone Pillars with diagonal Hades cast shadows
    for (const obs of room.obstacles) {
      this._drawObstacle(ctx, obs, theme);
    }

    // 5. Interactables (Altar de Sinapsis, Mercader, Portal) + clear floating labels
    for (const it of room.interactables) {
      this._drawInteractable(ctx, it);
    }

    // 6. Explosive ember urns & astral mines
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
      const alpha = (a.life / a.maxLife) * 0.48;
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

    // 10. Enemies & Bosses (Hades bold ink silhouettes)
    for (const e of game.enemies) {
      if (e.spawnWarmup > 0) this._drawSpawnPortal(ctx, e);
      else this._drawEnemy(ctx, e);
    }

    // 11. Kael Vance (detailed Hades-inked young mage with dual billowing cloak)
    this._drawKael(ctx, player);

    // 12. Sweeping Hades-style Crescent Melee Slash Arcs
    for (const sl of game.fx.slashArcs) {
      this._drawSlashArc(ctx, sl);
    }

    // 13. Projectiles
    for (const p of game.projectiles) {
      this._drawProjectileCore(ctx, p);
    }

    // 14. Additive Glow, Embers & Lighting Layer
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Corner braziers warm pulsing firelight
    const flicker = 0.54 + Math.sin(this.time * 9.5) * 0.1 + Math.cos(this.time * 15) * 0.05;
    for (const br of braziers) {
      this.glow.drawGlow(ctx, theme.brazierGlow, br.x, br.y, 92, flicker);
    }

    // Ambient floating embers/motes (zero-GC pool)
    ctx.fillStyle = theme.emberColor;
    for (let i = 0; i < game.fx.ambientPool.length; i++) {
      const m = game.fx.ambientPool[i];
      const pulseA = m.alpha * (0.6 + Math.sin(this.time * 3.5 + m.phase) * 0.4);
      if (m.bright) {
        this.glow.drawGlow(ctx, theme.emberGlow, m.x, m.y, m.size * 4.5, pulseA * 0.55);
      }
      ctx.globalAlpha = pulseA;
      ctx.fillRect(m.x - m.size * 0.5, m.y - m.size * 0.5, m.size, m.size);
    }
    ctx.globalAlpha = 1;

    // Kael aura glow
    const kaelGlowCol = player.mentalPotential >= 70 ? 'amber' : player.mentalPotential >= 50 ? 'violet' : 'cyan';
    const kaelGlowR = 36 + player.potentialTier * 10 + (player.isDashing ? 16 : 0);
    this.glow.drawGlow(ctx, player.isDashing ? 'white' : kaelGlowCol, player.x, player.y, kaelGlowR, 0.54);

    for (const blade of player.getOrbitalBladePositions()) {
      this.glow.drawGlow(ctx, player.mentalPotential >= 70 ? 'amber' : 'cyan', blade.x, blade.y, 24, 0.62);
    }

    for (const b of room.barrels) {
      if (!b.exploded) this.glow.drawGlow(ctx, 'orange', b.x, b.y, 34, 0.45);
    }

    for (const it of room.interactables) {
      if (!it.used) {
        const gCol = it.type === 'shop_kiosk' ? 'amber' : it.type === 'next_floor' ? 'violet' : 'cyan';
        this.glow.drawGlow(ctx, gCol, it.x, it.y, 66 + Math.sin(this.time * 4) * 6, 0.58);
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

    // 15. Hades Floating Door Reward Medallions (drawn crisp ABOVE glow layer!)
    if (room.cleared) {
      this._drawDoorRewardMedallions(ctx, room, game.dungeon);
    }

    // 16. Floating damage text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of game.fx.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px Georgia, Consolas, serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#090609';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 17. Arcane Aim Reticle
    if (game.state === 'playing') {
      this._drawReticle(ctx, game.input.mouseWorld.x, game.input.mouseWorld.y, player);
    }

    ctx.restore();

    // Hurt vignette & room transition fade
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

  _drawSanctuaryBackdrop(ctx, w, h) {
    if (this.sanctuaryImg) {
      const img = this.sanctuaryImg;
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);

      // Subtle atmospheric dim so Sanctuary Hub remains crisp and readable
      ctx.fillStyle = 'rgba(8, 5, 10, 0.42)';
      ctx.fillRect(0, 0, w, h);
    } else {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      grad.addColorStop(0, '#1e1218');
      grad.addColorStop(1, '#070407');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Gentle living ember glows over sanctuary backdrop
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.2 + Math.sin(this.time * 3.5) * 0.05;
    this.glow.drawGlow(ctx, 'orange', w * 0.1, h * 0.6, 220, pulse);
    this.glow.drawGlow(ctx, 'orange', w * 0.9, h * 0.6, 220, pulse);
    this.glow.drawGlow(ctx, 'cyan', w * 0.5, h * 0.4, 240, 0.14);
    ctx.restore();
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

    // Diagonal cast shadow
    ctx.fillStyle = 'rgba(5, 3, 7, 0.55)';
    ctx.beginPath();
    ctx.ellipse(6, 7, 17, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Rising subtle smoke wisps
    for (let k = 0; k < 2; k++) {
      const cycle = (this.time * 0.75 + k * 0.5 + br.x * 0.01) % 1;
      const sx = Math.sin(this.time * 2.5 + k * 3) * 5;
      const sy = -10 - cycle * 26;
      ctx.fillStyle = `rgba(180, 160, 165, ${(1 - cycle) * 0.16})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 5 + cycle * 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ornate iron & gold bowl with bold Hades ink outline
    ctx.fillStyle = '#23161c';
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#d4a843';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.stroke();

    // Animated layered flame
    const flameR = 7.5 + Math.sin(this.time * 12 + br.x) * 1.8;
    ctx.fillStyle = theme.brazier;
    ctx.beginPath();
    ctx.arc(0, 0, flameR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff1b8';
    ctx.beginPath();
    ctx.arc(0, -1.5, flameR * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawRoomFloor(ctx, room, theme) {
    const baked = this.bakedFloors.get(theme.key);
    if (baked) {
      ctx.drawImage(baked, WALL_T, WALL_T);
    } else {
      ctx.fillStyle = theme.floor;
      ctx.fillRect(WALL_T, WALL_T, FLOOR_W, FLOOR_H);
    }

    // Subtle animated arcane halo over the center mosaic
    ctx.save();
    ctx.translate(ROOM_W / 2, ROOM_H / 2);
    ctx.rotate(this.time * 0.1);
    ctx.strokeStyle =
      room.type === 'boss'
        ? 'rgba(255, 59, 107, 0.28)'
        : room.type === 'shop'
        ? 'rgba(212, 168, 67, 0.3)'
        : room.type === 'treasure'
        ? 'rgba(46, 230, 197, 0.28)'
        : theme.seal;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawWallsAndDoors(ctx, room, dungeon, theme) {
    // Base wall dark stone
    ctx.fillStyle = theme.wallTop;
    ctx.fillRect(0, 0, ROOM_W, WALL_T);
    ctx.fillRect(0, ROOM_H - WALL_T, ROOM_W, WALL_T);
    ctx.fillRect(0, 0, WALL_T, ROOM_H);
    ctx.fillRect(ROOM_W - WALL_T, 0, WALL_T, ROOM_H);

    // 2.5D Inner stone bevel ledge (gives true temple depth on north & side walls)
    ctx.fillStyle = theme.wallBevel;
    ctx.fillRect(WALL_T, WALL_T - 14, FLOOR_W, 14);
    ctx.fillRect(WALL_T - 10, WALL_T, 10, FLOOR_H);
    ctx.fillRect(ROOM_W - WALL_T, WALL_T, 10, FLOOR_H);

    // Cast floor shadow under the North and West walls
    const northShadow = ctx.createLinearGradient(0, WALL_T, 0, WALL_T + 26);
    northShadow.addColorStop(0, 'rgba(5, 3, 8, 0.62)');
    northShadow.addColorStop(1, 'rgba(5, 3, 8, 0)');
    ctx.fillStyle = northShadow;
    ctx.fillRect(WALL_T, WALL_T, FLOOR_W, 26);

    // Bold ink outer outline + antique gold cornice trim
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 5;
    ctx.strokeRect(WALL_T, WALL_T, FLOOR_W, FLOOR_H);

    ctx.strokeStyle = room.cleared ? theme.wallTrim : theme.wallAlert;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(WALL_T, WALL_T, FLOOR_W, FLOOR_H);

    ctx.strokeStyle = 'rgba(212, 168, 67, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(WALL_T - 7, WALL_T - 7, FLOOR_W + 14, FLOOR_H + 14);

    // Draw Doorways
    for (const [dir, targetKey] of Object.entries(room.doors)) {
      const rect = getDoorRect(dir);
      const target = dungeon.rooms.get(targetKey);

      let doorColor = '#2ee6c5';
      if (target) {
        if (target.type === 'boss') doorColor = '#e040fb';
        else if (target.type === 'shop') doorColor = '#ffca28';
        else if (target.type === 'treasure') doorColor = '#00e5ff';
        else if (target.visited && target.cleared) doorColor = '#7d8590';
        else doorColor = '#ff6b6b';
      }

      if (room.cleared) {
        ctx.fillStyle = '#08050a';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

        ctx.strokeStyle = '#09080d';
        ctx.lineWidth = 5;
        ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);

        ctx.strokeStyle = doorColor;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
      } else {
        ctx.fillStyle = 'rgba(255, 59, 107, 0.22)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.strokeStyle = '#ff3b6b';
        ctx.lineWidth = 3.2;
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

  _drawDoorRewardMedallions(ctx, room, dungeon) {
    const bob = Math.sin(this.time * 3.2) * 3.5;

    for (const [dir, targetKey] of Object.entries(room.doors)) {
      const target = dungeon.rooms.get(targetKey);
      if (!target) continue;

      const rect = getDoorRect(dir);
      let mx = rect.x + rect.w / 2;
      let my = rect.y + rect.h / 2;
      if (dir === 'N') my = WALL_T + 22;
      else if (dir === 'S') my = ROOM_H - WALL_T - 26;
      else if (dir === 'W') mx = WALL_T + 44;
      else if (dir === 'E') mx = ROOM_W - WALL_T - 44;

      let icon = '⚔';
      let label = 'COMBATE';
      let color = '#ff6b6b';
      let visited = false;
      let isBoss = false;

      if (target.type === 'boss') {
        icon = '☠';
        label = 'JEFE';
        color = '#e040fb';
        isBoss = true;
      } else if (target.type === 'treasure') {
        icon = '✦';
        label = target.interactables.some((i) => !i.used) ? 'ALTAR' : 'EXPLORADA';
        color = label === 'ALTAR' ? '#2ee6c5' : '#7d8590';
        visited = label === 'EXPLORADA';
      } else if (target.type === 'shop') {
        icon = '◈';
        label = 'MERCADER';
        color = '#ffca28';
      } else if (target.visited && target.cleared) {
        icon = '✓';
        label = 'DESPEJADA';
        color = '#8a94a0';
        visited = true;
      }

      const scale = isBoss ? 1.0 + Math.sin(this.time * 5) * 0.06 : 1.0;

      ctx.save();
      ctx.translate(mx, my + (visited ? 0 : bob));
      ctx.scale(scale, scale);
      ctx.globalAlpha = visited ? 0.52 : 0.96;

      // Ornate Hades diamond/pill badge
      const bw = 78;
      const bh = 28;
      ctx.fillStyle = 'rgba(13, 8, 15, 0.9)';
      ctx.strokeStyle = '#09080d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 6);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = '800 11px Consolas, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${icon} ${label}`, 0, 0.5);

      ctx.restore();
    }
  }

  _drawObstacle(ctx, o, theme) {
    // Fixed diagonal Hades cast shadow
    ctx.save();
    ctx.fillStyle = 'rgba(5, 3, 8, 0.56)';
    ctx.beginPath();
    ctx.moveTo(o.x + o.w, o.y);
    ctx.lineTo(o.x + o.w + 18, o.y + 13);
    ctx.lineTo(o.x + o.w + 18, o.y + o.h + 13);
    ctx.lineTo(o.x + 18, o.y + o.h + 13);
    ctx.lineTo(o.x, o.y + o.h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Front 2.5D vertical stone bevel
    ctx.fillStyle = theme.pillarBevel;
    ctx.fillRect(o.x, o.y, o.w, o.h);

    // Upper carved stone capital (shifted slightly upward for 2.5D height)
    const capH = Math.max(14, o.h - 11);
    ctx.fillStyle = theme.pillarTop;
    ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, capH);

    // Subtle stone crack detail in ink
    ctx.strokeStyle = 'rgba(9, 8, 13, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(o.x + o.w * 0.25, o.y + 3);
    ctx.lineTo(o.x + o.w * 0.42, o.y + capH * 0.55);
    ctx.lineTo(o.x + o.w * 0.34, o.y + capH * 0.85);
    ctx.stroke();

    // Bold Hades black ink contour
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 3.2;
    ctx.strokeRect(o.x, o.y, o.w, o.h);

    // Antique gold upper trim
    ctx.strokeStyle = theme.pillarRim;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(o.x + 4, o.y + 4, o.w - 8, capH - 4);
    ctx.globalAlpha = 1;
  }

  _drawBarrel(ctx, b) {
    const pulse = 0.78 + Math.sin(this.time * 6 + b.x) * 0.22;
    ctx.save();
    ctx.translate(b.x, b.y);

    // Cast shadow
    ctx.fillStyle = 'rgba(5, 3, 7, 0.52)';
    ctx.beginPath();
    ctx.ellipse(5, 6, b.radius, b.radius * 0.72, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Explosive arcane urn with bold ink outline
    ctx.fillStyle = '#3c180e';
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ff7b29';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(255, 214, 102, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.45, 0, Math.PI * 2);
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
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = pulse > 0.5 ? '#d4a843' : '#2ee6c5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawInteractable(ctx, it) {
    ctx.save();
    ctx.translate(it.x, it.y);
    const pulse = Math.sin(this.time * 4) * 3.5;

    // Ground shadow
    ctx.fillStyle = 'rgba(5, 3, 8, 0.55)';
    ctx.beginPath();
    ctx.ellipse(5, 8, it.radius * 1.05, it.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    if (it.type === 'next_floor') {
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = '#b45cff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, it.radius + pulse * 0.4, 0, Math.PI * 1.65);
      ctx.stroke();

      ctx.rotate(-this.time * 3.4);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, it.radius * 0.65, 0, Math.PI * 1.5);
      ctx.stroke();
    } else {
      const col = it.used ? '#524756' : it.type === 'shop_kiosk' ? '#ffca28' : '#2ee6c5';
      ctx.fillStyle = '#180f18';
      ctx.strokeStyle = '#09080d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, it.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      if (!it.used) {
        ctx.strokeStyle = '#d4a843';
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, it.radius + 8 + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = col;
      ctx.font = '900 19px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.type === 'shop_kiosk' ? '◈' : '✦', 0, 1);
    }

    // Clear floating title above active interactable so players instantly recognize it
    if (!it.used) {
      const tag =
        it.type === 'shop_kiosk'
          ? '◈ MERCADER DE CENIZA'
          : it.type === 'next_floor'
          ? '▼ PORTAL AL SIGUIENTE SECTOR'
          : '✦ ALTAR DE SINAPSIS';
      const tagCol = it.type === 'shop_kiosk' ? '#ffca28' : it.type === 'next_floor' ? '#e2b8ff' : '#2ee6c5';
      ctx.font = '800 11px Consolas, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#09080d';
      ctx.strokeText(tag, 0, -it.radius - 16 + pulse * 0.4);
      ctx.fillStyle = tagCol;
      ctx.fillText(tag, 0, -it.radius - 16 + pulse * 0.4);
    }

    ctx.restore();
  }

  _drawPickup(ctx, p) {
    const bob = Math.sin(this.time * 6 + p.x) * 2.5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 2.4;
    if (p.kind === 'credit') {
      ctx.fillStyle = '#ffd166';
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeRect(-5, -5, 10, 10);
    } else if (p.kind === 'shard') {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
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

    ctx.globalAlpha = 0.28 + progress * 0.42;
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
      ctx.globalAlpha = 0.4 + urgency * 0.6;
      ctx.lineWidth = 1.6 + urgency * 2.4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(t.angle) * 900, e.y + Math.sin(t.angle) * 900);
      ctx.stroke();
      ctx.restore();
    } else if (t.type === 'lunge') {
      ctx.save();
      ctx.strokeStyle = '#ff3b6b';
      ctx.globalAlpha = 0.45 + urgency * 0.5;
      ctx.lineWidth = 3.2;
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

    // Diagonal Hades ground shadow
    ctx.fillStyle = 'rgba(5, 3, 8, 0.58)';
    ctx.beginPath();
    ctx.ellipse(5, e.radius * 0.68, e.radius * 0.95, e.radius * 0.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    const plateFill = e.hitFlash > 0 ? '#ffffff' : e.chillTimer > 0 ? '#2b6cb0' : '#241824';
    const rimCol = e.hitFlash > 0 ? '#ffffff' : e.chillTimer > 0 ? '#7dd3fc' : e.color;

    ctx.save();
    ctx.rotate(e.isBoss ? e.spinAngle : e.angle);
    ctx.lineJoin = 'round';

    // 1. Thick Hades black ink outer silhouette
    ctx.fillStyle = plateFill;
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = e.isBoss ? 6 : 4.6;

    if (e.isBoss) {
      this._polygon(ctx, 8, e.radius);
      ctx.fill();
      ctx.stroke();

      // Golden armor bevel trim
      ctx.strokeStyle = e.phase === 2 ? '#ffe066' : '#d4a843';
      ctx.lineWidth = 2.6;
      this._polygon(ctx, 8, e.radius - 3);
      ctx.stroke();

      ctx.rotate(-e.spinAngle * 2);
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2.4;
      this._polygon(ctx, 4, e.radius * 0.6);
      ctx.stroke();

      // Saturated glowing psychic core
      ctx.fillStyle = e.phase === 2 ? '#ffe066' : rimCol;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(0, e.radius * 0.85);
      ctx.lineTo(-e.radius, 0);
      ctx.lineTo(0, -e.radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = rimCol;
      ctx.beginPath();
      ctx.arc(2, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.shape === 'tri') {
      ctx.beginPath();
      ctx.moveTo(e.radius + 6, 0);
      ctx.lineTo(-e.radius, e.radius * 0.92);
      ctx.lineTo(-e.radius * 0.45, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.shape === 'hex' || e.shape === 'heavy') {
      this._polygon(ctx, 6, e.radius);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = rimCol;
      ctx.fillRect(0, -3.5, e.radius + 4, 7);
    } else if (e.shape === 'oct') {
      this._polygon(ctx, 8, e.radius);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d4a843';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = rimCol;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const pulse = 1 + Math.sin(this.time * 16) * 0.12;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = rimCol;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = e.radius * 2.3;
      const bh = 4.5;
      const bx = -bw / 2;
      const by = -e.radius - 12;
      ctx.fillStyle = '#09080d';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = e.color;
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }

    ctx.restore();
  }

  _drawKael(ctx, player) {
    // 1. Subtle ground positioning ring + Mental Potential sigil
    ctx.save();
    ctx.translate(player.x, player.y + 8);
    ctx.strokeStyle =
      player.potentialTier >= 3
        ? 'rgba(255, 224, 102, 0.62)'
        : player.potentialTier >= 2
        ? 'rgba(180, 92, 255, 0.45)'
        : 'rgba(46, 230, 197, 0.34)';
    ctx.lineWidth = player.potentialTier >= 3 ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, player.radius + 8, (player.radius + 8) * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (player.potentialTier >= 2) {
      ctx.rotate(this.time * (player.potentialTier >= 3 ? 2.2 : 1.1));
      this._polygon(ctx, 3, player.radius + 14);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Orbiting Arcane Runes
    for (const blade of player.getOrbitalBladePositions()) {
      ctx.save();
      ctx.translate(blade.x, blade.y);
      ctx.rotate(blade.angle + this.time * 8);
      ctx.fillStyle = player.mentalPotential >= 70 ? '#ffe066' : '#2ee6c5';
      ctx.strokeStyle = '#09080d';
      ctx.lineWidth = 2.6;
      this._polygon(ctx, 4, blade.radius);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (player.invulnTimer > 0 && !player.isDashing && Math.floor(this.time * 24) % 2 === 0) {
      return;
    }

    // 3. Dual-layered billowing Hades crimson & charcoal cloak
    if (player.cloakTrail.length > 2) {
      const mid = player.cloakTrail[Math.min(3, player.cloakTrail.length - 1)];
      const tail = player.cloakTrail[player.cloakTrail.length - 1];
      const sway = Math.sin(this.time * 10) * 3.5;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#09080d';
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y + 2);
      ctx.quadraticCurveTo(mid.x + sway, mid.y + 4, tail.x - Math.cos(player.aimAngle) * 11, tail.y - Math.sin(player.aimAngle) * 11 + 5);
      ctx.stroke();

      ctx.strokeStyle = '#a81c32';
      ctx.lineWidth = 12;
      ctx.stroke();

      ctx.strokeStyle = '#291722';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(tail.x - Math.cos(player.aimAngle) * 7, tail.y - Math.sin(player.aimAngle) * 7 + 3);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    // Cast shadow
    ctx.fillStyle = 'rgba(5, 3, 8, 0.62)';
    ctx.beginPath();
    ctx.ellipse(4, 13, 15, 8, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Astral Shield ring
    if (player.shield > 0) {
      ctx.strokeStyle = 'rgba(212, 168, 67, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    const bob = Math.sin(player.walkCycle) * 1.8;
    ctx.translate(0, bob);

    // Armored shoulders with bold Hades ink outline
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#2d1e25';
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, 13.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crimson mantle + antique gold clasp
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#a81c32';
    ctx.beginPath();
    ctx.arc(0, 4, 11, Math.PI * 0.14, Math.PI * 0.86);
    ctx.fill();
    ctx.fillStyle = '#e0b453';
    ctx.fillRect(-4.5, 1.5, 9, 3.5);

    // Casting hand / Glowing Astral Blade
    const hx = Math.cos(player.aimAngle) * 17;
    const hy = Math.sin(player.aimAngle) * 17;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(player.aimAngle);
    const bladeCol = player.mentalPotential >= 70 ? '#ffe066' : player.weapon.color;
    if (player.weapon.meleeArc) {
      ctx.strokeStyle = '#09080d';
      ctx.lineWidth = 3;
      ctx.fillStyle = bladeCol;
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(0, -1.8);
      ctx.lineTo(0, 1.8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = bladeCol;
      ctx.strokeStyle = '#09080d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(3, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Kael's head with crisp ink outline & windswept dark hair
    ctx.fillStyle = '#e8c1a7';
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -4.5, 8.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#151722';
    ctx.beginPath();
    ctx.arc(0, -7, 9, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(11, -8);
    ctx.lineTo(5.5, -16);
    ctx.lineTo(0, -13.5);
    ctx.lineTo(-6.5, -16);
    ctx.lineTo(-11, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing psychic cyan/gold eyes
    const eyeDirX = Math.cos(player.aimAngle) * 3.2;
    const eyeDirY = Math.sin(player.aimAngle) * 1.8;
    ctx.fillStyle = player.mentalPotential >= 70 ? '#ffe066' : '#2ee6c5';
    ctx.fillRect(eyeDirX - 3, -5 + eyeDirY, 2.6, 2.3);
    ctx.fillRect(eyeDirX + 1, -5 + eyeDirY, 2.6, 2.3);

    ctx.restore();
  }

  _drawSlashArc(ctx, sl) {
    const t = Math.max(0.01, Math.min(1, sl.life / sl.maxLife));
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.rotate(sl.angle);
    ctx.scale(1, sl.flip);

    ctx.globalAlpha = t * 0.94;
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = 20 * t + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, sl.radius * (0.85 + (1 - t) * 0.18), -sl.arcWidth * 0.5, sl.arcWidth * 0.5);
    ctx.stroke();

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
    ctx.strokeStyle = '#09080d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.5, p.radius * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawReticle(ctx, x, y, player) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = player.mentalPotential >= 70 ? '#ffe066' : '#e0b453';
    ctx.lineWidth = 1.8;
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.fillStyle = player.weapon.color;
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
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
