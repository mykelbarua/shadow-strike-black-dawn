import * as THREE from 'three';
import { Renderer } from '../rendering/Renderer.js';
import { EffectsManager } from '../rendering/EffectsManager.js';
import { Level } from '../world/Level.js';
import { MissionManager } from '../world/MissionManager.js';
import { SaveManager } from './SaveManager.js';
import { MissionSelect } from '../ui/MissionSelect.js';
import { MissionMap } from '../ui/MissionMap.js';
import { MissionFlow } from '../world/MissionFlow.js';
import { DIFFICULTIES, nextMission } from '../data/missions.js';
import { traceWorld } from '../world/Collision.js';
import { InputManager } from '../input/InputManager.js';
import { TouchControls } from '../input/TouchControls.js';
import { Player } from '../player/Player.js';
import { PlayerCamera } from '../player/PlayerCamera.js';
import { SettingsManager } from './SettingsManager.js';
import { UIManager } from '../ui/UIManager.js';
import { AudioManager } from '../audio/AudioManager.js';
import { WeaponManager } from '../combat/WeaponManager.js';
import { NavigationSystem } from '../ai/NavigationSystem.js';
import { EncounterManager } from '../ai/EncounterManager.js';
import { Enemy } from '../ai/Enemy.js';

export class Game {
  constructor(canvas, root) {
    this.input = new InputManager(canvas);
    this.settings = new SettingsManager(this.input.touchMode);
    this.input.setBindings(this.settings.value.bindings);
    this.view = new Renderer(canvas, this.settings.value);
    this.level = new Level(this.view.scene);
    this.player = new Player(this.view.scene, this.level);
    this.camera = new PlayerCamera(this.view.camera, this.level);
    this.audio = new AudioManager(this.settings.value);
    this.effects = new EffectsManager(this.view.scene);
    this.navigation = new NavigationSystem(this.level);
    this.encounters = new EncounterManager(this, this.level.enemySpawns);
    this.enemies = [];
    this.weapons = new WeaponManager(this);
    this.state = 'menu'; this.time = 0; this.elapsed = 0; this.lastFrame = 0;
    this.fps = 60; this.stepTimer = 0; this.lowFpsTime = 0; this.suggested = false;
    this.shotTarget = new THREE.Vector3(); this.shotDirection = new THREE.Vector3(); this.enemyMuzzle = new THREE.Vector3();
    this.hud = {}; this.difficulty = 'normal';
    this.saves = new SaveManager(); this.mission = new MissionManager(this, this.saves);
    this.flow = new MissionFlow(this); this.mission.setFlow(this.flow);
    this.ui = new UIManager(root, {
      onStart: () => this.showMissions(), onResume: () => this.resume(),
      onRestart: () => this.start(), onMenu: () => this.showMissions(),
      onReplay: () => this.replayMission(), onNextMission: () => this.proceedMission(),
      onPause: () => this.pause(), onSettings: patch => this.applySettings(patch),
      onBeginMission: action => this.mission.finishBriefing(action),
      onSkipSequence: () => this.flow?.skipOpening?.(),
      onContinueSequence: () => this.flow?.continueOpening?.(),
      onRestoreCheckpoint: () => this.restoreCheckpoint(),
      hasCheckpoint: () => Boolean(this.saves.value.missions[this.mission.id].checkpoint),
      onTouch: () => this.input.setTouchMode(true),
    }, this.settings.value);
    this.selection = new MissionSelect(root, {
      onStart: (id, difficulty) => this.startMission(id, difficulty), onBack: () => this.menu(),
      onExport: () => this.exportProgress(), onImport: text => { this.saves.importJSON(text); },
    }, this.saves);
    const loading = document.createElement('section'); loading.className = 'overlay screen'; loading.dataset.screen = 'loading'; loading.hidden = true;
    loading.innerHTML = '<div class="overlay-card"><div class="eyebrow">ESTABLISHING UPLINK</div><h2>LOADING<br>MISSION</h2><p>Preparing local environment and equipment…</p></div>';
    root.append(loading); this.ui.screens = [...root.querySelectorAll('[data-screen]')];
    this.touch = new TouchControls(root, this.input, this.settings.value);
    this.map = new MissionMap(this, root);
    for (const action of ['map', 'route']) this.touch.element.querySelector(`[data-action-id="${action}"]`).hidden = false;
    this.input.onTouchMode = enabled => this.touch.setEnabled(enabled);
    this.input.onUnlock = () => this.pause();
    this.input.onBlur = () => this.pause();
    this.input.onFallback = () => this.ui.showToast('Mouse capture unavailable. Move the cursor over the scene to look; Esc pauses.', 6);
    this.tick = this.tick.bind(this);
    // Render-loop watchdog: some hosts (embedded panes, background tabs)
    // stop delivering animation frames without firing a clean
    // visibilitychange. The audio engine keeps playing, the last frame
    // stays on screen, and the game looks frozen. Detect the stall and
    // auto-pause so returning to the tab shows a clean Resume screen.
    this.lastTickWall = performance.now();
    if (!window.__deterministicHarness) {
      this.watchdog = setInterval(() => {
        if (['playing', 'cinematic'].includes(this.state) && performance.now() - this.lastTickWall > 2500) {
          this.pause();
          this.ui.showToast('The window stopped drawing, so the operation was paused. Click Resume to continue.', 8);
        }
      }, 1000);
    }
    this.ui.setScreen('menu');
    this.camera.menu(0, this.settings.value.reducedMotion);
    this.level.update(0, 0, this.settings.value.quality);
    this.view.render();
    this.frame = requestAnimationFrame(this.tick);
  }
  applySettings(patch) {
    const settings = this.settings.update(patch);
    this.view.applySettings(settings); this.audio.applySettings(settings); this.ui.setSettings(settings);
    this.touch.settings = settings;
    this.input.setBindings(settings.bindings);
    if (!this.settings.storageAvailable) this.ui.showToast('Browser storage is unavailable. Settings apply for this session.');
  }
  unloadMission() {
    this.map?.clear(); this.mission?.dispose();
    this.input.active = false; this.input.unlock(); this.effects.reset(); this.audio.stopTransient(); this.audio.setPaused(true);
    this.encounters?.dispose(); this.encounters = null; this.enemies = [];
    this.player?.dispose(); this.player = null;
    this.level?.dispose(); this.level = null;
  }
  installMission() {
    this.player = new Player(this.view.scene, this.level);
    this.camera = new PlayerCamera(this.view.camera, this.level);
    this.navigation = new NavigationSystem(this.level);
    this.encounters = new EncounterManager(this, this.level.enemySpawns);
    this.enemies = [];
    this.view.applyAtmosphere(this.level.atmosphere || {});
    this.weapons = new WeaponManager(this);
    this.flow = this.level.createFlow?.(this) ?? new MissionFlow(this);
    this.mission.setFlow(this.flow);
    this.touch.element.querySelector('[data-action-id="gear"]').hidden = !this.flow.gear;
    this.touch.element.querySelector('[data-action-id="flashlight"]').hidden = !this.flow.light;
  }
  async startMission(id, difficulty = 'normal', { direct = false } = {}) {
    if (!(await this.mission.load(id, difficulty))) return;
    this.resetMission();
    const data = this.mission.definition;
    if (direct) {
      if (this.flow.beginOpening) this.flow.beginOpening(false);
      else { this.enterMission(); this.ui.radio(`LEVEL ${data.number} / ${data.title.toUpperCase()}: ${data.briefing}`, 10); }
      return;
    }
    const recap = this.mission.hasRecap;
    const copy = recap ? `${data.briefing} ${data.recap}` : data.briefing;
    this.state = 'briefing'; this.input.active = false; this.input.reset(); this.input.unlock(); this.audio.setPaused(true);
    this.ui.setScreen('briefing', { title: data.title, kicker: recap ? 'PREVIOUSLY / SHADOW STRIKE' : 'FIELD BRIEFING', copy, hasRecap: recap });
    this.mission.beginBriefing(action => {
      if (this.flow.beginOpening) this.flow.beginOpening(recap && action !== 'skip-recap');
      else this.enterMission();
    });
  }
  showMissions() {
    this.mission.cancel(); this.state = 'missions'; this.input.active = false; this.input.unlock(); this.audio.setPaused(true);
    this.unloadMission();
    this.selection.render(); this.ui.setScreen('missions');
  }
  exportProgress() {
    const url = URL.createObjectURL(new Blob([this.saves.exportJSON()], { type: 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'shadow-strike-progress.json'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  start() {
    if (!this.level) return this.startMission(this.mission.id, this.difficulty);
    this.resetMission();
    this.enterMission();
  }
  resetMission() {
    this.player.reset(); this.camera.reset(); this.weapons.reset(); this.effects.reset();
    this.flow?.restart();
    this.encounters.stage = this.flow?.stage || 0;
    this.encounters.resetAll(); this.level.exitMarker.visible = false;
    this.elapsed = 0; this.stepTimer = 0;
    const tuning = DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
    for (const weapon of this.weapons.states) weapon.reserve = Math.round(weapon.definition.reserve * tuning.reserveScale);
    this.flow?.prepareLoadout?.();
  }
  enterMission() {
    this.resume();
    if (this.mission.id === 'silent-landing') this.ui.showToast('Neutralize the guard detail, then extract at the north gate. Use cover.', 5);
  }
  resume() {
    if (this.flow?.openingPaused) { this.flow.resumeOpening(); return; }
    this.state = 'playing'; this.ui.setScreen('playing');
    this.input.reset(); this.input.active = true; this.input.lock();
    this.audio.start().then(() => { if (!this.audio.available) this.ui.showToast('Audio unavailable. Visual combat cues remain active.'); });
    this.audio.setPaused(false);
    this.audio.setAmbience(this.mission.id === 'underground-signal' ? 'underground' : this.mission.id === 'broken-district' ? 'district' : 'harbor');
  }
  pause() {
    if (this.ui.modalOpen) return;
    if (this.state === 'cinematic' && this.flow?.pauseOpening?.()) return;
    if (this.state !== 'playing') return;
    this.state = 'paused'; this.input.active = false;
    this.input.reset(); this.input.unlock(); this.audio.setPaused(true); this.ui.setScreen('paused');
  }
  menu() {
    this.state = 'menu'; this.input.active = false;
    this.input.reset(); this.input.unlock(); this.audio.setPaused(true);
    if (this.player) this.player.model.group.visible = true; this.ui.setScreen('menu');
  }
  replayMission() {
    if (!['cleared', 'dead'].includes(this.state)) return;
    this.start();
  }
  async proceedMission() {
    if (this.state !== 'cleared') return;
    const next = nextMission(this.mission.id);
    if (!next) return;
    // Loading changes state synchronously, so repeated clicks cannot queue a second transition.
    await this.startMission(next.id, this.difficulty, { direct: true });
  }
  finish(cleared) {
    this.state = cleared ? 'cleared' : 'dead'; this.input.active = false;
    this.input.reset(); this.input.unlock(); this.audio.setPaused(true);
    if (cleared) this.saves.complete(this.mission.id, this.elapsed, this.flow.evidence);
    this.ui.setScreen(this.state, { kills: this.encounters.killCount, total: this.encounters.rosterSize, elapsed: this.elapsed, accuracy: this.weapons.accuracy,
      mission: this.mission.definition, next: cleared ? nextMission(this.mission.id) : null });
  }
  // Limited, cover-aware grenade blasts: radius damage against the player
  // only, scaled by distance and the mission difficulty.
  grenadeBlast(point) {
    const p = this.player.position;
    const distance = Math.hypot(point.x - p.x, point.y - (p.y + 0.9), point.z - p.z);
    this.effects.explosion({ x: point.x, y: Math.max(0.3, point.y), z: point.z });
    this.audio.noise(0.5, 2.2, 250); this.audio.tone(60, 0.4, 0.3, 'sine', 25);
    if (distance < 3.4) {
      const falloff = Math.max(0.3, 1 - distance / 4.2);
      this.player.takeDamage((10 + 24 * falloff) * (DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal).incomingDamage);
      this.ui.damage(); this.audio.hurt();
    }
    if (distance < 9) this.camera.kick(0.04 * (1 - distance / 9));
  }
  completeSequence() {
    const line = this.mission.id === 'broken-district'
      ? 'ROOK / SIGNAL: Copy, Vale. The manifest points to a transfer tunnel under the city. Follow the underground signal. Mission logged.'
      : 'ROOK / RADIO: Gate 03 is secured. The trail leads into Aster Ward — the Broken District. Move out.';
    this.ui.radio(line, 9);
    this.finish(true);
  }
  restoreCheckpoint() {
    const snapshot = this.saves.value.missions[this.mission.id].checkpoint;
    if (!snapshot) { this.ui.showToast('No saved checkpoint for this mission yet.'); return; }
    try {
      this.flow.restart();
      this.mission.restoreCheckpoint();
      this.resume();
      this.ui.showToast('Checkpoint restored. Stage progress and equipment recovered.');
    } catch (error) {
      this.ui.showToast(`Checkpoint data invalid — restarting the mission. (${error.message})`, 7);
      this.start();
    }
  }
  onAlert(enemy) {
    this.audio.alert();
    this.ui.showToast('Dominion patrol: Contact! Hold the checkpoint.', 2.5);
    // Squad communication runs through the roster with distance limits.
    this.encounters.handleAlert(enemy, enemy.lastKnown);
  }
  enemyFire(enemy, distance) {
    enemy.model.group.updateMatrixWorld(true); enemy.model.muzzle.getWorldPosition(this.enemyMuzzle);
    this.shotTarget.copy(this.player.position); this.shotTarget.y += this.player.crouched ? 0.75 : 1.05;
    const tuning = DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
    const spread = (0.18 + distance * (this.player.sprinting ? 0.065 : 0.034)) * tuning.enemySpread * (enemy.archetype.spread || 1);
    this.shotTarget.x += (Math.random() - 0.5) * spread * 2;
    this.shotTarget.y += (Math.random() - 0.5) * spread * 1.5;
    this.shotTarget.z += (Math.random() - 0.5) * spread;
    this.shotDirection.subVectors(this.shotTarget, this.enemyMuzzle);
    const length = this.shotDirection.length(); this.shotDirection.normalize();
    const world = traceWorld(this.enemyMuzzle, this.shotDirection, this.level.colliders, length);
    if (world.obstacle) this.shotTarget.copy(this.enemyMuzzle).addScaledVector(this.shotDirection, world.distance);
    else {
      const p = this.player.position;
      const dx = this.shotTarget.x - p.x, dz = this.shotTarget.z - p.z;
      if (Math.hypot(dx, dz) < 0.38 && this.shotTarget.y > p.y && this.shotTarget.y < p.y + (this.player.crouched ? 1.25 : 1.85)) {
        this.player.takeDamage((enemy.archetype.damage + Math.random() * 4) * tuning.incomingDamage); this.ui.damage(); this.audio.hurt();
      }
    }
    this.effects.tracer(this.enemyMuzzle, this.shotTarget, true); this.effects.flash(this.enemyMuzzle);
    enemy.model.recoil = 0.06;
    const pan = THREE.MathUtils.clamp((enemy.position.x - this.player.position.x) / 22, -1, 1);
    this.audio.shot(false, distance, pan);
  }
  tick(timestamp) {
    this.lastTickWall = performance.now();
    const rawDt = Math.max(0.001, (timestamp - (this.lastFrame || timestamp - 16.67)) / 1000);
    const dt = Math.min(0.04, rawDt);
    this.lastFrame = timestamp; this.time += dt;
    this.fps += (1 / rawDt - this.fps) * 0.04;
    if (this.input.consumeAction('performance')) this.applySettings({ showFps: !this.settings.value.showFps });
    if (this.input.consumeAction('pause') && !this.ui.modalOpen && this.state === 'playing') this.pause();
    this.map.update(dt);
    if (this.state === 'cinematic') this.flow?.updateOpening(dt);
    else if (this.state === 'playing') {
      this.elapsed += dt;
      this.player.speedPenalty = 1 - (this.weapons.current.definition.movementPenalty || 0);
      this.player.update(dt, this.input, this.camera, this.time);
      this.camera.update(dt, this.input, this.player, this.settings.value);
      this.weapons.update(dt);
      this.encounters.update(dt);
      this.effects.update(dt);
      this.stepTimer -= dt;
      if (this.player.speed > 0.8 && this.player.grounded && this.stepTimer <= 0) {
        this.audio.step(this.player.sprinting); this.stepTimer = this.player.sprinting ? 0.29 : this.player.crouched ? 0.6 : 0.43;
        if (this.player.sprinting) for (const enemy of this.enemies) enemy.hear(this.player.position, 7);
      }
      this.level.exitMarker.visible = this.flow.exitReady;
      if (this.player.health <= 0) this.finish(false);
      else this.mission.update(dt);
      if (!document.hidden && this.fps < 30) this.lowFpsTime += rawDt; else this.lowFpsTime = 0;
      if (this.lowFpsTime > 10 && !this.suggested && this.settings.value.quality !== 'low') {
        this.suggested = true; this.ui.showToast('Performance is low. Try the Low graphics preset in Settings.', 8);
      }
    } else if (this.state === 'menu') this.camera.menu(this.time, this.settings.value.reducedMotion);
    if (this.level && (this.state === 'playing' || this.state === 'menu')) this.level.update(dt, this.time, this.settings.value.quality);
    const weapon = this.weapons.current;
    Object.assign(this.hud, {
      health: this.player?.health ?? 100, armor: this.player?.armor ?? 75, stamina: this.player?.stamina ?? 100,
      weaponName: weapon.definition.name, weaponShort: weapon.definition.short, weaponSlot: this.weapons.slot,
      weaponSlots: this.weapons.equipped.map(index => ({ id: this.weapons.states[index].definition.id, short: this.weapons.states[index].definition.short })),
      ammo: weapon.ammo, reserve: weapon.reserve, fireMode: weapon.mode, reloadProgress: weapon.progress,
      aiming: this.player?.aiming ?? false, crouched: this.player?.crouched ?? false, sprinting: this.player?.sprinting ?? false,
      kills: this.encounters?.killCount ?? 0, total: this.encounters?.rosterSize ?? 0,
      alert: this.enemies.reduce((max, enemy) => enemy.health > 0 ? Math.max(max, enemy.detection) : max, 0),
      compass: ((this.camera.yaw * -180 / Math.PI) % 360 + 360) % 360,
      elapsed: this.elapsed, shots: this.weapons.shots, accuracy: this.weapons.accuracy,
      missionTitle: this.mission.definition.title, objective: this.mission.objective,
      interaction: this.flow?.prompt || '',
      fps: this.fps, drawCalls: this.view.renderer.info.render.calls,
      triangles: this.view.renderer.info.render.triangles, particles: this.effects.active, pointerLocked: this.input.locked,
    });
    this.ui.update(this.hud); this.touch.update(this.hud); this.input.endFrame(); this.view.render();
    this.frame = requestAnimationFrame(this.tick);
  }
  get nearExit() { return Boolean(this.player && this.level && Math.hypot(this.player.position.x - this.level.exit.x, this.player.position.z - this.level.exit.z) < 3.4); }
  snapshot() {
    return {
      phase: 2, state: this.state, elapsed: this.elapsed, missionId: this.mission.id, difficulty: this.difficulty,
      player: this.player ? { x: this.player.position.x, y: this.player.position.y, z: this.player.position.z,
        health: this.player?.health ?? 100, armor: this.player?.armor ?? 75, stamina: this.player?.stamina ?? 100,
        crouched: this.player.crouched, sprinting: this.player.sprinting, aiming: this.player.aiming } : null,
      camera: { yaw: this.camera.yaw, pitch: this.camera.pitch, firstPerson: this.camera.firstPerson },
      weapon: { slot: this.weapons.slot, id: this.weapons.current.definition.id, ammo: this.weapons.current.ammo,
        reserve: this.weapons.current.reserve, mode: this.weapons.current.mode, reloading: this.weapons.current.reloading,
        shots: this.weapons.shots, hits: this.weapons.hits, kills: this.weapons.kills },
      enemies: this.encounters?.snapshot() ?? [],
      settings: { ...this.settings.value },
      renderer: { calls: this.view.renderer.info.render.calls, triangles: this.view.renderer.info.render.triangles,
        geometries: this.view.renderer.info.memory.geometries, textures: this.view.renderer.info.memory.textures, particles: this.effects.active },
      audio: { available: this.audio.available, active: this.audio.active, nodes: this.audio.nodes.size },
      touchMode: this.input.touchMode,
      pointerLocked: this.input.locked, fallbackLook: this.input.fallback,
    };
  }
  dispose() {
    cancelAnimationFrame(this.frame);
    clearInterval(this.watchdog);
    this.mission.dispose(); this.map.dispose(); this.touch.dispose(); this.input.dispose(); this.ui.dispose();
    this.effects.dispose(); this.audio.dispose(); this.player?.dispose(); this.level?.dispose(); this.view.dispose();
  }
}
