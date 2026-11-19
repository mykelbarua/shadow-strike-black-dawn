import * as THREE from 'three';
import { CharacterModel } from '../rendering/CharacterModel.js';
import { hasLineOfSight, rayBox } from './Collision.js';
import { DIFFICULTIES } from '../data/missions.js';

export const KADE_PHASES = ['Tactical Duel', 'Signal Distortion', 'Armor Breakdown'];
export const KADE_STAGE = { id: 'warden-kade', title: 'Warden Kade', objective: 'Counter Kade with the marked arena controls', x: 0, y: -3, z: -302 };
export const KADE_ITEMS = [
  { id: 'kade-cover', type: 'kade-panel', phase: 0, label: 'Trigger overhead cover collapse', x: -8, y: -3, z: -289 },
  { id: 'kade-signal', type: 'kade-panel', phase: 1, label: 'Ground the distortion emitter', x: 8, y: -3, z: -300 },
  { id: 'kade-armor', type: 'kade-panel', phase: 2, label: 'Vent Kade’s powered armor', x: -8, y: -3, z: -312 },
];

export class KadeState {
  constructor() { this.reset(); }
  reset() { this.health = 300; this.phase = 0; this.exposed = false; this.finished = false; }
  damage(amount) {
    if (!this.exposed || this.finished || !Number.isFinite(amount) || amount <= 0) return false;
    this.health = Math.max((2 - this.phase) * 100, this.health - amount);
    if (this.health <= 0) { this.finished = true; return true; }
    if (this.health === (2 - this.phase) * 100) { this.phase++; this.exposed = false; }
    return false;
  }
  counter(phase) {
    if (this.finished || phase !== this.phase) return false;
    this.exposed = true;
    this.damage(50);
    return true;
  }
}

export class WardenKade extends KadeState {
  constructor(level) {
    super(); this.boss = true; this.level = level;
    this.model = new CharacterModel(true); this.model.group.position.set(0, -3, -303); level.group.add(this.model.group);
    this.position = this.model.group.position; this.eye = new THREE.Vector3(); this.box = {};
    this.decoys = [-5, 5].map(x => {
      const model = new CharacterModel(true); model.group.position.set(x, -3, -306); level.group.add(model.group);
      for (const material of model.materials) { material.transparent = true; material.opacity = .3; material.emissive.set('#459bad'); material.emissiveIntensity = .4; }
      return model;
    });
    this.drone = level.box(0, .7, -299, .7, .2, .7, level.rust);
    this.reset();
  }
  reset() {
    super.reset(); this.attackClock = 0; this.cue = false; this.panelCooldown = 0; this.deadTime = 0;
    if (this.position) { this.position.set(0, -3, -303); this.model.rig.rotation.set(0, 0, 0); this.model.group.visible = false; }
    for (const decoy of this.decoys || []) decoy.group.visible = false;
    if (this.drone) this.drone.visible = false;
  }
  updateBox() {
    this.eye.copy(this.position).add({ x: 0, y: 1.6, z: 0 });
    Object.assign(this.box, { minX: this.position.x - .4, maxX: this.position.x + .4, minY: -3, maxY: -1.1, minZ: this.position.z - .35, maxZ: this.position.z + .35 });
  }
  intersect(origin, direction, distance) { this.updateBox(); return this.finished ? Infinity : rayBox(origin, direction, this.box, distance); }
  counter(phase) { if (this.panelCooldown > 0) return false; const used = super.counter(phase); if (used) this.panelCooldown = 5; return used; }
  update(dt, flow) {
    const g = flow.game, active = flow.stage === 9 && !this.finished;
    this.model.group.visible = flow.stage >= 9;
    this.drone.visible = active && this.phase === 1 && !(flow.gear.active.emp > 0);
    for (const decoy of this.decoys) decoy.group.visible = active && this.phase === 1;
    if (this.finished) { this.deadTime += dt; this.model.rig.rotation.x = Math.min(1.45, this.deadTime * 3); return; }
    if (!active) return;
    this.panelCooldown = Math.max(0, this.panelCooldown - dt);
    this.attackClock += dt;
    this.position.x = Math.sin(g.time * .35) * 3;
    this.model.group.rotation.y = Math.atan2(this.position.x - g.player.position.x, this.position.z - g.player.position.z);
    this.updateBox();
    if (!this.cue && this.attackClock >= 2.5) {
      this.cue = true; g.audio.tone(470 + this.phase * 150, .25, .12);
      g.effects.flash(this.eye); g.ui.showToast(`KADE / ${KADE_PHASES[this.phase]}: muzzle cue — take cover.`, 1.2);
    }
    if (this.attackClock >= 3.8) {
      if (hasLineOfSight(this.eye, g.player.eye, g.level.colliders)) {
        g.player.takeDamage((this.phase === 2 ? 12 : 8) * (DIFFICULTIES[g.difficulty] || DIFFICULTIES.normal).incomingDamage);
        g.effects.tracer(this.eye, g.player.eye, true); g.ui.damage();
      }
      this.attackClock = 0; this.cue = false;
    }
    if (this.finished && !flow.flags['kade-defeated']) flow.finishKade();
  }
  dispose() { this.model.dispose(); for (const decoy of this.decoys) decoy.dispose(); }
}

export function buildKadeArena(level) {
  level.bounds.minZ = -326;
  level.walkSurfaces.push({ id: 'kade-arena', minX: -13, maxX: 13, minZ: -326, maxZ: -278, y: -3, layer: 'lower' });
  level.box(0, -3.3, -302, 26, .6, 48, level.dark);
  for (const x of [-13.5, 13.5]) level.box(x, -.3, -302, 1, 5.4, 48, level.concrete, true);
  for (const [x, z] of [[-4,-288],[4,-294],[-4,-304],[4,-313]]) level.box(x, -2.3, z, 2.5, 1.4, 1, level.steel, true);
  for (const item of KADE_ITEMS) {
    level.box(item.x, -2, item.z, .9, 2, .5, level.teal);
    level.label(['01 / COLLAPSE','02 / GROUND SIGNAL','03 / VENT ARMOR'][item.phase], item.x, -.5, item.z + .4, 5, .4);
  }
  level.label('KADE / FOLLOW MUZZLE AND SOUND', 0, .2, -282, 11, .5);
  level.kade = new WardenKade(level);
  level.mapAreas.push({ id: 'kade', name: 'WARDEN ARENA', x: 0, y: -3, z: -302, radius: 26 });
}
