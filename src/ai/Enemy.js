import * as THREE from 'three';
import { CharacterModel } from '../rendering/CharacterModel.js';
import { hasLineOfSight, moveCapsule, rayBox, surfaceHeight } from '../world/Collision.js';
import { ARCHETYPES } from '../data/enemies.js';

export class Enemy {
  constructor(scene, level, navigation, spawn, index) {
    this.level = level; this.navigation = navigation; this.spawn = spawn; this.index = index;
    this.archetype = ARCHETYPES[spawn.archetype || 'rifle'];
    this.model = new CharacterModel(true); scene.add(this.model.group); this.position = this.model.group.position;
    this.eye = new THREE.Vector3(); this.targetEye = new THREE.Vector3(); this.muzzle = new THREE.Vector3();
    this.hitBox = { minX: 0, maxX: 0, minY: 0, maxY: 1.85, minZ: 0, maxZ: 0 };
    this.lastKnown = { x: 0, y: 0, z: 0 }; this.destination = null; this.reset();
  }
  reset() {
    this.position.set(this.spawn.x, this.spawn.y || 0, this.spawn.z);
    this.health = this.maxHealth = this.archetype.health;
    this.state = 'patrol'; this.detection = 0; this.alerted = false; this.lastSeen = 0;
    this.routeIndex = 0; this.heading = this.index % 2 ? Math.PI : 0;
    this.model.group.rotation.set(0, this.heading, 0); this.model.rig.rotation.set(0, 0, 0);
    this.fireTimer = this.archetype.fireInterval[0] + (this.index % 5) * 0.12;
    this.pathTimer = 0; this.path = [];
    this.coverTimer = 0; this.cover = null; this.deadTime = 0; this.speed = 0;
    this.grenadeTimer = 0; this.grenadeTelegraph = 0; this.glinted = false; this.stunRemaining = 0; this.visibilityScale = 1;
    this.lastKnown = { x: this.position.x, y: this.position.y, z: this.position.z };
    this.model.rig.position.y = 0;
    this.model.rig.rotation.set(0, 0, 0);
    for (const limb of [...this.model.legs, ...this.model.arms]) limb.rotation.z = 0;
    this.eye.copy(this.position); this.eye.y += 1.55; this.updateBox();
  }
  updateBox() {
    const b = this.hitBox, p = this.position;
    b.minX = p.x - 0.34; b.maxX = p.x + 0.34; b.minZ = p.z - 0.31; b.maxZ = p.z + 0.31;
    b.minY = p.y; b.maxY = p.y + 1.9;
  }
  hear(position, radius) {
    if (this.health <= 0) return;
    const effective = radius * this.archetype.hearing;
    if (Math.hypot(this.position.x - position.x, this.position.z - position.z) > effective) return;
    if (!this.alerted) this.state = 'investigating';
    this.lastKnown.x = position.x; this.lastKnown.y = position.y || 0; this.lastKnown.z = position.z;
    this.lastSeen = Math.max(this.lastSeen, 5); this.detection = Math.max(this.detection, 0.28);
    this.pathTimer = 0;
  }
  update(dt, time, player, game) {
    if (this.health <= 0) {
      // Death: the body topples backward away from its facing, limbs go
      // slack, and the pose settles on the ground as a clear "down" signal.
      this.deadTime += dt;
      const eased = Math.min(1, this.deadTime / 0.45);
      const fall = eased * eased;
      this.model.rig.rotation.x = 1.45 * fall;
      this.model.rig.rotation.z = 0;
      this.model.rig.position.y = -0.04 * fall;
      this.model.legs[0].rotation.z = 0.35 * fall;
      this.model.legs[1].rotation.z = -0.25 * fall;
      this.model.arms[0].rotation.z = -0.55 * fall;
      this.model.arms[1].rotation.z = 0.45 * fall;
      return;
    }
    if (this.stunRemaining > 0) { this.stunRemaining = Math.max(0, this.stunRemaining - dt); this.state = 'stunned'; this.speed = 0; return; }
    this.grenadeTimer = Math.max(0, this.grenadeTimer - dt);
    this.eye.copy(this.position); this.eye.y += 1.6;
    this.targetEye.copy(player.position); this.targetEye.y += player.crouched ? 0.95 : 1.35;
    const dx = player.position.x - this.position.x, dz = player.position.z - this.position.z;
    const distance = Math.hypot(dx, dz);
    const dot = distance ? (-Math.sin(this.heading) * dx - Math.cos(this.heading) * dz) / distance : 1;
    const vision = this.archetype.vision * (player.crouched ? 0.7 : 1) * (this.visibilityScale ?? 1);
    const visible = distance < vision && (this.alerted || dot > 0.25 || distance < 3.8) && hasLineOfSight(this.eye, this.targetEye, this.level.colliders);
    if (visible) {
      this.detection = Math.min(1, this.detection + dt * (player.crouched ? 0.45 : player.sprinting ? 1.7 : 0.9) * Math.max(0.45, 1.8 - distance / 18));
      if (this.alerted || this.detection >= 1) {
        this.lastKnown.x = player.position.x; this.lastKnown.y = player.position.y; this.lastKnown.z = player.position.z;
        if (!this.alerted) game.onAlert(this);
        this.alerted = true; this.lastSeen = 9;
        this.state = 'combat';
      } else if (this.detection > 0.3) this.state = 'suspicious';
    } else {
      this.detection = Math.max(0, this.detection - dt * 0.12);
      this.lastSeen -= dt;
      if (this.alerted) this.state = 'searching';
      if (this.lastSeen <= 0) { this.alerted = false; this.state = 'patrol'; this.cover = null; }
    }
    this.speed = 0;
    if (this.state === 'combat' && visible) {
      this.heading = Math.atan2(-dx, -dz);
      this.fireTimer -= dt;
      // Snipers telegraph with a scope glint before every shot.
      if (this.archetype.glint && this.fireTimer < this.archetype.glint && !this.glinted) {
        this.glinted = true;
        game.effects.flash(this.eye, 0.3);
        game.audio.tone(1400, 0.05, 0.04, 'sine', 1200);
        if (game.encounters) game.encounters.glints++;
      }
      if (this.fireTimer <= 0 && distance < this.archetype.range) {
        this.fireTimer = this.archetype.fireInterval[0] + Math.random() * (this.archetype.fireInterval[1] - this.archetype.fireInterval[0]);
        this.glinted = false;
        game.enemyFire(this, distance);
      }
      this.coverTimer -= dt;
      if (this.coverTimer <= 0) {
        this.coverTimer = 3.5 + Math.random() * 2;
        this.cover = null;
        let best = 11;
        for (const point of this.level.coverPoints) {
          const dist = Math.hypot(point.x - this.position.x, point.z - this.position.z);
          const coverEye = { x: point.x, y: 0.7, z: point.z };
          if (dist < best && dist > 0.4 && !hasLineOfSight(coverEye, this.targetEye, this.level.colliders)) { best = dist; this.cover = point; }
        }
        this.pathTimer = 0;
      }
      if (this.health < this.maxHealth * 0.35 && this.cover) { this.state = 'retreating'; this.moveToward(this.cover, 2.6, dt, false); }
      else if (this.cover && Math.hypot(this.cover.x - this.position.x, this.cover.z - this.position.z) > 0.7) {
        this.state = 'taking cover'; this.moveToward(this.cover, 1.9, dt, false);
      } else if (distance > 20 || this.archetype.preferred === 'close' && distance > 9) {
        this.moveToward(player.position, 1.7, dt, false);
      }
    } else if (this.state === 'searching' || this.state === 'investigating') {
      // Limited, telegraphed grenades flush a player who hides after contact.
      if (this.archetype.grenades && this.lastSeen > 0 && this.lastSeen < 5 && !this.grenadeTelegraph
        && game.encounters?.canThrowGrenade(this)
        && Math.hypot(this.lastKnown.x - player.position.x, this.lastKnown.z - player.position.z) < 6
        && Math.hypot(this.lastKnown.x - this.position.x, this.lastKnown.z - this.position.z) < 26) {
        this.grenadeTelegraph = 0.9;
        game.audio.tone(880, 0.15, 0.08, 'sine', 660);
      }
      if (this.grenadeTelegraph > 0) {
        this.grenadeTelegraph -= dt;
        if (this.grenadeTelegraph <= 0) {
          game.encounters.throwGrenade(this, { x: player.position.x + player.velocity.x * 0.5, y: player.position.y, z: player.position.z + player.velocity.z * 0.5 });
        }
      } else this.moveToward(this.lastKnown, 1.55, dt);
    } else if (this.state === 'patrol') {
      const target = this.spawn.route[this.routeIndex];
      if (Math.hypot(target.x - this.position.x, target.z - this.position.z) < 0.55) { this.routeIndex = (this.routeIndex + 1) % this.spawn.route.length; this.pathTimer = 0; }
      this.moveToward(this.spawn.route[this.routeIndex], 0.95, dt);
    } else if (this.state === 'suspicious') this.heading = Math.atan2(-dx, -dz);
    this.model.group.rotation.y = this.heading;
    this.model.animate(dt, time, this.speed, false, this.alerted);
    this.updateBox();
  }
  moveToward(target, speed, dt, turn = true) {
    if (Math.hypot(target.x - this.position.x, target.z - this.position.z) < 0.25) return;
    this.pathTimer -= dt;
    if (this.pathTimer <= 0) { this.path = this.navigation.findPath(this.position, target); this.pathTimer = 1.7 + this.index * 0.07; }
    const waypoint = this.path[0]; if (!waypoint) return;
    const dx = waypoint.x - this.position.x, dz = waypoint.z - this.position.z, distance = Math.hypot(dx, dz);
    if (distance < 0.25) { this.path.shift(); return; }
    const step = Math.min(distance, speed * this.archetype.speed * dt);
    moveCapsule(this.position, dx / distance * step, dz / distance * step, 0.35, 1.8, this.level.colliders, this.level.bounds);
    const floor = surfaceHeight(this.level, this.position.x, this.position.z, this.position.y);
    if (Number.isFinite(floor) && Math.abs(floor - this.position.y) < 0.6) this.position.y = floor;
    this.speed = speed;
    if (turn) this.heading = Math.atan2(-dx, -dz);
  }
  intersect(origin, direction, maxDistance) { return this.health > 0 ? rayBox(origin, direction, this.hitBox, maxDistance) : Infinity; }
  // Zone-aware damage: heavies shrug off body shots, their exposed head is the
  // readable weakness; shields block frontal body hits but not headshots.
  damage(amount, source, zone = 'torso') {
    if (this.health <= 0) return false;
    let final = amount;
    if (this.archetype.armor && zone !== 'head') final *= 1 - this.archetype.armor;
    if (this.archetype.weakPoint && zone === 'head') final *= this.archetype.weakPoint;
    if (this.archetype.frontalBlock && zone !== 'head' && source) {
      const dx = source.x - this.position.x, dz = source.z - this.position.z;
      const facing = (-Math.sin(this.heading) * dx - Math.cos(this.heading) * dz) / (Math.hypot(dx, dz) || 1);
      if (facing > 0.2) final *= 1 - this.archetype.frontalBlock;
    }
    this.health = Math.max(0, this.health - final);
    this.hear(source, 200); this.detection = 1; this.alerted = true; this.lastSeen = 9;
    if (!this.health) { this.state = 'disabled'; this.detection = 0; return true; }
    return false;
  }
  dispose() { this.model.dispose(); }
}
