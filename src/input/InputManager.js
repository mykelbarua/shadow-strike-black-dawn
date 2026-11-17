import { DEFAULT_BINDINGS, sanitizeBindings, codeLabel } from './bindings.js';

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.actionPressed = new Set();
    this.bindings = sanitizeBindings(DEFAULT_BINDINGS);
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
    this._active = false;
    this.lockRequested = false;
    this.fallback = false;
    this.lastMouse = null;
    this.abort = new AbortController();
    const options = { signal: this.abort.signal };
    window.addEventListener('keydown', event => {
      if (!this.keyboardContext(event) || event.metaKey || event.altKey || event.ctrlKey && !/^Control/.test(event.code) || event.shiftKey && event.code === 'Tab') return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      if (event.repeat || this.keys.has(event.code)) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
      for (const [action, codes] of Object.entries(this.bindings)) if (codes.includes(event.code)) this.actionPressed.add(action);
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
      if (event.button === 0) { this.mouseFire = true; this.pressed.add('Fire'); this.pressAction('fire'); }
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
      if (!this.locked && this.active && !this.fallback && !this.touchMode) { this.reset(); this.onUnlock?.(); }
    }, options);
    document.addEventListener('pointerlockerror', () => this.useFallback(), options);
    window.addEventListener('blur', () => { this.reset(); this.onBlur?.(); }, options);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.reset(); this.onBlur?.(); }
    }, options);
  }
  get active() { return this._active; }
  set active(value) { this._active = Boolean(value); if (!this._active) this.reset(); }
  get fire() { return this.actionDown('fire'); }
  set fire(value) { this.mouseFire = value; }
  get aim() { return this.actionDown('aim'); }
  set aim(value) { this.mouseAim = value; }
  get locked() { return document.pointerLockElement === this.canvas; }
  keyboardContext(event) {
    if (!this.active) return false;
    const blocked = target => target?.isContentEditable || target?.closest?.('input,select,textarea,button,[contenteditable]:not([contenteditable="false"]),[role="button"],[role="textbox"]');
    if (blocked(event.target) || blocked(document.activeElement)) return false;
    return this.locked || this.touchMode || document.activeElement === this.canvas || event.target === this.canvas;
  }
  actionDown(action) {
    if (action === 'fire' && (this.mouseFire || this.touchFire)) return true;
    if (action === 'aim' && (this.mouseAim || this.touchAim)) return true;
    if (action === 'sprint' && this.touchSprint) return true;
    return Boolean(this.bindings[action]?.some(code => this.keys.has(code)));
  }
  consumeAction(action) {
    const result = this.actionPressed.delete(action);
    for (const code of this.bindings[action] || []) this.pressed.delete(code);
    if (action === 'fire') this.pressed.delete('Fire');
    return result;
  }
  pressAction(action) { if (this.active && Object.hasOwn(this.bindings, action)) this.actionPressed.add(action); }
  bindingLabel(action) { return this.bindings[action]?.map(codeLabel).join(' / ') || (action === 'aim' ? 'RMB' : 'Unbound'); }
  setBindings(map) { this.bindings = sanitizeBindings(map); this.reset(); return this.bindings; }
  setTouchMode(enabled) {
    if (enabled === this.touchMode) return;
    this.reset(); this.touchMode = enabled;
    if (enabled) this.unlock();
    this.onTouchMode?.(enabled);
  }
  down(code) { return this.keys.has(code) || code === 'ShiftLeft' && this.touchSprint; }
  consume(code) {
    const result = this.pressed.delete(code);
    if (result) for (const [action, codes] of Object.entries(this.bindings)) if (codes.includes(code) || code === 'Fire' && action === 'fire') this.actionPressed.delete(action);
    return result;
  }
  lock() {
    this.canvas.focus();
    if (this.touchMode) return;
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
    this.keys.clear(); this.pressed.clear(); this.actionPressed.clear();
    this.mouseFire = this.mouseAim = this.touchFire = this.touchAim = this.touchSprint = false;
    this.moveX = this.moveY = this.mouseX = this.mouseY = this.wheel = 0; this.lastMouse = null;
    this.onReset?.();
  }
  endFrame() { this.pressed.clear(); this.actionPressed.clear(); this.mouseX = this.mouseY = this.wheel = 0; }
  dispose() { this.reset(); this.abort.abort(); this.unlock(); }
}
