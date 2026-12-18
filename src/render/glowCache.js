// Pre-rendered offscreen neon glow sprites for 60 FPS additive bloom without per-frame shadowBlur

const PALETTE = {
  cyan: [0, 240, 255],
  magenta: [255, 42, 133],
  amber: [255, 184, 0],
  lime: [57, 255, 136],
  violet: [168, 85, 247],
  blue: [56, 189, 248],
  red: [255, 65, 65],
  orange: [255, 120, 30],
  white: [235, 248, 255],
};

export class GlowCache {
  constructor() {
    this.sprites = new Map();
    for (const [name, rgb] of Object.entries(PALETTE)) {
      this.sprites.set(name, this._createRadialSprite(rgb, 96));
    }
  }

  _createRadialSprite([r, g, b], size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size / 2;

    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(255, 255, 255, 0.92)`);
    grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.72)`);
    grad.addColorStop(0.48, `rgba(${r}, ${g}, ${b}, 0.24)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return canvas;
  }

  drawGlow(ctx, colorName, x, y, radius, alpha = 1) {
    const sprite = this.sprites.get(colorName) || this.sprites.get('cyan');
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = prevAlpha;
  }
}
