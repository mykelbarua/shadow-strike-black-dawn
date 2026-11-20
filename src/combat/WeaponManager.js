import * as THREE from 'three';
import { WEAPONS, WeaponState } from '../data/weapons.js';
import { traceWorld } from '../world/Collision.js';

export class WeaponManager {
  constructor(game) {
    this.game = game; this.states = WEAPONS.map(definition => new WeaponState(definition));
    this.equipped = [];
    this.origin = new THREE.Vector3(); this.direction = new THREE.Vector3();
    this.target = new THREE.Vector3(); this.muzzle = new THREE.Vector3(); this.barrelDirection = new THREE.Vector3();
    this.wallPoint = new THREE.Vector3();
    this.reset();
  }
  get current() { return this.states[this.equipped[this.slot] ?? 0]; }
  // Loadout comes from mission progress; the blade (and an uncovered sidearm)
  // are always carried as the emergency fallback.
  equipLoadout() {
    const ids = this.game.saves?.value?.missions?.[this.game.mission?.id]?.loadout;
    const order = Array.isArray(ids) ? ids : ['kestrel', 'vesper'];
    this.equipped = order
      .map(id => this.states.findIndex(state => state.definition.id === id))
      .filter(index => index >= 0);
    const melee = this.states.findIndex(state => state.definition.melee);
    if (melee >= 0 && !this.equipped.includes(melee)) this.equipped.push(melee);
    if (!this.equipped.length) this.equipped = [0];
  }
  reset() {
    this.states.forEach(state => state.reset());
    this.equipLoadout();
    this.slot = 0; this.held = false; this.shots = 0; this.hits = 0; this.kills = 0; this.emptyTimer = 0;
    this.game.player.model.setWeapon(this.current.definition.kind);
  }
  update(dt) {
    const { input, player, ui, audio } = this.game;
    this.states.forEach(state => state.update(dt));
    let next = this.slot;
    if (input.consumeAction('equip1')) next = 0;
    if (input.consumeAction('equip2') && this.equipped.length > 1) next = 1;
    if (input.consumeAction('cycleWeapon') || input.wheel) next = (this.slot + 1) % this.equipped.length;
    if (next !== this.slot) {
      this.current.reloadTime = 0; this.current.burst = 0;
      this.slot = next; this.held = input.fire; player.model.setWeapon(this.current.definition.kind);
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
      else if (!state.definition.melee && state.ammo === 0 && !state.reloading && this.emptyTimer <= 0) {
        audio.empty(); this.emptyTimer = 0.5;
        ui.showToast(state.reserve ? `Magazine empty · ${input.bindingLabel('reload')} to reload` : 'No ammunition · switch weapons', 2);
        state.burst = 0;
      }
    }
    this.held = input.fire;
  }
  shoot() {
    const g = this.game, state = this.current, definition = state.definition;
    if (definition.melee) return this.meleeAttack(definition);
    this.shots++;
    this.origin.copy(g.view.camera.position);
    g.player.model.group.updateMatrixWorld(true);
    g.player.model.muzzle.getWorldPosition(this.muzzle);
    const spread = g.player.aiming ? definition.aimSpread : g.player.speed > 2.2 ? definition.moveSpread : definition.spread;
    const pellets = definition.pellets || 1;
    const damageByVictim = new Map();
    let wallDistance = Infinity, wallMetal = false, wallPoint = null, hitAny = false, killedAny = false;
    for (let i = 0; i < pellets; i++) {
      this.direction.copy(g.camera.forward);
      this.direction.addScaledVector(g.camera.right, (Math.random() - 0.5) * spread);
      this.direction.y += (Math.random() - 0.5) * spread;
      this.direction.normalize();
      const world = traceWorld(this.origin, this.direction, g.level.colliders, 100);
      let distance = world.distance, victim = null;
      for (const enemy of [...g.enemies, ...(g.flow?.damageTargets || [])]) {
        const hit = enemy.intersect(this.origin, this.direction, distance);
        if (hit < distance) { distance = hit; victim = enemy; }
      }
      this.target.copy(this.origin).addScaledVector(this.direction, distance);
      // Stop the shot at near cover even when the over-shoulder reticle sees beyond it.
      this.barrelDirection.subVectors(this.target, this.muzzle);
      const barrelDistance = this.barrelDirection.length(); this.barrelDirection.normalize();
      const obstruction = traceWorld(this.muzzle, this.barrelDirection, g.level.colliders, barrelDistance);
      if (obstruction.obstacle && obstruction.distance < barrelDistance - 0.15) {
        this.target.copy(this.muzzle).addScaledVector(this.barrelDirection, obstruction.distance);
        victim = null;
      }
      if (victim) {
        const relativeHeight = this.target.y - victim.position.y;
        const zone = relativeHeight > 1.48 ? 'head' : relativeHeight < 0.65 ? 'legs' : 'torso';
        const multiplier = zone === 'head' ? definition.headshot : zone === 'legs' ? 0.7 : 1;
        const falloff = Math.max(definition.falloffFloor, 1 - Math.max(0, distance - definition.range) / definition.falloffSpan);
        const entry = damageByVictim.get(victim) || { amount: 0, zone };
        entry.amount += definition.damage * multiplier * falloff;
        if (zone === 'head') entry.zone = 'head';
        damageByVictim.set(victim, entry);
        hitAny = true;
      } else if (obstruction.distance < barrelDistance - 0.15 || (!victim && world.obstacle && world.distance < wallDistance)) {
        wallDistance = world.distance; wallMetal = (obstruction.obstacle || world.obstacle)?.material === 'metal';
        wallPoint = this.target;
      }
      g.effects.tracer(this.muzzle, this.target);
    }
    for (const [victim, entry] of damageByVictim) {
      const killed = victim.damage(entry.amount, g.player.position, entry.zone);
      g.ui.hit(killed); g.audio.hit();
      if (killed && !victim.subject && !victim.boss) { this.kills++; killedAny = true; }
    }
    if (hitAny) this.hits++;
    if (killedAny) {
      const remaining = g.encounters.rosterSize - g.encounters.killCount;
      g.ui.showToast(remaining ? `Hostile neutralized · ${remaining} remaining` : 'All hostiles neutralized', 2.3);
    }
    if (!hitAny && wallPoint) g.effects.impact(wallPoint, wallMetal);
    g.effects.flash(this.muzzle); g.effects.shell(this.muzzle, g.camera.right);
    g.camera.kick(definition.recoil); g.player.model.recoil = 0.07;
    const suppressed = this.suppressedIds?.has(definition.id);
    if (suppressed) { g.audio.noise(0.08, 0.25, 900); g.audio.tone(120, 0.06, 0.04); }
    else g.audio.shot(definition.kind);
    for (const enemy of g.enemies) enemy.hear(g.player.position, suppressed ? 7 : definition.soundRadius);
  }
  meleeAttack(definition) {
    const g = this.game;
    this.shots++;
    this.origin.copy(g.view.camera.position);
    this.direction.copy(g.camera.forward);
    const world = traceWorld(this.origin, this.direction, g.level.colliders, definition.reach);
    let distance = Math.min(world.distance, definition.reach), victim = null;
    for (const enemy of [...g.enemies, ...(g.flow?.damageTargets || [])]) {
      const hit = enemy.intersect(this.origin, this.direction, distance);
      if (hit < distance) { distance = hit; victim = enemy; }
    }
    this.target.copy(this.origin).addScaledVector(this.direction, distance);
    if (victim) {
      const killed = victim.damage(definition.damage, g.player.position, 'torso');
      this.hits++; g.ui.hit(killed); g.audio.hit();
      if (killed && !victim.subject && !victim.boss) {
        this.kills++;
        const remaining = g.encounters.rosterSize - g.encounters.killCount;
        g.ui.showToast(remaining ? `Hostile neutralized · ${remaining} remaining` : 'All hostiles neutralized', 2.3);
      }
      g.effects.impact(this.target, false);
    }
    g.effects.tracer(this.muzzle, this.target);
    g.camera.kick(definition.recoil);
    g.audio.shot('melee');
    for (const enemy of g.enemies) enemy.hear(g.player.position, definition.soundRadius);
  }
  // Typed ammunition: only matching weapons absorb the amount, within limits.
  resupply(ammoType, amount) {
    let absorbed = 0;
    for (const index of this.equipped) {
      const state = this.states[index];
      if (state.definition.melee || state.definition.ammoType !== ammoType) continue;
      const take = Math.max(0, Math.min(state.definition.reserveLimit - state.reserve, amount - absorbed));
      state.reserve += take; absorbed += take;
      if (absorbed >= amount) break;
    }
    return absorbed;
  }
  get accuracy() { return this.shots ? this.hits / this.shots * 100 : 0; }
}
