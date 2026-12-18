// Smooth follow camera with cursor look-ahead and trauma-based screen shake
import { clamp, lerp } from './math.js';

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeRot = 0;
  }

  snap(x, y) {
    this.x = x;
    this.y = y;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeRot = 0;
  }

  addTrauma(amount) {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  update(dt, targetX, targetY, aimX, aimY, roomBounds, viewWidth, viewHeight) {
    // Fit room comfortably on different viewports
    const fitX = (viewWidth - 80) / (roomBounds.width + 120);
    const fitY = (viewHeight - 100) / (roomBounds.height + 120);
    const desiredZoom = clamp(Math.min(fitX, fitY, 1.08), 0.72, 1.08);
    this.zoom = lerp(this.zoom, desiredZoom, 1 - Math.exp(-8 * dt));

    // Subtle look-ahead toward cursor
    const lookX = clamp((aimX - targetX) * 0.16, -90, 90);
    const lookY = clamp((aimY - targetY) * 0.16, -65, 65);

    const desiredX = targetX + lookX;
    const desiredY = targetY + lookY;

    const followRate = 1 - Math.exp(-10 * dt);
    this.x = lerp(this.x, desiredX, followRate);
    this.y = lerp(this.y, desiredY, followRate);

    // Softly keep room centered if viewport is larger than room
    const halfViewW = viewWidth / (2 * this.zoom);
    const halfViewH = viewHeight / (2 * this.zoom);
    const pad = 90;

    if (halfViewW * 2 >= roomBounds.width + pad * 2) {
      this.x = lerp(this.x, roomBounds.width / 2 + lookX * 0.28, followRate);
    } else {
      this.x = clamp(this.x, halfViewW - pad, roomBounds.width - halfViewW + pad);
    }

    if (halfViewH * 2 >= roomBounds.height + pad * 2) {
      this.y = lerp(this.y, roomBounds.height / 2 + lookY * 0.28, followRate);
    } else {
      this.y = clamp(this.y, halfViewH - pad, roomBounds.height - halfViewH + pad);
    }

    // Trauma decay (quadratic shake amplitude)
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      const shake = this.trauma * this.trauma;
      this.shakeX = (Math.random() * 2 - 1) * 18 * shake;
      this.shakeY = (Math.random() * 2 - 1) * 18 * shake;
      this.shakeRot = (Math.random() * 2 - 1) * 0.015 * shake;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeRot = 0;
    }
  }
}
