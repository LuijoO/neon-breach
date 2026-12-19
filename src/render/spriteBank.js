// UMBRAL 70 — Optimized 60 FPS Sprite Bank with pre-baked white hit-flash, frost, and dash-ghost silhouettes

const SPRITE_FILES = {
  kael: 'assets/sprites/kael.png',
  stalker: 'assets/sprites/stalker.png',
  sentinel: 'assets/sprites/sentinel.png',
  sniper: 'assets/sprites/sniper.png',
  turret: 'assets/sprites/turret.png',
  swarmer: 'assets/sprites/swarmer.png',
  enforcer: 'assets/sprites/enforcer.png',
  boss_archon: 'assets/sprites/boss_archon.png',
  prop_urn: 'assets/sprites/prop_urn.png',
  prop_altar: 'assets/sprites/prop_altar.png',
  prop_merchant: 'assets/sprites/prop_merchant.png',
};

function bakeTintedSilhouette(img, color) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export class SpriteBank {
  constructor() {
    this.entries = new Map();
    this.loadAll();
  }

  loadAll() {
    for (const [id, src] of Object.entries(SPRITE_FILES)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;

      const onReady = () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const entry = {
          img,
          flash: bakeTintedSilhouette(img, '#ffffff'),
          frost: bakeTintedSilhouette(img, '#7dd3fc'),
          ghostCyan: id === 'kael' ? bakeTintedSilhouette(img, '#2ee6c5') : null,
          ghostGold: id === 'kael' ? bakeTintedSilhouette(img, '#ffe066') : null,
        };
        this.entries.set(id, entry);
      };

      if (img.decode) {
        img.decode().then(onReady).catch(() => {
          img.onload = onReady;
        });
      } else {
        img.onload = onReady;
      }
    }
  }

  get(id) {
    return this.entries.get(id) || null;
  }
}
