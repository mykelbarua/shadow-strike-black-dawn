import * as THREE from 'three';
import { WEAPONS, WeaponState } from '../data/weapons.js';
import { traceWorld } from '../world/Collision.js';

export class WeaponManager {
  constructor(game) {
    this.game = game; this.states = WEAPONS.map(definition => new WeaponState(definition));
    this.origin = new THREE.Vector3(); this.direction = new THREE.Vector3();
    this.target = new THREE.Vector3(); this.muzzle = new THREE.Vector3(); this.barrelDirection = new THREE.Vector3();
    this.reset();
  }
  get current() { return this.states[this.slot]; }
  reset() { this.states.forEach(state => state.reset()); this.slot = 0; this.held = false; this.shots = 0; this.hits = 0; this.kills = 0; this.emptyTimer = 0; this.game.player.model.setWeapon(0); }
  update(dt) {
    const { input, player, ui, audio } = this.game;
    this.states.forEach(state => state.update(dt));
    let next = this.slot;
    if (input.consumeAction('equip1')) next = 0;
    if (input.consumeAction('equip2')) next = 1;
    if (input.consumeAction('cycleWeapon') || input.wheel) next = (this.slot + 1) % this.states.length;
    if (next !== this.slot) {
      this.current.reloadTime = 0; this.current.burst = 0;
      this.slot = next; this.held = input.fire; player.model.setWeapon(next);
      audio.tone(240, 0.04, 0.03, 'triangle', 120);
    }
    const state = this.current;
    if (input.consumeAction('reload') && state.reload()) audio.reload();
    if (input.consumeAction('fireMode')) { state.cycleMode(); ui.showToast(`${state.definition.short} / ${state.mode}`, 1.4); }
    player.reloading = state.reloading;
    const queuedPress = input.consumeAction('fire');
    const pressed = queuedPress || input.fire && !this.held;
    if (state.mode === 'BURST' && pressed && !state.reloading && state.ammo > 0) state.burst = 3;
    const trigger = state.mode === 'AUTO' ? input.fire || queuedPress : state.mode === 'BURST' ? state.burst > 0 : pressed;
    this.emptyTimer = Math.max(0, this.emptyTimer - dt);
    if (trigger && !player.sprinting) {
      if (state.fire()) { this.shoot(); if (state.burst > 0) state.burst--; }
      else if (state.ammo === 0 && !state.reloading && this.emptyTimer <= 0) { audio.empty(); this.emptyTimer = 0.5; ui.showToast(state.reserve ? `Magazine empty · ${input.bindingLabel('reload')} to reload` : 'No ammunition · switch weapons', 2); state.burst = 0; }
    }
    this.held = input.fire;
  }
  shoot() {
    const g = this.game, state = this.current, definition = state.definition;
    this.shots++;
    this.origin.copy(g.view.camera.position); this.direction.copy(g.camera.forward);
    const spread = g.player.aiming ? definition.aimSpread : definition.spread;
    this.direction.addScaledVector(g.camera.right, (Math.random() - 0.5) * spread);
    this.direction.y += (Math.random() - 0.5) * spread; this.direction.normalize();
    const world = traceWorld(this.origin, this.direction, g.level.colliders, 100);
    let distance = world.distance, victim = null;
    for (const enemy of g.enemies) {
      const hit = enemy.intersect(this.origin, this.direction, distance);
      if (hit < distance) { distance = hit; victim = enemy; }
    }
    this.target.copy(this.origin).addScaledVector(this.direction, distance);
    g.player.model.group.updateMatrixWorld(true);
    g.player.model.muzzle.getWorldPosition(this.muzzle);
    // Stop the shot at near cover even when the over-shoulder reticle sees beyond it.
    this.barrelDirection.subVectors(this.target, this.muzzle);
    const barrelDistance = this.barrelDirection.length(); this.barrelDirection.normalize();
    const obstruction = traceWorld(this.muzzle, this.barrelDirection, g.level.colliders, barrelDistance);
    if (obstruction.obstacle && obstruction.distance < barrelDistance - 0.15) {
      this.target.copy(this.muzzle).addScaledVector(this.barrelDirection, obstruction.distance); victim = null;
    }
    if (victim) {
      const relativeHeight = this.target.y - victim.position.y;
      const zone = relativeHeight > 1.48 ? 2.4 : relativeHeight < 0.65 ? 0.7 : 1;
      const falloff = Math.max(0.5, 1 - Math.max(0, distance - definition.range) / 100);
      const killed = victim.damage(definition.damage * zone * falloff, g.player.position);
      this.hits++; g.ui.hit(killed); g.audio.hit();
      if (killed) { this.kills++; g.ui.showToast(this.kills === g.enemies.length ? 'Cordon neutralized. Reach the north gate.' : `Guard neutralized · ${g.enemies.length - this.kills} remaining`, 2.3); }
    } else if (world.obstacle || obstruction.obstacle) {
      g.effects.impact(this.target, (obstruction.obstacle || world.obstacle)?.material === 'metal');
    }
    g.effects.tracer(this.muzzle, this.target); g.effects.flash(this.muzzle); g.effects.shell(this.muzzle, g.camera.right);
    g.camera.kick(definition.recoil); g.player.model.recoil = 0.07;
    g.audio.shot(this.slot === 1);
    for (const enemy of g.enemies) enemy.hear(g.player.position, definition.soundRadius);
  }
  get accuracy() { return this.shots ? this.hits / this.shots * 100 : 0; }
}
