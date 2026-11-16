export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseFire = false;
    this.mouseAim = false;
    this.touchFire = false;
    this.touchAim = false;
    this.touchSprint = false;
    this.moveX = 0; this.moveY = 0;
    this.touchMode = Boolean(window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && window.innerWidth < 1100);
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
    canvas.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch') this.setTouchMode(true);
      else if (event.pointerType === 'mouse' && this.touchMode) this.setTouchMode(false);
    }, options);
    canvas.addEventListener('mousedown', event => {
      if (!this.active || event.sourceCapabilities?.firesTouchEvents || this.touchMode) return;
      if (event.button === 0) { this.mouseFire = true; this.pressed.add('Fire'); }
      if (event.button === 2) this.mouseAim = true;
      if (!this.locked && !this.lockRequested && !this.fallback) this.lock();
    }, options);
    window.addEventListener('mouseup', event => {
      if (event.button === 0) this.mouseFire = false;
      if (event.button === 2) this.mouseAim = false;
    }, options);
    canvas.addEventListener('contextmenu', event => event.preventDefault(), options);
    canvas.addEventListener('wheel', event => {
      if (this.active) { event.preventDefault(); this.wheel = Math.sign(event.deltaY); }
    }, { ...options, passive: false });
    document.addEventListener('pointerlockchange', () => {
      this.lockRequested = false;
      if (!this.locked && this.active && !this.fallback && !this.touchMode) this.onUnlock?.();
    }, options);
    document.addEventListener('pointerlockerror', () => this.useFallback(), options);
    window.addEventListener('blur', () => { this.reset(); this.onBlur?.(); }, options);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.reset(); this.onBlur?.(); }
    }, options);
  }
  get fire() { return this.mouseFire || this.touchFire; }
  set fire(value) { this.mouseFire = value; }
  get aim() { return this.mouseAim || this.touchAim; }
  set aim(value) { this.mouseAim = value; }
  get locked() { return document.pointerLockElement === this.canvas; }
  setTouchMode(enabled) {
    if (enabled === this.touchMode) return;
    this.reset(); this.touchMode = enabled;
    if (enabled) this.unlock();
    this.onTouchMode?.(enabled);
  }
  down(code) { return this.keys.has(code) || code === 'ShiftLeft' && this.touchSprint; }
  consume(code) { const result = this.pressed.has(code); this.pressed.delete(code); return result; }
  lock() {
    if (this.touchMode) return;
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
  reset() {
    this.keys.clear(); this.pressed.clear(); this.mouseFire = this.mouseAim = this.touchFire = this.touchAim = this.touchSprint = false;
    this.moveX = this.moveY = this.mouseX = this.mouseY = this.wheel = 0; this.lastMouse = null;
    this.onReset?.();
  }
  endFrame() { this.pressed.clear(); this.mouseX = this.mouseY = this.wheel = 0; }
  dispose() { this.abort.abort(); this.unlock(); }
}
