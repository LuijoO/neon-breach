// Smooth follow camera with cursor look-ahead, trauma screen shake, and Hades bottom-HUD framing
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
    // Fit room cleanly between compact top banner and Hades bottom HUD dock
    const fitX = (viewWidth - 84) / (roomBounds.width + 90);
    const fitY = (viewHeight - 170) / (roomBounds.height + 90);
    const desiredZoom = clamp(Math.min(fitX, fitY, 1.06), 0.72, 1.06);
    this.zoom = lerp(this.zoom, desiredZoom, 1 - Math.exp(-8 * dt));

    // Slight positive Y offset so the room sits slightly higher, completely clear of the bottom Hades HUD
    const lookX = clamp((aimX - targetX) * 0.14, -80, 80);
    const lookY = clamp((aimY - targetY) * 0.14, -55, 55) + 18;

    const desiredX = targetX + lookX;
    const desiredY = targetY + lookY;

    const followRate = 1 - Math.exp(-10 * dt);
    this.x = lerp(this.x, desiredX, followRate);
    this.y = lerp(this.y, desiredY, followRate);

    const halfViewW = viewWidth / (2 * this.zoom);
    const halfViewH = viewHeight / (2 * this.zoom);
    const pad = 80;

    if (halfViewW * 2 >= roomBounds.width + pad * 2) {
      this.x = lerp(this.x, roomBounds.width / 2 + lookX * 0.25, followRate);
    } else {
      this.x = clamp(this.x, halfViewW - pad, roomBounds.width - halfViewW + pad);
    }

    if (halfViewH * 2 >= roomBounds.height + pad * 2) {
      this.y = lerp(this.y, roomBounds.height / 2 + 16 + lookY * 0.2, followRate);
    } else {
      this.y = clamp(this.y, halfViewH - pad, roomBounds.height - halfViewH + pad);
    }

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
