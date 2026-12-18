// HUD, Live Minimap, Hub (Weapon Select + Meta Implants), Upgrade Draft, Cyber-Shop & Summary Overlays
import { WEAPON_LIST } from '../combat/weapons.js';
import { RARITY_LABEL } from '../combat/upgrades.js';
import { IMPLANTS_CATALOG } from '../core/storage.js';

export class UIController {
  constructor(game) {
    this.game = game;
    this._cacheElements();
    this._bindStaticListeners();
    this.toastTimer = 0;
  }

  _cacheElements() {
    this.hud = document.getElementById('hud');
    this.hpFill = document.getElementById('hud-hp-fill');
    this.hpText = document.getElementById('hud-hp-text');
    this.shieldPips = document.getElementById('hud-shield-pips');
    this.dashPips = document.getElementById('hud-dash-pips');
    this.empFill = document.getElementById('hud-emp-fill');
    this.creditsEl = document.getElementById('hud-credits');
    this.shardsEl = document.getElementById('hud-shards');
    this.weaponNameEl = document.getElementById('hud-weapon-name');
    this.sectorBanner = document.getElementById('sector-banner');
    this.roomStatus = document.getElementById('room-status');
    this.modsBar = document.getElementById('hud-mods-bar');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.toastBanner = document.getElementById('toast-banner');

    this.bossBarContainer = document.getElementById('boss-bar-container');
    this.bossName = document.getElementById('boss-name');
    this.bossPhase = document.getElementById('boss-phase');
    this.bossHpFill = document.getElementById('boss-hp-fill');

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this.btnMute = document.getElementById('btn-mute');
    this.btnPause = document.getElementById('btn-pause');

    // Overlays
    this.hubOverlay = document.getElementById('hub-overlay');
    this.upgradeOverlay = document.getElementById('upgrade-overlay');
    this.shopOverlay = document.getElementById('shop-overlay');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.endOverlay = document.getElementById('end-overlay');

    // Hub elements
    this.hubShards = document.getElementById('hub-shards');
    this.hubBestFloor = document.getElementById('hub-best-floor');
    this.hubRuns = document.getElementById('hub-runs');
    this.weaponGrid = document.getElementById('weapon-grid');
    this.implantsGrid = document.getElementById('implants-grid');
    this.seedInput = document.getElementById('seed-input');

    // Modal containers
    this.upgradeCards = document.getElementById('upgrade-cards');
    this.btnReroll = document.getElementById('btn-reroll-upgrades');
    this.rerollCostEl = document.getElementById('reroll-cost');

    this.shopItems = document.getElementById('shop-items');
    this.shopCredits = document.getElementById('shop-credits');

    this.pauseStats = document.getElementById('pause-stats');

    this.endEyebrow = document.getElementById('end-eyebrow');
    this.endTitle = document.getElementById('end-title');
    this.endSubtitle = document.getElementById('end-subtitle');
    this.endStats = document.getElementById('end-stats');
    this.endShardsEarned = document.getElementById('end-shards-earned');
    this.btnEndless = document.getElementById('btn-endless');
  }

  _bindStaticListeners() {
    // Hub Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.hub-section').forEach((s) => s.classList.add('hidden'));
        document.getElementById(`tab-${target}`).classList.remove('hidden');
      });
    });

    document.getElementById('btn-start-run').addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.startNewRun(this.seedInput.value);
    });

    this.btnMute.addEventListener('click', () => this.game.toggleMute());
    this.btnPause.addEventListener('click', () => this.game.togglePause());

    this.btnReroll.addEventListener('click', () => this.game.rerollUpgradeOffer());
    document.getElementById('btn-close-shop').addEventListener('click', () => this.game.closeShop());

    document.getElementById('btn-resume').addEventListener('click', () => this.game.togglePause());
    document.getElementById('btn-abandon').addEventListener('click', () => this.game.abandonRun());

    document.getElementById('btn-retry').addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.startNewRun('');
    });
    document.getElementById('btn-to-hub').addEventListener('click', () => this.game.returnToHub());
    this.btnEndless.addEventListener('click', () => this.game.continueEndless());
  }

  renderHub() {
    const store = this.game.storage;
    const data = store.data;
    this.hubShards.textContent = `${data.shards} ✦`;
    this.hubBestFloor.textContent = data.bestFloor > 0 ? `S-0${data.bestFloor}` : '—';
    this.hubRuns.textContent = data.runsPlayed;
    this.updateMuteIcon(data.muted);

    // Weapon selector cards
    this.weaponGrid.innerHTML = '';
    for (const w of WEAPON_LIST) {
      const card = document.createElement('div');
      card.className = `weapon-card ${data.selectedWeapon === w.id ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="weapon-top">
          <span class="weapon-title">${w.name}</span>
          <span class="weapon-tag">${w.tag}</span>
        </div>
        <p class="weapon-desc">${w.desc}</p>
        <div class="weapon-bars">
          <div class="wbar"><span>DAÑO</span><div class="wbar-track"><div class="wbar-fill" style="width:${w.bars.damage}%;background:${w.color}"></div></div></div>
          <div class="wbar"><span>CADENCIA</span><div class="wbar-track"><div class="wbar-fill" style="width:${w.bars.rate}%;background:${w.color}"></div></div></div>
          <div class="wbar"><span>ALCANCE</span><div class="wbar-track"><div class="wbar-fill" style="width:${w.bars.range}%;background:${w.color}"></div></div></div>
        </div>
      `;
      card.addEventListener('click', () => {
        store.setSelectedWeapon(w.id);
        this.renderHub();
      });
      this.weaponGrid.appendChild(card);
    }

    // Permanent meta implants
    this.implantsGrid.innerHTML = '';
    for (const imp of IMPLANTS_CATALOG) {
      const lvl = store.getImplantLevel(imp.id);
      const maxed = lvl >= imp.maxLevel;
      const cost = store.getImplantCost(imp);
      const canBuy = !maxed && data.shards >= cost;

      const card = document.createElement('div');
      card.className = 'implant-card';
      card.innerHTML = `
        <div class="implant-head">
          <span class="implant-name">${imp.name}</span>
          <span class="implant-lvl">NV ${lvl}/${imp.maxLevel}</span>
        </div>
        <p class="implant-desc">${imp.desc}</p>
        <div class="implant-lvl">Actual: ${lvl > 0 ? imp.formatBonus(lvl) : 'Sin instalar'}</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'implant-buy-btn';
      btn.disabled = !canBuy;
      btn.textContent = maxed ? 'NIVEL MÁXIMO' : `INSTALAR — ${cost} ✦`;
      btn.addEventListener('click', () => {
        this.game.audio.unlock();
        if (store.buyImplant(imp.id)) {
          this.game.audio.playUpgrade();
          this.renderHub();
        }
      });
      card.appendChild(btn);
      this.implantsGrid.appendChild(card);
    }
  }

  showOnlyOverlay(name) {
    this.hubOverlay.classList.add('hidden');
    this.upgradeOverlay.classList.add('hidden');
    this.shopOverlay.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.endOverlay.classList.add('hidden');

    if (name === 'hub') {
      this.hud.classList.add('hidden');
      this.hubOverlay.classList.remove('hidden');
      this.renderHub();
    } else {
      this.hud.classList.remove('hidden');
      if (name === 'upgrade') this.upgradeOverlay.classList.remove('hidden');
      if (name === 'shop') this.shopOverlay.classList.remove('hidden');
      if (name === 'pause') this.pauseOverlay.classList.remove('hidden');
      if (name === 'end') this.endOverlay.classList.remove('hidden');
    }
  }

  updateMuteIcon(muted) {
    this.btnMute.textContent = muted ? '🔇' : '🔊';
  }

  showToast(message, duration = 2.0) {
    this.toastBanner.textContent = message;
    this.toastBanner.classList.remove('hidden');
    this.toastTimer = duration;
  }

  updateHUD(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastBanner.classList.add('hidden');
    }

    const player = this.game.player;
    const room = this.game.currentRoom;
    if (!player || !room) return;

    // HP
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    this.hpFill.style.width = `${hpPct}%`;
    this.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    // Shield pips
    let shdHtml = '';
    for (let i = 0; i < player.maxShield; i++) {
      shdHtml += `<span class="pip ${i < player.shield ? 'shield-on' : ''}"></span>`;
    }
    this.shieldPips.innerHTML = shdHtml;

    // Dash pips
    let dashHtml = '';
    for (let i = 0; i < player.maxDashCharges; i++) {
      dashHtml += `<span class="pip ${i < player.dashCharges ? 'dash-on' : ''}"></span>`;
    }
    this.dashPips.innerHTML = dashHtml;

    // EMP bar
    const empReadyPct = Math.max(0, Math.min(100, (1 - player.empCooldown / player.empMaxCooldown) * 100));
    this.empFill.style.width = `${empReadyPct}%`;

    // Currencies & Weapon
    this.creditsEl.textContent = player.credits;
    this.shardsEl.textContent = player.shardsRun;
    this.weaponNameEl.textContent = player.weapon.name;

    // Sector & room status
    this.sectorBanner.textContent = this.game.dungeon.title;
    if (!room.cleared) {
      this.roomStatus.textContent =
        room.type === 'boss'
          ? '⚠ AMENAZA DE CLASE JEFE DETECTADA'
          : `COMBATE ACTIVO — OLEADA ${room.wave}/${room.totalWaves}`;
      this.roomStatus.classList.add('alert');
    } else {
      const labels = {
        start: 'PUNTO DE INSERCIÓN',
        shop: 'MERCADO NEGRO // ZONA SEGURA',
        treasure: 'TERMINAL DE MEJORAS // DESPEJADA',
        boss: 'NÚCLEO DEL SECTOR NEUTRALIZADO',
        combat: 'SALA DESPEJADA — PUERTAS ABIERTAS',
      };
      this.roomStatus.textContent = labels[room.type] || 'ZONA SEGURA';
      this.roomStatus.classList.remove('alert');
    }

    // Boss bar
    const boss = this.game.enemies.find((e) => e.isBoss);
    if (boss) {
      this.bossBarContainer.classList.remove('hidden');
      this.bossName.textContent = boss.name;
      this.bossPhase.textContent = boss.phase === 2 ? 'FASE II // SOBRECARGA' : 'FASE I';
      this.bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      this.bossBarContainer.classList.add('hidden');
    }

    // Interact prompt
    if (this.game.nearbyInteractable) {
      this.interactPrompt.textContent = this.game.nearbyInteractable.label;
      this.interactPrompt.classList.remove('hidden');
    } else {
      this.interactPrompt.classList.add('hidden');
    }

    // Draw Minimap
    this._renderMinimap();
  }

  refreshModsBar() {
    const player = this.game.player;
    if (!player) return;
    const grouped = new Map();
    for (const m of player.acquiredMods) {
      if (!grouped.has(m.id)) grouped.set(m.id, { mod: m, count: 0 });
      grouped.get(m.id).count += 1;
    }

    this.modsBar.innerHTML = '';
    for (const { mod, count } of grouped.values()) {
      const pill = document.createElement('div');
      pill.className = `mod-pill ${mod.rarity}`;
      pill.title = mod.desc;
      pill.textContent = `${mod.icon} ${mod.name}${count > 1 ? ` x${count}` : ''}`;
      this.modsBar.appendChild(pill);
    }
  }

  _renderMinimap() {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const dungeon = this.game.dungeon;
    const cur = this.game.currentRoom;
    if (!dungeon || !cur) return;

    const cellW = 22;
    const cellH = 16;
    const gap = 5;
    const stepX = cellW + gap;
    const stepY = cellH + gap;

    // Center minimap around current room
    const originX = w / 2 - cur.gx * stepX;
    const originY = h / 2 - cur.gy * stepY;

    // Draw connectors first
    ctx.strokeStyle = 'rgba(100, 140, 210, 0.35)';
    ctx.lineWidth = 2;
    for (const room of dungeon.rooms.values()) {
      if (!room.discovered) continue;
      const rx = originX + room.gx * stepX;
      const ry = originY + room.gy * stepY;
      for (const nKey of Object.values(room.doors)) {
        const nb = dungeon.rooms.get(nKey);
        if (!nb || !nb.discovered) continue;
        const nx = originX + nb.gx * stepX;
        const ny = originY + nb.gy * stepY;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(nx, ny);
        ctx.stroke();
      }
    }

    // Draw rooms
    for (const room of dungeon.rooms.values()) {
      if (!room.discovered) continue;
      const rx = originX + room.gx * stepX - cellW / 2;
      const ry = originY + room.gy * stepY - cellH / 2;

      let fill = room.visited ? '#1e2f4f' : '#10182b';
      let border = room.visited ? 'rgba(0, 240, 255, 0.45)' : 'rgba(148, 163, 184, 0.3)';

      if (room.type === 'boss') {
        fill = 'rgba(255, 42, 133, 0.35)';
        border = '#ff2a85';
      } else if (room.type === 'shop') {
        fill = 'rgba(255, 184, 0, 0.3)';
        border = '#ffb800';
      } else if (room.type === 'treasure') {
        fill = 'rgba(57, 255, 136, 0.28)';
        border = '#39ff88';
      }

      ctx.fillStyle = fill;
      ctx.fillRect(rx, ry, cellW, cellH);
      ctx.strokeStyle = room.key === cur.key ? '#00f0ff' : border;
      ctx.lineWidth = room.key === cur.key ? 2.2 : 1.2;
      ctx.strokeRect(rx, ry, cellW, cellH);

      if (room.key === cur.key) {
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath();
        ctx.arc(rx + cellW / 2, ry + cellH / 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  openUpgradeModal(choices, rerollCost) {
    this.rerollCostEl.textContent = rerollCost;
    this.btnReroll.disabled = this.game.player.credits < rerollCost;
    this.upgradeCards.innerHTML = '';

    for (const upg of choices) {
      const btn = document.createElement('button');
      btn.className = `upgrade-card rarity-${upg.rarity}`;
      btn.innerHTML = `
        <div class="upg-top">
          <span class="upg-icon">${upg.icon}</span>
          <span class="upg-rarity">${RARITY_LABEL[upg.rarity] || 'MOD'}</span>
        </div>
        <div class="upg-name">${upg.name}</div>
        <p class="upg-desc">${upg.desc}</p>
        <div class="upg-tag">${upg.tag}</div>
      `;
      btn.addEventListener('click', () => this.game.selectUpgrade(upg));
      this.upgradeCards.appendChild(btn);
    }

    this.showOnlyOverlay('upgrade');
  }

  openShopModal(items) {
    const player = this.game.player;
    this.shopCredits.textContent = player.credits;
    this.shopItems.innerHTML = '';

    for (const item of items) {
      const card = document.createElement('div');
      card.className = `shop-card ${item.sold ? 'sold' : ''}`;
      card.innerHTML = `
        <div class="weapon-title" style="font-size:15px">${item.name}</div>
        <p class="implant-desc">${item.desc}</p>
      `;
      const btn = document.createElement('button');
      btn.className = 'shop-buy-btn';
      btn.disabled = item.sold || player.credits < item.cost;
      btn.textContent = item.sold ? 'AGOTADO' : `COMPRAR — ${item.cost} ◈`;
      btn.addEventListener('click', () => this.game.buyShopItem(item));
      card.appendChild(btn);
      this.shopItems.appendChild(card);
    }

    this.showOnlyOverlay('shop');
  }

  openPauseModal() {
    const p = this.game.player;
    const stats = this.game.runStats;
    this.pauseStats.innerHTML = `
      <div class="stat-box"><div class="stat-box-label">SECTOR ACTUAL</div><div class="stat-box-val">0${this.game.floor}</div></div>
      <div class="stat-box"><div class="stat-box-label">ENEMIGOS ABATIDOS</div><div class="stat-box-val">${stats.kills}</div></div>
      <div class="stat-box"><div class="stat-box-label">CYBER-MODS</div><div class="stat-box-val">${p.acquiredMods.length}</div></div>
      <div class="stat-box"><div class="stat-box-label">MULTIPLICADOR DAÑO</div><div class="stat-box-val">${Math.round(p.mods.damageMult * 100)}%</div></div>
    `;
    this.showOnlyOverlay('pause');
  }

  openEndModal({ victory, floor, stats, shardsEarned }) {
    this.endEyebrow.textContent = victory ? 'PROTOCOLO OVERMIND NEUTRALIZADO' : 'SEÑAL DE OPERADOR PERDIDA';
    this.endTitle.textContent = victory ? '¡BRECHA COMPLETADA!' : 'CONEXIÓN TERMINADA';
    this.endTitle.className = `end-title ${victory ? 'victory' : 'defeat'}`;
    this.endSubtitle.textContent = victory
      ? 'Has destruido a los 3 Centinelas del Núcleo. Puedes extraer tus datos al Hub o continuar en Modo Infinito.'
      : 'Tus Núcleos de Datos se han guardado automáticamente. Instala Implantes Permanentes en el Hub para volver más fuerte.';

    const mins = Math.floor(stats.time / 60);
    const secs = String(Math.floor(stats.time % 60)).padStart(2, '0');
    this.endStats.innerHTML = `
      <div class="stat-box"><div class="stat-box-label">SECTOR ALCANZADO</div><div class="stat-box-val">SECTOR 0${floor}</div></div>
      <div class="stat-box"><div class="stat-box-label">ENEMIGOS ABATIDOS</div><div class="stat-box-val">${stats.kills}</div></div>
      <div class="stat-box"><div class="stat-box-label">SALAS DESPEJADAS</div><div class="stat-box-val">${stats.roomsCleared}</div></div>
      <div class="stat-box"><div class="stat-box-label">TIEMPO / MODS</div><div class="stat-box-val">${mins}:${secs} · ${this.game.player.acquiredMods.length}</div></div>
    `;
    this.endShardsEarned.textContent = `+${shardsEarned} ✦`;

    if (victory) {
      this.btnEndless.classList.remove('hidden');
    } else {
      this.btnEndless.classList.add('hidden');
    }

    this.showOnlyOverlay('end');
  }
}
