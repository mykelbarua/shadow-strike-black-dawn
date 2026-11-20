const emblem = `<svg viewBox="0 0 50 60" aria-hidden="true"><path d="M29 3 8 32h15l-3 25 23-34H28Z" fill="currentColor"/><path d="M3 8v42M47 8v42" fill="none" stroke="currentColor" stroke-width="1"/></svg>`;
import { DEFAULT_BINDINGS } from '../input/bindings.js';

const actionNames = { forward: 'Move forward', backward: 'Move backward', left: 'Move left', right: 'Move right', fire: 'Fire', cycleWeapon: 'Next weapon', sprint: 'Sprint', reload: 'Reload', jump: 'Jump', crouch: 'Toggle crouch', crouchHold: 'Hold crouch', fireMode: 'Fire mode', view: 'First-person aim', shoulder: 'Camera shoulder', interact: 'Interact', equip1: 'Equip rifle', equip2: 'Equip pistol', map: 'Mission map', route: 'Route hint', gear: 'Tactical gear', flashlight: 'Flashlight' };
const keyLabel = code => code.startsWith('Arrow') ? code.slice(5) : code.replace(/^Key|^Digit/, '').replace(/^(Shift|Control)(Left|Right)$/, '$1').replace('Escape', 'Esc');
const label = (bindings, action) => (bindings[action] || []).map(keyLabel).join(' / ') || '—';

export class UIManager {
  constructor(root, callbacks, settings) {
    this.root = root; this.callbacks = callbacks; this.settings = settings;
    this.screen = 'menu'; this.modal = null; this.toastUntil = 0; this.hitUntil = 0; this.damageUntil = 0;
    root.innerHTML = `
      <div class="cinematic-shade"></div>
      <header class="brandbar"><div class="brandmark">${emblem}<span>VALE / OPERATIONS DIVISION</span></div><span class="classified">VARDONA COAST <i></i> 02:14 LOCAL</span></header>
      <section class="menu screen" data-screen="menu">
        <div class="menu-content"><div class="eyebrow"><span class="line"></span> A SHADOW PROTOCOL STORY</div>
          <h1>SHADOW<br><span>STRIKE</span></h1><div class="subtitle-title">BLACK DAWN</div>
          <p class="menu-tagline">The city went dark.<br>The truth is still inside.</p>
          <div class="menu-actions"><button class="primary" data-action="start"><span>MISSION SELECT</span><b>↗</b></button><button class="text-button" data-action="manual">FIELD MANUAL <span>↗</span></button><button class="text-button" data-action="settings">SETTINGS <span>↗</span></button></div>
          <div class="slice-note"><span class="status-dot"></span> THREE OPERATIONS <span>/ LOCAL CAMPAIGN</span></div>
        </div>
        <aside class="dossier"><div class="dossier-top"><span>OPERATIONAL BRIEF</span><span>001</span></div><div class="coordinates">42° 18′ N &nbsp; / &nbsp; 18° 41′ E</div><h2>THE COASTAL<br>CHECKPOINT</h2><p>Captain Arin Vale. Breach the Dominion cordon, neutralize the guard detail, and secure the north gate.</p><div class="dossier-meta"><span>INSERTION<br><strong>ON FOOT</strong></span><span>CONDITIONS<br><strong>HEAVY RAIN</strong></span><span>HOSTILES<br><strong>6 CONFIRMED</strong></span></div><div class="dossier-bottom">SINGLE PLAYER <span>LOCAL / OFFLINE READY</span></div></aside>
      </section>
      <section class="hud screen" data-screen="playing" hidden>
        <div class="objective"><div class="eyebrow">CHECKPOINT 03 <span>•</span> LIVE OPERATION</div><h2 data-hud="objective">Break the Dominion cordon</h2><p data-hud="remaining">6 guards remaining</p></div>
        <div class="compass"><span>NW</span><b data-hud="compass">000</b><span>NE</span><i></i></div>
        <div class="operator">CAPT. ARIN VALE <button aria-label="Pause game" data-action="pause">Ⅱ</button></div>
        <div class="reticle" data-hud="reticle"><i></i><i></i><i></i><i></i><span></span></div>
        <div class="hit-marker" data-hud="hit">╳</div>
        <div class="detection"><div class="detection-label" data-hud="alertLabel">UNDETECTED</div><div class="detection-track"><i data-hud="alertBar"></i></div></div>
        <div class="interaction" data-hud="interaction" hidden></div>
        <div class="vitals"><div class="vitals-heading"><span>VALE</span><b data-hud="stance">STANDING</b></div><div class="health-row"><span>+</span><strong data-hud="health">100</strong><small>VITALS</small></div><div class="health-track"><i data-hud="healthBar"></i></div><div class="secondary-vital"><span>ARMOR <b data-hud="armor">75</b></span><div><i data-hud="armorBar"></i></div></div><div class="secondary-vital stamina"><span>STAMINA</span><div><i data-hud="staminaBar"></i></div></div></div>
        <div class="weapon-hud"><div class="weapon-name" data-hud="weaponName">KESTREL AR-4</div><div class="ammo"><strong data-hud="ammo">30</strong><span>/ <b data-hud="reserve">150</b></span><small data-hud="fireMode">AUTO</small></div><div class="reload-track" data-hud="reloadTrack" hidden><i data-hud="reloadBar"></i><span>RELOADING</span></div><div class="weapon-slots" data-hud="weaponSlots"></div></div>
        <div class="control-hint">ARROWS MOVE · TAB FIRE · SHIFT WEAPON · X SPRINT · RMB AIM</div>
      </section>
      <section class="overlay screen" data-screen="briefing" hidden><div class="overlay-card result-card"><div class="eyebrow" data-briefing-kicker>MISSION BRIEFING</div><h2 data-briefing-title>OPERATION</h2><p data-briefing-copy></p><button class="primary" data-action="begin-mission">BEGIN OPERATION <b>↗</b></button><button class="text-button" data-action="skip-recap">SKIP RECAP <span>↗</span></button><button class="text-button" data-action="mission-select">MISSION SELECTION <span>↗</span></button></div></section>
      <section class="screen cinematic-screen" data-screen="cinematic" aria-label="Mission opening" hidden><div class="cinematic-heading eyebrow">METRO LINE C-9 / FIELD RECORD</div><div class="cinematic-caption" aria-live="polite"><span data-sequence-speaker></span><p data-sequence-line></p></div><div class="cinematic-actions"><button data-action="skip-opening">Skip sequence</button><button data-action="continue-opening" hidden>Continue</button><button data-action="mission-select">Mission selection</button></div></section>
      <section class="overlay screen" data-screen="paused" hidden><div class="overlay-card"><div class="eyebrow">CONNECTION HELD</div><h2>OPERATION<br>PAUSED</h2><p>Take a breath. The checkpoint can wait.</p><button class="primary" data-action="resume">RESUME OPERATION <b>↗</b></button><div class="overlay-actions"><button data-action="restart">Restart mission</button><button data-action="restore-checkpoint" data-hud="checkpointButton" hidden>Restart saved checkpoint</button><button data-action="manual">Field manual</button><button data-action="settings">Settings</button><button data-action="menu">Mission selection</button></div></div></section>
      <section class="overlay screen" data-screen="result" hidden><div class="overlay-card result-card"><div class="eyebrow" data-hud="resultEyebrow">SIGNAL LOST</div><h2 data-hud="resultTitle">OPERATOR<br>DOWN</h2><p data-hud="resultCopy">Regroup and find another approach.</p><div class="result-stats"><div><strong data-hud="resultKills">0 / 6</strong><span>GUARDS NEUTRALIZED</span></div><div><strong data-hud="resultTime">00:00</strong><span>TIME IN FIELD</span></div><div><strong data-hud="resultAccuracy">0%</strong><span>ACCURACY</span></div></div><button class="primary" data-action="next-mission" hidden><span data-result-next></span><b>↗</b></button><button class="text-button" data-action="replay-mission"><span data-result-replay>Replay level</span><b>↻</b></button><p class="next-operation-note" data-result-unavailable hidden>Level 4 — Siege of Iron Harbor is not available yet.</p><button class="text-button" data-action="menu">MISSION SELECTION <span>↗</span></button></div></section>
      <div class="modal-backdrop" hidden><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><div class="eyebrow">OPERATOR CONFIGURATION</div><h2 id="modal-title">SETTINGS</h2></div><button class="close-modal" aria-label="Close dialog" data-action="close">✕</button></header><div class="modal-body"></div><footer>All changes apply immediately. Settings are saved on this device.</footer></section></div>
      <div class="radio-subtitle" role="status" hidden><span>INCOMING / ENCRYPTED CHANNEL</span><p></p></div>
      <div class="damage-vignette" data-hud="damage"></div><div class="toast" role="status" hidden></div><div class="performance" data-hud="performance" hidden></div>
      <footer class="buildbar"><span>SHADOW STRIKE <b>/</b> BLACK DAWN</span><span>PROCEDURAL EDITION <b>•</b> v0.4.1</span><span class="build-status"><i></i> SYSTEMS READY</span></footer>`;
    this.refs = {};
    root.querySelectorAll('[data-hud]').forEach(element => this.refs[element.dataset.hud] = element);
    this.screens = [...root.querySelectorAll('[data-screen]')];
    this.backdrop = root.querySelector('.modal-backdrop'); this.modalBody = root.querySelector('.modal-body');
    this.toastElement = root.querySelector('.toast');
    this.subtitle = root.querySelector('.radio-subtitle'); this.subtitleUntil = 0;
    root.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch') callbacks.onTouch?.();
    });
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      event.stopPropagation();
      const action = button.dataset.action;
      if (action === 'begin-mission' || action === 'skip-recap') callbacks.onBeginMission?.(action);
      else if (action === 'skip-opening') callbacks.onSkipSequence?.();
      else if (action === 'continue-opening') callbacks.onContinueSequence?.();
      else if (action === 'mission-select') callbacks.onMenu?.();
      else if (action === 'restore-checkpoint') callbacks.onRestoreCheckpoint?.();
      else if (action === 'next-mission') callbacks.onNextMission?.();
      else if (action === 'replay-mission') callbacks.onReplay?.();
      else if (action === 'bind') {
        this.captureBinding = button.dataset.bind;
        button.textContent = 'PRESS A KEY… (ESC CANCEL)';
      } else if (action === 'restore-bindings') {
        this.captureBinding = null; callbacks.onSettings({ bindings: DEFAULT_BINDINGS });
      } else if (action === 'settings' || action === 'manual') this.openModal(action);
      else if (action === 'close') this.closeModal();
      else callbacks[{ start: 'onStart', resume: 'onResume', restart: 'onRestart', menu: 'onMenu', pause: 'onPause' }[action]]?.();
    });
    root.addEventListener('input', event => {
      const key = event.target.dataset.setting;
      if (!key) return;
      const value = event.target.type === 'checkbox' ? event.target.checked : event.target.type === 'range' ? Number(event.target.value) : event.target.value;
      callbacks.onSettings({ [key]: value });
    });
    this.keyHandler = event => {
      if (!this.modal) return;
      if (this.captureBinding) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (event.code === 'Escape') { this.captureBinding = null; this.setSettings(this.settings); return; }
        if (event.repeat || event.altKey || event.metaKey || event.ctrlKey || !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab|Shift(Left|Right)|Control(Left|Right))$/.test(event.code)) return;
        const action = this.captureBinding;
        const conflict = Object.entries(this.settings.bindings).find(([other, codes]) => other !== action && codes.includes(event.code));
        if (conflict) { this.showToast(`That key is used by ${actionNames[conflict[0]] || conflict[0]}. Choose another key.`); return; }
        this.captureBinding = null;
        this.callbacks.onSettings({ bindings: { ...this.settings.bindings, [action]: [event.code] } });
        this.setSettings(this.settings); return;
      }
      if (event.code === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); this.closeModal(); }
      if (event.code === 'Tab') {
        const focusable = [...this.backdrop.querySelectorAll('button,input,select')];
        if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable[focusable.length - 1].focus(); }
        else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) { event.preventDefault(); focusable[0].focus(); }
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
    this.setScreen('menu');
  }
  get modalOpen() { return Boolean(this.modal); }
  setScreen(name, data = {}) {
    this.closeModal(false); this.screen = name;
    this.root.dataset.state = name;
    for (const screen of this.screens) screen.hidden = screen.dataset.screen !== (name === 'dead' || name === 'cleared' ? 'result' : name);
    if (name === 'briefing') {
      const data = arguments[1] || {};
      this.root.querySelector('[data-briefing-title]').textContent = data.title || 'MISSION BRIEFING';
      this.root.querySelector('[data-briefing-kicker]').textContent = data.kicker || 'MISSION BRIEFING';
      this.root.querySelector('[data-briefing-copy]').textContent = data.copy || '';
      const skip = this.root.querySelector('[data-action="skip-recap"]'); skip.hidden = !data.hasRecap;
    }
    if (name === 'dead' || name === 'cleared') {
      const cleared = name === 'cleared';
      const mission = data.mission, next = data.next;
      this.refs.resultEyebrow.textContent = mission ? `LEVEL ${mission.number} / ${mission.title.toUpperCase()}` : cleared ? 'OPERATION COMPLETE' : 'SIGNAL LOST';
      this.refs.resultTitle.textContent = cleared ? `LEVEL ${mission?.number || ''} COMPLETE` : 'OPERATOR DOWN';
      this.refs.resultCopy.textContent = cleared ? next ? `Operation complete. Continue directly to Level ${next.number} — ${next.title}, or replay this level.` : 'Operation complete. Your progress and decisions have been saved.' : 'Regroup. Use cover, break sight lines, and approach from the flanks.';
      const proceed = this.root.querySelector('[data-action="next-mission"]');
      proceed.hidden = !cleared || !next;
      this.root.querySelector('[data-result-next]').textContent = next ? `Proceed to Level ${next.number} — ${next.title}` : '';
      this.root.querySelector('[data-result-replay]').textContent = `${cleared ? 'Replay' : 'Retry'} Level ${mission?.number || ''}${mission ? ` — ${mission.title}` : ''}`;
      this.root.querySelector('[data-result-unavailable]').hidden = !cleared || Boolean(next) || mission?.number !== 3;
      this.refs.resultKills.textContent = `${data.kills || 0} / ${data.total || 6}`;
      this.refs.resultTime.textContent = this.formatTime(data.elapsed || 0);
      this.refs.resultAccuracy.textContent = `${Math.round(data.accuracy || 0)}%`;
    }
    if (name === 'paused') this.refs.checkpointButton.hidden = !this.callbacks.hasCheckpoint?.();
    if (name !== 'playing') this.screens.find(element => !element.hidden)?.querySelector('button:not([hidden])')?.focus();
  }
  openModal(type) {
    this.captureBinding = null;
    this.modal = type; this.previousFocus = document.activeElement; this.backdrop.hidden = false;
    this.root.querySelector('#modal-title').textContent = type === 'manual' ? 'FIELD MANUAL' : 'SETTINGS';
    if (type === 'manual') {
      this.modalBody.innerHTML = `<p class="manual-intro">Choose any of three operations. Follow the active objective, inspect the map, and use cover to break enemy sight. Silent Landing ends at Gate 03; Broken District follows Maya’s manifest; The Underground Signal continues through Orpheus to a confirmed relay decision. Level 3 starts with a limited pistol and blade: recover a primary and optional gear in the field.</p><div class="controls-grid">${Object.entries(actionNames).map(([action, name]) => `<div><kbd>${label(this.settings.bindings, action)}</kbd><span>${name}</span></div>`).join('')}<div><kbd>MOUSE / RMB</kbd><span>Look / aim</span></div><div><kbd>ESC / F3</kbd><span>Pause / performance</span></div></div><p class="manual-note">On mobile: use the left stick to move and drag the right side to look. Hold FIRE (drag it to aim while firing), tap AIM or SPRINT to toggle, and use RELOAD, JUMP, CROUCH, RIFLE, PISTOL and EXTRACT. Landscape is recommended. On desktop: click Deploy to capture the mouse. If capture is unavailable, move the cursor over the scene to look. Esc releases the mouse and pauses. G / GEAR opens Level 3 equipment. L toggles the flashlight. Confirmed survivor and relay decisions persist across replay. Levels 4–5 are not included.</p>`;
    } else {
      const range = (key, label, min, max, step) => `<label class="setting-row"><span>${label}<output data-output="${key}"></output></span><input aria-label="${label}" type="range" data-setting="${key}" min="${min}" max="${max}" step="${step}"></label>`;
      const checkbox = (key, label) => `<label class="setting-check"><span>${label}</span><input type="checkbox" data-setting="${key}"></label>`;
      this.modalBody.innerHTML = `<div class="settings-section">RENDERING & CONTROLS</div><label class="setting-row"><span>Graphics preset</span><select aria-label="Graphics preset" data-setting="quality"><option value="low">Low — performance</option><option value="medium">Medium — balanced</option><option value="high">High — detail</option></select></label>${range('sensitivity', 'Mouse sensitivity', 0.2, 3, 0.1)}${range('touchSensitivity', 'Touch sensitivity', 0.2, 3, 0.1)}${range('fov', 'Field of view', 50, 90, 1)}${range('subtitleScale', 'Subtitle size', 0.8, 1.6, 0.1)}${range('darkness', 'Darkness visibility', 0.7, 1.6, 0.1)}${range('cameraShake', 'Camera shake', 0, 1, 0.1)}${checkbox('invertY', 'Invert vertical look')}${checkbox('reducedMotion', 'Reduced camera motion')}${checkbox('showFps', 'Performance readout')}${checkbox('minimap', 'Show minimap')}${checkbox('objectiveMarkers', 'Show objective markers')}<div class="settings-section">AUDIO</div>${range('master', 'Master volume', 0, 1, 0.05)}${range('music', 'Atmosphere volume', 0, 1, 0.05)}${range('effects', 'Effects volume', 0, 1, 0.05)}${checkbox('mute', 'Mute all audio')}<p class="manual-note">Presets adjust resolution, shadows, draw distance, and rain density. Audio begins after deployment. All sound is synthesized locally.</p>`;
      const bindingSection = document.createElement('div');
      bindingSection.className = 'binding-settings';
      bindingSection.innerHTML = `<div class="settings-section">KEYBOARD BINDINGS</div><p class="manual-note">Select a binding, then press a key. Escape cancels. Tab fires only during active gameplay; menus retain keyboard navigation.</p>${Object.entries(actionNames).map(([action, name]) => `<div class="binding-row"><span>${name}</span><button data-action="bind" data-bind="${action}">${label(this.settings.bindings, action)}</button></div>`).join('')}<button class="text-button" data-action="restore-bindings">Restore Defaults</button>`;
      this.modalBody.append(bindingSection);
      this.setSettings(this.settings);
    }
    this.backdrop.querySelector('.close-modal').focus();
  }
  closeModal(restoreFocus = true) {
    if (!this.backdrop) return;
    const wasOpen = this.modal;
    this.backdrop.hidden = true; this.modal = null; this.captureBinding = null;
    if (restoreFocus && wasOpen && this.previousFocus?.isConnected) this.previousFocus.focus();
    this.previousFocus = null;
  }
  setSettings(settings) {
    this.settings = settings;
    this.root.style.setProperty('--subtitle-scale', settings.subtitleScale || 1);
    this.root.querySelector('.control-hint').textContent = `${label(settings.bindings, 'forward')} / ${label(settings.bindings, 'backward')} / ${label(settings.bindings, 'left')} / ${label(settings.bindings, 'right')} MOVE · ${label(settings.bindings, 'fire')} FIRE · ${label(settings.bindings, 'cycleWeapon')} WEAPON · ${label(settings.bindings, 'reload')} RELOAD`;
    this.modalBody.querySelectorAll('[data-bind]').forEach(button => { button.textContent = label(settings.bindings, button.dataset.bind); });
    this.modalBody.querySelectorAll('[data-setting]').forEach(input => {
      const key = input.dataset.setting;
      if (input.type === 'checkbox') input.checked = settings[key]; else input.value = settings[key];
      const output = this.modalBody.querySelector(`[data-output="${key}"]`);
      if (output) output.textContent = key === 'fov' ? `${settings[key]}°` : key === 'sensitivity' || key === 'touchSensitivity' ? `${settings[key].toFixed(1)}×` : `${Math.round(settings[key] * 100)}%`;
    });
  }
  formatTime(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
  update(data) {
    const r = this.refs, now = performance.now();
    r.checkpointButton.hidden = !this.callbacks.hasCheckpoint?.();
    if (now > this.subtitleUntil) this.subtitle.hidden = true;
    const text = (key, value) => { const string = String(value); if (r[key].textContent !== string) r[key].textContent = string; };
    text('health', Math.ceil(data.health)); text('armor', Math.ceil(data.armor));
    r.healthBar.style.width = `${data.health}%`; r.armorBar.style.width = `${data.armor}%`; r.staminaBar.style.width = `${data.stamina}%`;
    text('stance', data.crouched ? 'CROUCHED' : data.sprinting ? 'SPRINTING' : 'STANDING');
    text('weaponName', data.weaponName.toUpperCase()); text('ammo', String(data.ammo).padStart(2, '0')); text('reserve', data.reserve); text('fireMode', data.fireMode);
    const slotKey = `${(data.weaponSlots || []).map(slot => slot.id).join(',')}|${data.weaponSlot}`;
    if (slotKey !== this.slotKey) {
      this.slotKey = slotKey;
      r.weaponSlots.innerHTML = (data.weaponSlots || []).map((slot, index) => `<span class="${index === data.weaponSlot ? 'selected' : ''}">${index + 1} &nbsp; ${slot.short}</span>`).join('');
    }
    r.reticle.classList.toggle('aiming', data.aiming);
    r.reloadTrack.hidden = data.reloadProgress < 0; r.reloadBar.style.width = `${Math.max(0, data.reloadProgress) * 100}%`;
    text('remaining', data.missionTitle === 'The Underground Signal' ? 'Metro Line C-9' : data.kills === data.total ? 'Reach the north gate to extract' : `${data.total - data.kills} guards remaining`);
    text('objective', data.objective || (data.kills === data.total ? 'Secure the north gate' : 'Break the Dominion cordon'));
    text('compass', `${String(Math.round(data.compass)).padStart(3, '0')}°`);
    text('alertLabel', data.alert > 0.95 ? 'CONTACT / ENGAGED' : data.alert > 0.05 ? 'DETECTION RISING' : 'UNDETECTED');
    r.alertBar.style.width = `${data.alert * 100}%`; r.alertBar.classList.toggle('danger', data.alert > 0.7);
    r.interaction.hidden = !data.interaction; text('interaction', data.interaction || '');
    r.hit.classList.toggle('visible', now < this.hitUntil); r.damage.style.opacity = now < this.damageUntil ? '1' : '0';
    this.toastElement.hidden = now > this.toastUntil;
    r.performance.hidden = !this.settings.showFps;
    if (this.settings.showFps) text('performance', `${Math.round(data.fps)} FPS · ${data.drawCalls} CALLS · ${Math.round(data.triangles / 1000)}K TRI · ${data.particles} FX`);
  }
  radio(text, seconds = 7) { this.subtitle.querySelector('p').textContent = text; this.subtitleUntil = performance.now() + seconds * 1000; this.subtitle.hidden = false; }
  showToast(text, seconds = 3) { this.toastElement.textContent = text; this.toastUntil = performance.now() + seconds * 1000; this.toastElement.hidden = false; }
  hit(killed = false) { this.hitUntil = performance.now() + 160; this.refs.hit.classList.toggle('kill', killed); }
  damage() { this.damageUntil = performance.now() + 350; }
  dispose() { window.removeEventListener('keydown', this.keyHandler, true); }
}
