export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.fire = false;
    this.aim = false;
    this.wheel = 0;
    this.active = false;
    this.lockRequested = false;
    this.fallback = false;
    this.lastMouse = null;
    this.abort = new AbortController();
    const options = { signal: this.abort.signal };
    window.addEventListener('keydown', event => {
      if (/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
      if (this.active && ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      if (!this.keys.has(event.code)) this.pressed.add(event.code);
      this.keys.add(event.code);
    }, options);
    window.addEventListener('keyup', event => this.keys.delete(event.code), options);
    window.addEventListener('mousemove', event => {
      if (!this.active) return;
      if (this.locked) { this.mouseX += event.movementX; this.mouseY += event.movementY; }
      else if (this.fallback && event.target === canvas) {
        if (this.lastMouse) { this.mouseX += event.clientX - this.lastMouse.x; this.mouseY += event.clientY - this.lastMouse.y; }
        this.lastMouse = { x: event.clientX, y: event.clientY };
      }
    }, options);
    canvas.addEventListener('mousedown', event => {
      if (!this.active) return;
      if (event.button === 0) this.fire = true;
      if (event.button === 2) this.aim = true;
      if (!this.locked && !this.lockRequested && !this.fallback) this.lock();
    }, options);
    window.addEventListener('mouseup', event => {
      if (event.button === 0) this.fire = false;
      if (event.button === 2) this.aim = false;
    }, options);
    canvas.addEventListener('contextmenu', event => event.preventDefault(), options);
    canvas.addEventListener('wheel', event => {
      if (this.active) { event.preventDefault(); this.wheel = Math.sign(event.deltaY); }
    }, { ...options, passive: false });
    document.addEventListener('pointerlockchange', () => {
      this.lockRequested = false;
      if (!this.locked && this.active && !this.fallback) this.onUnlock?.();
    }, options);
    document.addEventListener('pointerlockerror', () => this.useFallback(), options);
    window.addEventListener('blur', () => { this.reset(); this.onBlur?.(); }, options);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.reset(); this.onBlur?.(); }
    }, options);
  }
  get locked() { return document.pointerLockElement === this.canvas; }
  down(code) { return this.keys.has(code); }
  consume(code) { const result = this.pressed.has(code); this.pressed.delete(code); return result; }
  lock() {
    this.canvas.focus();
    if (!this.canvas.requestPointerLock) { this.useFallback(); return; }
    this.lockRequested = true;
    try {
      const result = this.canvas.requestPointerLock();
      result?.catch(() => this.useFallback());
    } catch { this.useFallback(); }
  }
  useFallback() {
    this.lockRequested = false;
    this.fallback = true;
    this.onFallback?.();
  }
  unlock() { if (this.locked) document.exitPointerLock(); }
  reset() { this.keys.clear(); this.pressed.clear(); this.fire = false; this.aim = false; this.mouseX = this.mouseY = this.wheel = 0; this.lastMouse = null; }
  endFrame() { this.pressed.clear(); this.mouseX = this.mouseY = this.wheel = 0; }
  dispose() { this.abort.abort(); this.unlock(); }
}
