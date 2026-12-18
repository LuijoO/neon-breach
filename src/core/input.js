// Responsive keyboard & mouse input with input buffering for dash and EMP

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseScreen = { x: 0, y: 0 };
    this.mouseWorld = { x: 0, y: 0 };
    this.mouseDownLeft = false;
    this.mouseDownRight = false;

    // Input buffers (in seconds) so actions feel ultra-crisp
    this.dashBuffer = 0;
    this.empBuffer = 0;
    this.interactPressed = false;
    this.pausePressed = false;
    this.mutePressed = false;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      const alreadyDown = this.keys.has(code);
      this.keys.add(code);

      if (!alreadyDown) {
        if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
          this.dashBuffer = 0.13;
        }
        if (code === 'KeyQ') {
          this.empBuffer = 0.14;
        }
        if (code === 'KeyE') {
          this.interactPressed = true;
        }
        if (code === 'Escape' || code === 'KeyP') {
          this.pausePressed = true;
        }
        if (code === 'KeyM') {
          this.mutePressed = true;
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreen.x = e.clientX - rect.left;
      this.mouseScreen.y = e.clientY - rect.top;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreen.x = e.clientX - rect.left;
      this.mouseScreen.y = e.clientY - rect.top;
      if (e.button === 0) {
        this.mouseDownLeft = true;
      } else if (e.button === 2) {
        this.mouseDownRight = true;
        this.empBuffer = 0.14;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.mouseDownRight = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  updateWorldMouse(camera, viewWidth, viewHeight) {
    this.mouseWorld.x = camera.x + (this.mouseScreen.x - viewWidth / 2) / camera.zoom;
    this.mouseWorld.y = camera.y + (this.mouseScreen.y - viewHeight / 2) / camera.zoom;
  }

  consumeDash() {
    if (this.dashBuffer > 0) {
      this.dashBuffer = 0;
      return true;
    }
    return false;
  }

  consumeEmp() {
    if (this.empBuffer > 0) {
      this.empBuffer = 0;
      return true;
    }
    return false;
  }

  consumeInteract() {
    if (this.interactPressed) {
      this.interactPressed = false;
      return true;
    }
    return false;
  }

  consumePause() {
    if (this.pausePressed) {
      this.pausePressed = false;
      return true;
    }
    return false;
  }

  consumeMute() {
    if (this.mutePressed) {
      this.mutePressed = false;
      return true;
    }
    return false;
  }

  stepTimers(dt) {
    if (this.dashBuffer > 0) this.dashBuffer = Math.max(0, this.dashBuffer - dt);
    if (this.empBuffer > 0) this.empBuffer = Math.max(0, this.empBuffer - dt);
  }

  clearTransient() {
    this.interactPressed = false;
    this.pausePressed = false;
    this.mutePressed = false;
    this.dashBuffer = 0;
    this.empBuffer = 0;
  }
}
