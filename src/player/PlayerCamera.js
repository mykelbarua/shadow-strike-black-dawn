import * as THREE from 'three';
import { traceWorld } from '../world/Collision.js';

export class PlayerCamera {
  constructor(camera, level) {
    this.camera = camera;
    this.level = level;
    this.yaw = 0;
    this.pitch = -0.03;
    this.recoil = 0;
    this.shoulder = 1;
    this.firstPerson = false;
    this.target = new THREE.Vector3();
    this.desired = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.lookTarget = new THREE.Vector3();
    this.initialized = false;
  }
  reset() { this.yaw = 0; this.pitch = -0.03; this.recoil = 0; this.initialized = false; this.firstPerson = false; }
  update(dt, input, player, settings) {
    this.yaw -= input.mouseX * 0.0022 * settings.sensitivity;
    this.pitch -= input.mouseY * 0.0018 * settings.sensitivity * (settings.invertY ? -1 : 1);
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.8, 0.85);
    if (input.consumeAction ? input.consumeAction('view') : input.consume?.('KeyV')) this.firstPerson = !this.firstPerson;
    if (input.consumeAction ? input.consumeAction('shoulder') : input.consume?.('KeyQ')) this.shoulder *= -1;
    this.recoil *= Math.exp(-9 * dt);
    const pitch = this.pitch + (settings.reducedMotion ? this.recoil * 0.35 : this.recoil) * (settings.cameraShake ?? 1);
    this.forward.set(-Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(this.yaw) * Math.cos(pitch));
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.target.copy(player.position); this.target.y += player.crouched ? 1.05 : 1.55;
    const first = this.firstPerson && player.aiming;
    player.model.group.visible = !first;
    const distance = first ? 0.03 : player.aiming ? 2.05 : 3.65;
    this.desired.copy(this.target).addScaledVector(this.forward, -distance);
    if (!first) this.desired.addScaledVector(this.right, this.shoulder * (player.aiming ? 0.62 : 0.78));
    this.desired.y += first ? 0 : player.aiming ? 0.15 : 0.43;
    this.direction.subVectors(this.desired, this.target);
    const length = this.direction.length();
    this.direction.normalize();
    const hit = traceWorld(this.target, this.direction, this.level.colliders, length, 0.14);
    if (hit.obstacle) this.desired.copy(this.target).addScaledVector(this.direction, Math.max(0.12, hit.distance - 0.12));
    this.desired.y = Math.max(this.desired.y, player.position.y + 0.2);
    if (!this.initialized || first || hit.obstacle) this.camera.position.copy(this.desired);
    else this.camera.position.lerp(this.desired, 1 - Math.exp(-18 * dt));
    this.initialized = true;
    // The reticle and all hitscan queries share the camera's optical axis.
    this.lookTarget.copy(this.camera.position).addScaledVector(this.forward, 80);
    this.camera.lookAt(this.lookTarget);
    const fov = player.aiming ? settings.fov - (first ? 23 : 14) : settings.fov + (player.sprinting && !settings.reducedMotion ? 3 : 0);
    this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-12 * dt));
    this.camera.updateProjectionMatrix();
  }
  kick(amount) { this.recoil = Math.min(this.recoil + amount, 0.065); }
  menu(time, reducedMotion) {
    const motion = reducedMotion ? 0 : Math.sin(time * 0.07) * 2;
    this.camera.position.set(29 + motion, 22, 35);
    this.camera.lookAt(-1, 2, -7);
    this.camera.fov = 51;
    this.camera.updateProjectionMatrix();
    this.initialized = false;
  }
}
