export function joystickAxes(dx, dy, radius) {
  const distance = Math.hypot(dx, dy);
  if (distance < radius * 0.14) return { x: 0, y: 0 };
  const magnitude = Math.min(1, (distance / radius - 0.14) / 0.86);
  return { x: dx / distance * magnitude, y: -dy / distance * magnitude };
}

export class TouchControls {
  constructor(root, input, settings) {
    this.input = input; this.settings = settings; this.pointers = new Map();
    this.element = document.createElement('div');
    this.element.className = 'touch-controls';
    this.element.setAttribute('aria-label', 'Touch gameplay controls');
    this.element.innerHTML = `
      <div class="touch-look" data-touch="look" aria-label="Drag to look"><span>DRAG TO LOOK</span></div>
      <div class="touch-stick" data-touch="move" role="group" aria-label="Movement joystick"><i></i><span>MOVE</span></div>
      <div class="touch-utility">
        <button data-action-id="view" aria-label="Toggle first-person aim">VIEW</button>
        <button data-action-id="shoulder" aria-label="Switch camera shoulder">SHOULDER</button>
        <button data-action-id="fireMode" aria-label="Change fire mode">MODE</button>
        <button data-action-id="cycleWeapon" aria-label="Cycle weapon">CYCLE</button>
        <button data-action-id="map" aria-label="Open map" hidden>MAP</button>
        <button data-action-id="route" aria-label="Toggle route guidance" hidden>ROUTE</button>
        <button data-action-id="flashlight" aria-label="Toggle flashlight" hidden>LIGHT</button>
        <button data-action-id="gear" aria-label="Open tactical gear" hidden>GEAR</button>
      </div>
      <div class="touch-actions">
        <button class="touch-fire" data-touch="fire" data-action-id="fire" aria-label="Fire weapon">FIRE</button>
        <button data-toggle="aim" data-action-id="aim" aria-label="Toggle aiming" aria-pressed="false">AIM</button>
        <button data-action-id="reload" aria-label="Reload weapon">RELOAD</button>
        <button data-action-id="jump" aria-label="Jump">JUMP</button>
        <button data-action-id="crouch" aria-label="Toggle crouch" aria-pressed="false">CROUCH</button>
        <button data-toggle="sprint" data-action-id="sprint" aria-label="Toggle sprint" aria-pressed="false">SPRINT</button>
        <button data-action-id="equip1" aria-label="Equip rifle">RIFLE</button>
        <button data-action-id="equip2" aria-label="Equip pistol">PISTOL</button>
      </div>
      <button class="touch-extract" data-action-id="interact" aria-label="Interact: secure gate and extract" hidden>EXTRACT ↗</button>`;
    root.querySelector('[data-screen="playing"]').append(this.element);
    this.stick = this.element.querySelector('.touch-stick'); this.knob = this.stick.querySelector('i');
    this.extract = this.element.querySelector('.touch-extract');
    this.abort = new AbortController(); const options = { signal: this.abort.signal };
    this.element.addEventListener('pointerdown', event => this.start(event), options);
    this.element.addEventListener('pointermove', event => this.move(event), options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) this.element.addEventListener(type, event => this.end(event), options);
    this.element.addEventListener('contextmenu', event => event.preventDefault(), options);
    this.element.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); }, options);
    this.onReset = () => this.reset();
    input.onReset = this.onReset;
    window.addEventListener('resize', () => input.reset(), options);
    this.setEnabled(input.touchMode);
  }
  setEnabled(enabled) { this.element.hidden = !enabled; this.element.closest('#ui').dataset.touch = String(enabled); }
  start(event) {
    if (!this.input.active || event.pointerType === 'mouse' && !this.input.touchMode) return;
    const target = event.target.closest('[data-touch],[data-action-id],[data-toggle]');
    if (!target || target.disabled || target.hidden) return;
    event.preventDefault(); event.stopPropagation(); this.input.setTouchMode(true);
    const action = target.dataset.touch;
    if ((action === 'move' || action === 'look') && [...this.pointers.values()].some(value => value.action === action)) return;
    const point = { target, action, x: event.clientX, y: event.clientY };
    this.pointers.set(event.pointerId, point);
    try { target.setPointerCapture(event.pointerId); } catch { /* Synthetic test pointers have no capture. */ }
    target.classList.add('pressed');
    if (action === 'move') {
      const rect = target.getBoundingClientRect(); point.cx = rect.x + rect.width / 2; point.cy = rect.y + rect.height / 2; point.radius = rect.width * 0.36;
      this.updateStick(point, event);
    } else if (action === 'fire') { this.input.touchFire = true; this.input.pressAction('fire'); this.input.touchSprint = false; }
    else if (target.dataset.toggle === 'aim') { this.input.touchAim = !this.input.touchAim; this.input.touchSprint = false; this.input.pressAction('aim'); }
    else if (target.dataset.toggle === 'sprint') { this.input.touchSprint = !this.input.touchSprint; if (this.input.touchSprint) this.input.touchAim = false; this.input.pressAction('sprint'); }
    else if (target.dataset.actionId) this.input.pressAction(target.dataset.actionId);
  }
  updateStick(point, event) {
    const dx = event.clientX - point.cx, dy = event.clientY - point.cy;
    const axes = joystickAxes(dx, dy, point.radius);
    this.input.moveX = axes.x; this.input.moveY = axes.y;
    const length = Math.max(1, Math.hypot(dx, dy) / point.radius);
    this.knob.style.transform = `translate(${dx / length}px, ${dy / length}px)`;
  }
  move(event) {
    const point = this.pointers.get(event.pointerId); if (!point || !this.input.active) return;
    event.preventDefault();
    if (point.action === 'move') this.updateStick(point, event);
    if (point.action === 'look' || point.action === 'fire') {
      const scale = 2.2 * this.settings.touchSensitivity;
      this.input.mouseX += (event.clientX - point.x) * scale;
      this.input.mouseY += (event.clientY - point.y) * scale;
    }
    point.x = event.clientX; point.y = event.clientY;
  }
  end(event) {
    const point = this.pointers.get(event.pointerId); if (!point) return;
    this.pointers.delete(event.pointerId);
    if (![...this.pointers.values()].some(value => value.target === point.target)) point.target.classList.remove('pressed');
    if (point.action === 'move') { this.input.moveX = this.input.moveY = 0; this.knob.style.transform = ''; }
    if (point.action === 'fire') this.input.touchFire = [...this.pointers.values()].some(value => value.action === 'fire');
  }
  update(data) {
    this.setEnabled(this.input.touchMode);
    this.extract.hidden = !data.interaction;
    for (const button of this.element.querySelectorAll('[aria-pressed]')) {
      const active = button.dataset.toggle === 'aim' ? data.aiming : button.dataset.toggle === 'sprint' ? this.input.touchSprint : data.crouched;
      button.setAttribute('aria-pressed', String(active));
    }
    for (const button of this.element.querySelectorAll('[data-action-id="equip1"],[data-action-id="equip2"]')) button.classList.toggle('selected', button.dataset.actionId === `equip${data.weaponSlot + 1}`);
  }
  reset() {
    const pointers = [...this.pointers.entries()]; this.pointers.clear();
    for (const [id, point] of pointers) {
      point.target.classList.remove('pressed');
      if (point.target.hasPointerCapture?.(id)) point.target.releasePointerCapture(id);
    }
    this.knob.style.transform = '';
  }
  dispose() { this.abort.abort(); if (this.input.onReset === this.onReset) this.input.onReset = null; this.element.remove(); }
}
