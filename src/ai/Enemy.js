import * as THREE from 'three';
import { CharacterModel } from '../rendering/CharacterModel.js';
import { hasLineOfSight, moveCapsule, rayBox, surfaceHeight } from '../world/Collision.js';

export class Enemy {
  constructor(scene, level, navigation, spawn, index) {
    this.level = level; this.navigation = navigation; this.spawn = spawn; this.index = index;
    this.model = new CharacterModel(true); scene.add(this.model.group); this.position = this.model.group.position;
    this.eye = new THREE.Vector3(); this.targetEye = new THREE.Vector3(); this.muzzle = new THREE.Vector3();
    this.hitBox = { minX: 0, maxX: 0, minY: 0, maxY: 1.85, minZ: 0, maxZ: 0 };
    this.lastKnown = { x: 0, z: 0 }; this.destination = null; this.reset();
  }
  reset() {
    this.position.set(this.spawn.x, this.spawn.y || 0, this.spawn.z); this.health = 100;
    this.state = 'patrol'; this.detection = 0; this.alerted = false; this.lastSeen = 0;
    this.routeIndex = 0; this.heading = this.index % 2 ? Math.PI : 0;
    this.model.group.rotation.set(0, this.heading, 0); this.model.rig.rotation.set(0, 0, 0);
    this.fireTimer = 0.6 + this.index * 0.1; this.pathTimer = 0; this.path = [];
    this.coverTimer = 0; this.cover = null; this.deadTime = 0; this.speed = 0;
    this.lastKnown = { x: this.position.x, y: this.position.y, z: this.position.z };
    this.model.rig.position.y = 0;
    this.eye.copy(this.position); this.eye.y += 1.55; this.updateBox();
  }
  updateBox() {
    const b = this.hitBox, p = this.position;
    b.minX = p.x - 0.34; b.maxX = p.x + 0.34; b.minZ = p.z - 0.31; b.maxZ = p.z + 0.31;
    b.minY = p.y; b.maxY = p.y + 1.9;
  }
  hear(position, radius) {
    if (this.health <= 0 || Math.hypot(this.position.x - position.x, this.position.z - position.z) > radius) return;
    if (!this.alerted) this.state = 'investigating';
    this.lastKnown.x = position.x; this.lastKnown.y = position.y || 0; this.lastKnown.z = position.z;
    this.lastSeen = Math.max(this.lastSeen, 5); this.detection = Math.max(this.detection, 0.28);
    this.pathTimer = 0;
  }
  update(dt, time, player, game) {
    if (this.health <= 0) {
      this.deadTime += dt; this.model.rig.rotation.z = Math.min(1.5, this.deadTime * 4);
      this.model.rig.position.y = -Math.min(0.55, this.deadTime); return;
    }
    this.eye.copy(this.position); this.eye.y += 1.6;
    this.targetEye.copy(player.position); this.targetEye.y += player.crouched ? 0.95 : 1.35;
    const dx = player.position.x - this.position.x, dz = player.position.z - this.position.z;
    const distance = Math.hypot(dx, dz);
    const dot = distance ? (-Math.sin(this.heading) * dx - Math.cos(this.heading) * dz) / distance : 1;
    const visible = distance < (player.crouched ? 19 : 27) && (this.alerted || dot > 0.25 || distance < 3.8) && hasLineOfSight(this.eye, this.targetEye, this.level.colliders);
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
      if (this.fireTimer <= 0 && distance < 38) {
        this.fireTimer = 0.65 + Math.random() * 0.5;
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
      if (this.health < 35 && this.cover) { this.state = 'retreating'; this.moveToward(this.cover, 2.6, dt, false); }
      else if (this.cover && Math.hypot(this.cover.x - this.position.x, this.cover.z - this.position.z) > 0.7) {
        this.state = 'taking cover'; this.moveToward(this.cover, 1.9, dt, false);
      } else if (distance > 20) this.moveToward(this.lastKnown, 1.7, dt, false);
    } else if (this.state === 'searching' || this.state === 'investigating') {
      this.moveToward(this.lastKnown, 1.55, dt);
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
    const step = Math.min(distance, speed * dt);
    moveCapsule(this.position, dx / distance * step, dz / distance * step, 0.35, 1.8, this.level.colliders, this.level.bounds);
    const floor = surfaceHeight(this.level, this.position.x, this.position.z, this.position.y);
    if (Number.isFinite(floor) && Math.abs(floor - this.position.y) < 0.6) this.position.y = floor;
    this.speed = speed;
    if (turn) this.heading = Math.atan2(-dx, -dz);
  }
  intersect(origin, direction, maxDistance) { return this.health > 0 ? rayBox(origin, direction, this.hitBox, maxDistance) : Infinity; }
  damage(amount, source) {
    if (this.health <= 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.hear(source, 200); this.detection = 1; this.alerted = true; this.lastSeen = 9;
    if (!this.health) { this.state = 'disabled'; this.detection = 0; return true; }
    return false;
  }
  dispose() { this.model.dispose(); }
}
