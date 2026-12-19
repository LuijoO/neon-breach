// UMBRAL 70 — Professional Hades Bottom-Dock HUD, Radial Skill Cooldowns, Speaker Portraits & Clear Stat Highlights
import { WEAPON_LIST } from '../combat/weapons.js';
import { RARITY_LABEL } from '../combat/upgrades.js';
import { IMPLANTS_CATALOG } from '../core/storage.js';
import { DIALOGUE, PORTRAIT_SRC } from '../narrative/dialogue.js';

function highlightNumbers(text) {
  return text.replace(/([+-]?\d+(?:\.\d+)?%?s?)/g, '<span class="stat-hl">$1</span>');
}

const WEAPON_BADGES = {
  astral_blade: { icon: '⚔', short: 'FILO' },
  gravity_shards: { icon: '✹', short: 'LLUVIA' },
  synaptic_lance: { icon: '⚡', short: 'LANZA' },
};

export class UIController {
  constructor(game) {
    this.game = game;
    this._cacheElements();
    this._bindStaticListeners();
    this.toastTimer = 0;
    this.dialogueTimer = 0;
  }

  _cacheElements() {
    this.hud = document.getElementById('hud');
    this.miniPortraitFrame = document.getElementById('hud-mini-portrait-frame');
    this.hpFill = document.getElementById('hud-hp-fill');
    this.hpText = document.getElementById('hud-hp-text');
    this.mentalFill = document.getElementById('hud-mental-fill');
    this.mentalText = document.getElementById('hud-mental-text');
    this.mentalHint = document.getElementById('hud-mental-hint');
    this.shieldPips = document.getElementById('hud-shield-pips');
    this.creditsEl = document.getElementById('hud-credits');
    this.shardsEl = document.getElementById('hud-shards');

    // Bottom Hades Ability Slots
    this.skillWeaponIcon = document.getElementById('skill-weapon-icon');
    this.skillWeaponLabel = document.getElementById('skill-weapon-label');
    this.slotDash = document.getElementById('slot-dash');
    this.skillDashCharges = document.getElementById('skill-dash-charges');
    this.cdDash = document.getElementById('cd-dash');
    this.slotEmp = document.getElementById('slot-emp');
    this.skillEmpTimer = document.getElementById('skill-emp-timer');
    this.cdEmp = document.getElementById('cd-emp');

    this.sectorBanner = document.getElementById('sector-banner');
    this.roomStatus = document.getElementById('room-status');
    this.modsBar = document.getElementById('hud-mods-bar');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.toastBanner = document.getElementById('toast-banner');

    this.dialogueBox = document.getElementById('dialogue-box');
    this.dialoguePortrait = document.getElementById('dialogue-portrait');
    this.dialogueSpeaker = document.getElementById('dialogue-speaker');
    this.dialogueText = document.getElementById('dialogue-text');

    this.bossBarContainer = document.getElementById('boss-bar-container');
    this.bossName = document.getElementById('boss-name');
    this.bossPhase = document.getElementById('boss-phase');
    this.bossHpFill = document.getElementById('boss-hp-fill');

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this.btnMute = document.getElementById('btn-mute');
    this.btnPause = document.getElementById('btn-pause');

    this.hubOverlay = document.getElementById('hub-overlay');
    this.upgradeOverlay = document.getElementById('upgrade-overlay');
    this.shopOverlay = document.getElementById('shop-overlay');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.endOverlay = document.getElementById('end-overlay');

    this.hubShards = document.getElementById('hub-shards');
    this.hubBestPotential = document.getElementById('hub-best-potential');
    this.hubRuns = document.getElementById('hub-runs');
    this.hubQuoteAvatar = document.getElementById('hub-quote-avatar');
    this.hubQuoteSpeaker = document.getElementById('hub-quote-speaker');
    this.hubQuoteText = document.getElementById('hub-quote-text');
    this.weaponGrid = document.getElementById('weapon-grid');
    this.implantsGrid = document.getElementById('implants-grid');
    this.seedInput = document.getElementById('seed-input');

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
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.activateHubTab(btn.dataset.tab));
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
    document.getElementById('btn-to-hub').addEventListener('click', () => this.game.returnToHub('implants'));
    this.btnEndless.addEventListener('click', () => this.game.continueEndless());
  }

  renderHub() {
    const store = this.game.storage;
    const data = store.data;
    this.hubShards.textContent = `${data.shards} ✦`;
    this.hubBestPotential.textContent = `${data.bestPotential || 15}%`;
    this.hubRuns.textContent = data.runsPlayed;
    this.updateMuteIcon(data.muted);

    let quote = DIALOGUE.sanctuary.firstRun;
    if (data.runsPlayed > 0) {
      if (data.lastRunVictory) {
        quote = DIALOGUE.sanctuary.afterVictory;
      } else {
        quote = DIALOGUE.sanctuary.afterDefeat[data.runsPlayed % DIALOGUE.sanctuary.afterDefeat.length];
      }
    }
    this.hubQuoteAvatar.src = PORTRAIT_SRC[quote.portrait] || PORTRAIT_SRC.vespera;
    this.hubQuoteAvatar.alt = quote.speaker;
    this.hubQuoteSpeaker.textContent = quote.speaker;
    this.hubQuoteText.textContent = `«${quote.text}»`;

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
          <div class="wbar"><span>PODER</span><div class="wbar-track"><div class="wbar-fill" style="width:${w.bars.damage}%;background:${w.color}"></div></div></div>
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
        <p class="implant-desc">${highlightNumbers(imp.desc)}</p>
        <div class="implant-lvl">Activo: ${lvl > 0 ? imp.formatBonus(lvl) : 'Sellado'}</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'implant-buy-btn';
      btn.disabled = !canBuy;
      btn.textContent = maxed ? 'SELLO COMPLETO' : `GRABAR SELLO — ${cost} ✦`;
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

  showDialogue(entry, duration = 5.0) {
    if (!entry) return;
    this.dialoguePortrait.src = PORTRAIT_SRC[entry.portrait] || PORTRAIT_SRC.kael;
    this.dialogueSpeaker.textContent = entry.speaker;
    this.dialogueText.textContent = entry.text;
    this.dialogueBox.classList.remove('hidden');
    this.dialogueTimer = duration;
  }

  activateHubTab(tabName = 'deploy') {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    document.querySelectorAll('.hub-section').forEach((s) => s.classList.add('hidden'));
    const el = document.getElementById(`tab-${tabName}`);
    if (el) el.classList.remove('hidden');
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
    } else if (name === 'upgrade' || name === 'shop' || name === 'pause' || name === 'end') {
      // Hide busy HUD cleanly during choice/shop/end modals (Hades clarity!)
      this.hud.classList.add('hidden');
      if (name === 'upgrade') this.upgradeOverlay.classList.remove('hidden');
      if (name === 'shop') this.shopOverlay.classList.remove('hidden');
      if (name === 'pause') this.pauseOverlay.classList.remove('hidden');
      if (name === 'end') this.endOverlay.classList.remove('hidden');
    } else {
      this.hud.classList.remove('hidden');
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
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.dialogueBox.classList.add('hidden');
    }

    const player = this.game.player;
    const room = this.game.currentRoom;
    if (!player || !room) return;

    // Reactive Kael mini-portrait border
    const hpRatio = player.hp / player.maxHp;
    this.miniPortraitFrame.classList.toggle('low-hp', hpRatio <= 0.3);
    this.miniPortraitFrame.classList.toggle('ascended', player.mentalPotential >= 70 && hpRatio > 0.3);

    // HP & Égida
    this.hpFill.style.width = `${Math.max(0, Math.min(100, hpRatio * 100))}%`;
    this.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    let shdHtml = '';
    for (let i = 0; i < player.maxShield; i++) {
      shdHtml += `<span class="pip ${i < player.shield ? 'shield-on' : ''}"></span>`;
    }
    this.shieldPips.innerHTML = shdHtml;

    // Mental Potential gauge + clear next-milestone explanation
    const psiNorm = Math.max(0, Math.min(100, ((player.mentalPotential - 15) / 55) * 100));
    this.mentalFill.style.width = `${Math.max(4, psiNorm)}%`;
    this.mentalText.textContent = `${Math.floor(player.mentalPotential)}% · ${player.potentialTierName}`;

    if (player.mentalPotential < 30) {
      this.mentalHint.textContent = 'Próx. 30%: +15% Daño y Sello Rúnico';
    } else if (player.mentalPotential < 50) {
      this.mentalHint.textContent = 'Próx. 50%: +16% Vel. y Runa Orbital';
    } else if (player.mentalPotential < 70) {
      this.mentalHint.textContent = 'Próx. 70%: Estado Ascendido (+45% Daño)';
    } else {
      this.mentalHint.textContent = '★ ESTADO ASCENDIDO 70% ACTIVO';
    }

    // Currencies
    this.creditsEl.textContent = player.credits;
    this.shardsEl.textContent = player.shardsRun;

    // 3 Hades Skill Slots (Weapon, Dash radial CD, Colapso radial CD)
    const wb = WEAPON_BADGES[player.weapon.id] || WEAPON_BADGES.astral_blade;
    this.skillWeaponIcon.textContent = wb.icon;
    this.skillWeaponLabel.textContent = wb.short;

    this.skillDashCharges.textContent = `${player.dashCharges}/${player.maxDashCharges}`;
    const dashCdPct =
      player.dashCharges < player.maxDashCharges
        ? Math.max(0, Math.min(100, (1 - player.dashRechargeTimer / player.dashCooldown) * 100))
        : 0;
    this.cdDash.style.setProperty('--cd', `${dashCdPct.toFixed(1)}%`);
    this.slotDash.classList.toggle('on-cd', player.dashCharges === 0);

    const empCdPct = player.empCooldown > 0 ? Math.max(0, Math.min(100, (player.empCooldown / player.empMaxCooldown) * 100)) : 0;
    this.cdEmp.style.setProperty('--cd', `${empCdPct.toFixed(1)}%`);
    this.slotEmp.classList.toggle('on-cd', player.empCooldown > 0);
    this.skillEmpTimer.textContent = player.empCooldown > 0 ? `${player.empCooldown.toFixed(1)}s` : '';

    // Sector banner & clear Objective line
    this.sectorBanner.textContent = this.game.dungeon.title;
    if (!room.cleared) {
      this.roomStatus.textContent =
        room.type === 'boss'
          ? 'Objetivo: ¡Derrota al Guardián del Sector!'
          : `Objetivo: Elimina las amenazas (Oleada ${room.wave}/${room.totalWaves})`;
      this.roomStatus.classList.add('alert');
    } else {
      const labels = {
        start: 'Objetivo: Elige una puerta para explorar las ruinas',
        shop: 'Mercader de Ceniza · Pulsa [E] para comerciar o cruza una puerta',
        treasure: 'Altar de Sinapsis · Pulsa [E] para elegir una Bendición',
        boss: '¡Guardián derrotado! Recoge tu Altar y cruza el Portal [E]',
        combat: 'Sala despejada · Elige tu siguiente puerta (mira el icono)',
      };
      this.roomStatus.textContent = labels[room.type] || 'Explora el sector';
      this.roomStatus.classList.remove('alert');
    }

    // Boss bar
    const boss = this.game.enemies.find((e) => e.isBoss);
    if (boss) {
      this.bossBarContainer.classList.remove('hidden');
      this.bossName.textContent = boss.name;
      this.bossPhase.textContent = boss.phase === 2 ? 'FASE II // DESBORDE' : 'FASE I';
      this.bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      this.bossBarContainer.classList.add('hidden');
    }

    if (this.game.nearbyInteractable) {
      this.interactPrompt.textContent = this.game.nearbyInteractable.label;
      this.interactPrompt.classList.remove('hidden');
    } else {
      this.interactPrompt.classList.add('hidden');
    }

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

    const originX = w / 2 - cur.gx * stepX;
    const originY = h / 2 - cur.gy * stepY;

    ctx.strokeStyle = 'rgba(212, 168, 67, 0.35)';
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

    for (const room of dungeon.rooms.values()) {
      if (!room.discovered) continue;
      const rx = originX + room.gx * stepX - cellW / 2;
      const ry = originY + room.gy * stepY - cellH / 2;

      let fill = room.visited ? '#2c1e26' : '#181016';
      let border = room.visited ? 'rgba(212, 168, 67, 0.55)' : 'rgba(179, 159, 164, 0.3)';

      if (room.type === 'boss') {
        fill = 'rgba(255, 59, 107, 0.35)';
        border = '#ff3b6b';
      } else if (room.type === 'shop') {
        fill = 'rgba(212, 168, 67, 0.35)';
        border = '#d4a843';
      } else if (room.type === 'treasure') {
        fill = 'rgba(180, 92, 255, 0.32)';
        border = '#b45cff';
      }

      ctx.fillStyle = fill;
      ctx.fillRect(rx, ry, cellW, cellH);
      ctx.strokeStyle = room.key === cur.key ? '#2ee6c5' : border;
      ctx.lineWidth = room.key === cur.key ? 2.2 : 1.2;
      ctx.strokeRect(rx, ry, cellW, cellH);

      if (room.key === cur.key) {
        ctx.fillStyle = '#2ee6c5';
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
          <span class="upg-rarity">${RARITY_LABEL[upg.rarity] || 'SINAPSIS'}</span>
        </div>
        <div class="upg-name">${upg.name}</div>
        <p class="upg-desc">${highlightNumbers(upg.desc)}</p>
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
        <p class="implant-desc">${highlightNumbers(item.desc)}</p>
      `;
      const btn = document.createElement('button');
      btn.className = 'shop-buy-btn';
      btn.disabled = item.sold || player.credits < item.cost;
      btn.textContent = item.sold ? 'AGOTADO' : `INTERCAMBIAR — ${item.cost} ◈`;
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
      <div class="stat-box"><div class="stat-box-label">POTENCIAL MENTAL</div><div class="stat-box-val">${Math.floor(p.mentalPotential)}%</div></div>
      <div class="stat-box"><div class="stat-box-label">ENEMIGOS ABATIDOS</div><div class="stat-box-val">${stats.kills}</div></div>
      <div class="stat-box"><div class="stat-box-label">BENDICIONES</div><div class="stat-box-val">${p.acquiredMods.length}</div></div>
      <div class="stat-box"><div class="stat-box-label">PODER MÁGICO</div><div class="stat-box-val">${Math.round(p.mods.damageMult * p.potentialDamageBonus * 100)}%</div></div>
    `;
    this.showOnlyOverlay('pause');
  }

  openEndModal({ victory, floor, stats, shardsEarned }) {
    this.endEyebrow.textContent = victory ? 'CÚPULA DEL CÉNIT ALCANZADA' : 'ECO RECUPERADO POR EL SANTUARIO';
    this.endTitle.textContent = victory ? '¡UMBRAL CONQUISTADO!' : 'CONCIENCIA REIMPRESA';
    this.endTitle.className = `end-title ${victory ? 'victory' : 'defeat'}`;
    this.endSubtitle.textContent = victory
      ? 'Has vencido al Arconte Solis. Vespera puede extraer tu señal al Santuario o abrir la Brecha Astral (Modo Infinito).'
      : 'Vespera recuperó tus sinapsis antes del colapso. Graba nuevos Sellos en el Santuario y regresa más cerca del 70%.';

    const mins = Math.floor(stats.time / 60);
    const secs = String(Math.floor(stats.time % 60)).padStart(2, '0');
    this.endStats.innerHTML = `
      <div class="stat-box"><div class="stat-box-label">SECTOR ALCANZADO</div><div class="stat-box-val">SECTOR 0${floor}</div></div>
      <div class="stat-box"><div class="stat-box-label">POTENCIAL MENTAL</div><div class="stat-box-val">${Math.floor(this.game.player.mentalPotential)}%</div></div>
      <div class="stat-box"><div class="stat-box-label">ENEMIGOS ABATIDOS</div><div class="stat-box-val">${stats.kills}</div></div>
      <div class="stat-box"><div class="stat-box-label">TIEMPO / SINAPSIS</div><div class="stat-box-val">${mins}:${secs} · ${this.game.player.acquiredMods.length}</div></div>
    `;
    this.endShardsEarned.textContent = `+${shardsEarned} ✦`;

    if (victory) this.btnEndless.classList.remove('hidden');
    else this.btnEndless.classList.add('hidden');

    this.showOnlyOverlay('end');
  }
}
