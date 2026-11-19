import { MAX_ACTIVE_ENEMIES, MAX_ACTIVE_GRENADES } from '../data/enemies.js';
import { Enemy } from './Enemy.js';

// Owns the authored roster for a mission. Dormant units stay lightweight
// records; at most MAX_ACTIVE_ENEMIES run full simulation at any moment.
export class EncounterManager {
  constructor(game, roster) {
    this.game = game;
    this.units = roster.map((spawn, index) => {
      const enemy = new Enemy(game.view.scene, game.level, game.navigation, spawn, index);
      enemy.model.group.visible = false;
      return { enemy, spawn, id: spawn.id || `unit-${index}`, group: String(spawn.group ?? 0), stage: spawn.stage ?? 0, active: false, dead: false };
    });
    this.active = [];
    this.grenades = [];
    this.alarmDisabled = false;
    this.glints = 0;
    this.stage = 0;
  }
  get rosterSize() { return this.units.length; }
  get killCount() { return this.units.reduce((count, unit) => count + (unit.enemy.health <= 0 ? 1 : 0), 0); }
  // Units of the current and previous stages may activate as the player enters
  // their trigger zone; the budget always applies.
  update(dt) {
    this.stage = this.game.flow?.stage ?? this.stage;
    const player = this.game.player;
    if (player) {
      for (const unit of this.units) {
        if (unit.active || unit.enemy.health <= 0) continue;
        const inStage = unit.stage <= this.stage;
        const distance = Math.hypot(unit.spawn.x - player.position.x, unit.spawn.z - player.position.z);
        const eligible = !this.game.flow?.canActivate || this.game.flow.canActivate(unit);
        if (inStage && eligible && distance < (unit.spawn.trigger || 26)) this.activate(unit);
      }
      while (this.active.length > Math.min(MAX_ACTIVE_ENEMIES, this.game.flow?.activeBudget ?? MAX_ACTIVE_ENEMIES)) this.deactivate(this.active[this.active.length - 1]);
    }
    for (const unit of this.active) {
      // Keep simulating until the death fall has settled so the topple is
      // never frozen mid-animation by the budget.
      if (unit.enemy.health <= 0 && unit.enemy.deadTime >= 0.6) { this.retire(unit); continue; }
      unit.enemy.update(dt, this.game.time, player, this.game);
    }
    this.updateGrenades(dt);
    this.game.enemies = this.active.map(unit => unit.enemy);
  }
  updateGrenades(dt) {
    for (const grenade of this.grenades) {
      grenade.t += dt / 1.1;
      const pos = grenade.pos;
      pos.x += (grenade.target.x - pos.x) * Math.min(1, dt / 1.1);
      pos.y += (grenade.target.y + 2.2 - pos.y) * Math.min(1, dt / 1.1) + 1.6 * dt;
      pos.z += (grenade.target.z - pos.z) * Math.min(1, dt / 1.1);
      this.game.effects.showGrenade(grenade.index, pos);
      if (grenade.t >= 1) {
        grenade.alive = false;
        this.game.effects.hideGrenade(grenade.index);
        this.game.grenadeBlast(pos);
      }
    }
    this.grenades = this.grenades.filter(grenade => grenade.alive);
  }
  throwGrenade(enemy, target) {
    if (!this.canThrowGrenade(enemy)) return;
    const index = this.grenades.length % MAX_ACTIVE_GRENADES;
    this.grenades.push({ source: enemy, target, pos: { x: enemy.position.x, y: enemy.position.y + 1.5, z: enemy.position.z }, t: 0, index, alive: true });
    enemy.grenadeTimer = 9;
  }
  activate(unit) {
    if (this.active.length >= Math.min(MAX_ACTIVE_ENEMIES, this.game.flow?.activeBudget ?? MAX_ACTIVE_ENEMIES)) return;
    const cooldown = unit.enemy.grenadeTimer ?? 0;
    unit.active = true;
    unit.enemy.reset();
    unit.enemy.grenadeTimer = cooldown;
    unit.enemy.model.group.visible = true;
    this.active.push(unit);
  }
  deactivate(unit) {
    unit.active = false;
    unit.enemy.model.group.visible = false;
    this.active = this.active.filter(entry => entry !== unit);
  }
  retire(unit) {
    unit.dead = true;
    // Fallen units keep their corpse visible but leave the active simulation.
    this.active = this.active.filter(entry => entry !== unit);
  }
  resetAll() {
    this.grenades = [];
    this.alarmDisabled = false;
    for (const unit of this.units) {
      unit.enemy.reset();
      unit.active = false; unit.dead = false;
      unit.enemy.model.group.visible = false;
    }
    this.active = [];
    this.game.enemies = [];
    // Populate the active roster synchronously so restarts begin with a
    // consistent encounter state.
    const player = this.game.player;
    if (player) {
      for (const unit of this.units) {
        if (unit.enemy.health <= 0) continue;
        const distance = Math.hypot(unit.spawn.x - player.position.x, unit.spawn.z - player.position.z);
        const eligible = !this.game.flow?.canActivate || this.game.flow.canActivate(unit);
        if (unit.stage <= this.stage && eligible && distance < (unit.spawn.trigger || 26)) this.activate(unit);
      }
      while (this.active.length > Math.min(MAX_ACTIVE_ENEMIES, this.game.flow?.activeBudget ?? MAX_ACTIVE_ENEMIES)) this.deactivate(this.active[this.active.length - 1]);
    }
    this.game.enemies = this.active.map(unit => unit.enemy);
  }
  visibleCorpses() { return this.units.filter(unit => unit.enemy.health <= 0 && unit.enemy.deadTime < 30); }
  stageClear(stage) {
    return this.units.filter(unit => unit.stage === stage).every(unit => unit.enemy.health <= 0);
  }
  // Squad communication: the caller's sighting reaches nearby allies through
  // the roster — never the whole map — unless an alarm relay is still live.
  handleAlert(enemy, lastKnown) {
    const commander = this.active.some(unit => unit.enemy.health > 0 && unit.enemy.archetype.commandRadius && unit.enemy.position.distanceTo(enemy.position) < unit.enemy.archetype.commandRadius);
    const radius = this.game.flow?.gear?.active.jammer > 0 ? 0 : this.alarmDisabled ? 10 : commander ? 22 : 12;
    for (const unit of this.units) {
      if (!unit.active || unit.enemy === enemy || unit.enemy.health <= 0) continue;
      if (unit.enemy.position.distanceTo(enemy.position) < radius) unit.enemy.hear(lastKnown, radius);
    }
  }
  canThrowGrenade(enemy) {
    if (!enemy.archetype.grenades || this.grenades.length >= MAX_ACTIVE_GRENADES) return false;
    return !this.grenades.some(grenade => grenade.source === enemy) && (enemy.grenadeTimer ?? 0) <= 0;
  }
  registerGrenade(grenade) {
    this.grenades.push(grenade);
    grenade.source.grenadeTimer = 9;
  }
  snapshot() {
    return this.units.map(unit => ({
      id: unit.id, x: unit.enemy.position.x, y: unit.enemy.position.y, z: unit.enemy.position.z,
      health: unit.enemy.health, state: unit.enemy.state, group: unit.group, active: unit.active,
    }));
  }
  restore(entries) {
    for (const grenade of this.grenades) this.game.effects?.hideGrenade(grenade.index);
    this.grenades = []; this.active = [];
    this.stage = this.game.flow?.stage ?? this.stage;
    for (const unit of this.units) {
      const saved = entries.find(entry => entry.id === unit.id);
      if (!saved) continue;
      unit.enemy.position.set(saved.x, saved.y, saved.z);
      unit.enemy.health = Math.min(unit.enemy.maxHealth, saved.health);
      unit.enemy.state = unit.enemy.health > 0 ? 'patrol' : 'disabled';
      unit.enemy.lastSeen = 0; unit.enemy.detection = 0; unit.enemy.alerted = false;
      unit.enemy.grenadeTimer = 0; unit.enemy.stunRemaining = 0; unit.enemy.grenadeTelegraph = 0;
      unit.enemy.path = []; unit.enemy.pathTimer = 0;
      unit.enemy.model.rig.position.y = 0;
      unit.enemy.model.rig.rotation.set(0, 0, 0);
      if (unit.enemy.health <= 0) {
        // Restored corpses show the same settled fall as live eliminations.
        unit.enemy.deadTime = 1;
        unit.enemy.model.rig.rotation.x = 1.45;
        unit.enemy.model.rig.position.y = -0.04;
        for (const [index, limb] of [...unit.enemy.model.legs, ...unit.enemy.model.arms].entries()) limb.rotation.z = (index % 2 ? -1 : 1) * (index < 2 ? 0.35 : 0.5);
      }
      unit.enemy.updateBox();
      unit.active = Boolean(saved.active) && unit.enemy.health > 0;
      unit.dead = unit.enemy.health <= 0;
      unit.enemy.model.group.visible = unit.active || unit.dead;
      if (unit.active) this.active.push(unit);
    }
    const budget = Math.min(MAX_ACTIVE_ENEMIES, this.game.flow?.activeBudget ?? MAX_ACTIVE_ENEMIES);
    while (this.active.length > budget) this.deactivate(this.active[this.active.length - 1]);
    this.game.enemies = this.active.map(unit => unit.enemy);
  }
  dispose() { for (const unit of this.units) unit.enemy.dispose(); }
}
