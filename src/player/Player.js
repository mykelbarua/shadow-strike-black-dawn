import * as THREE from 'three';
import { CharacterModel } from '../rendering/CharacterModel.js';
import { moveCapsule, floorHeight, surfaceHeight, ceilingHeight, overlaps } from '../world/Collision.js';
import { DEFAULT_BINDINGS } from '../input/bindings.js';

function actionDown(input, action) {
  return input.actionDown ? input.actionDown(action) : DEFAULT_BINDINGS[action].some(code => input.down?.(code));
}
function consumeAction(input, action) {
  return input.consumeAction ? input.consumeAction(action) : DEFAULT_BINDINGS[action].some(code => input.consume?.(code));
}

export class Player {
  constructor(scene, level) {
    this.level = level;
    this.model = new CharacterModel();
    scene.add(this.model.group);
    this.position = this.model.group.position;
    this.velocity = new THREE.Vector3();
    this.eye = new THREE.Vector3();
    this.reset();
  }
  reset() {
    this.position.set(this.level.spawn.x, this.level.spawn.y || 0, this.level.spawn.z);
    this.velocity.set(0, 0, 0);
    this.health = 100; this.armor = 75; this.stamina = 100;
    this.crouchToggle = false; this.crouched = false; this.aiming = false;
    this.sprinting = false; this.grounded = true; this.speed = 0;
    this.heading = 0; this.walkTime = 0; this.damageCooldown = 0;
    this.model.group.visible = true;
    this.model.group.rotation.set(0, 0, 0);
  }
  update(dt, input, camera, time) {
    if (consumeAction(input, 'crouch')) this.crouchToggle = !this.crouchToggle;
    const wantsCrouch = this.crouchToggle || actionDown(input, 'crouchHold');
    if (wantsCrouch) this.crouched = true;
    else if (!this.level.colliders.some(box => overlaps(this.position, 0.32, 1.78, box))) this.crouched = false;
    this.aiming = Boolean(input.aim || actionDown(input, 'aim'));
    const forward = (actionDown(input, 'forward') ? 1 : 0) - (actionDown(input, 'backward') ? 1 : 0) + (input.moveY || 0);
    const side = (actionDown(input, 'right') ? 1 : 0) - (actionDown(input, 'left') ? 1 : 0) + (input.moveX || 0);
    const moving = forward !== 0 || side !== 0;
    this.sprinting = moving && (actionDown(input, 'sprint') || input.touchSprint) && !this.aiming && !this.crouched && this.stamina > 1;
    let speed = (this.sprinting ? 6.4 : this.crouched ? 1.7 : this.aiming ? 2.0 : 3.7) * (this.speedPenalty ?? 1);
    this.stamina = THREE.MathUtils.clamp(this.stamina + dt * (this.sprinting ? -18 : 13), 0, 100);
    if (this.stamina < 1) this.sprinting = false;
    const normal = Math.max(1, Math.hypot(forward, side));
    const sin = Math.sin(camera.yaw), cos = Math.cos(camera.yaw);
    const targetX = (side * cos - forward * sin) / normal * speed;
    const targetZ = (-forward * cos - side * sin) / normal * speed;
    const blend = 1 - Math.exp(-14 * dt);
    this.velocity.x += (targetX - this.velocity.x) * blend;
    this.velocity.z += (targetZ - this.velocity.z) * blend;
    if (consumeAction(input, 'jump') && this.grounded && !this.crouched && this.stamina >= 8) {
      this.velocity.y = 6.5; this.grounded = false; this.stamina -= 8;
    }
    const height = this.crouched ? 1.2 : 1.78;
    const oldY = this.position.y;
    const grounded = this.grounded;
    moveCapsule(this.position, this.velocity.x * dt, this.velocity.z * dt, 0.32, height, this.level.colliders, this.level.bounds);
    const support = surfaceHeight(this.level, this.position.x, this.position.z, oldY);
    if (grounded && Number.isFinite(support) && Math.abs(support - oldY) <= 0.45 && this.velocity.y <= 0) {
      this.position.y = support; this.velocity.y = 0; this.grounded = true;
    } else {
      this.velocity.y -= 18 * dt;
      this.position.y += this.velocity.y * dt;
      const ceiling = ceilingHeight(this.position, 0.3, height, oldY, this.position.y, this.level.colliders, this.level);
      if (this.velocity.y > 0 && Number.isFinite(ceiling)) { this.position.y = ceiling - height - 0.01; this.velocity.y = 0; }
      const floor = floorHeight(this.position, 0.3, oldY, this.position.y, this.level.colliders, this.level);
      if (this.position.y <= floor && this.velocity.y <= 0) { this.position.y = floor; this.velocity.y = 0; this.grounded = true; }
      else this.grounded = false;
    }
    if (this.position.y < -20) { this.position.set(this.level.spawn.x, this.level.spawn.y || 0, this.level.spawn.z); this.velocity.set(0, 0, 0); }
    this.speed = Math.hypot(this.velocity.x, this.velocity.z);
    this.heading = camera.yaw;
    this.model.group.rotation.y = this.heading;
    this.eye.copy(this.position); this.eye.y += this.crouched ? 1.1 : 1.62;
    this.walkTime += dt * (this.speed > 0.5 && this.grounded ? 1 : 0);
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    this.model.animate(dt, time, this.speed, this.crouched, this.aiming, this.reloading);
  }
  takeDamage(amount) {
    if (this.health <= 0) return 0;
    const absorbed = Math.min(this.armor, amount * 0.7);
    this.armor = Math.max(0, this.armor - absorbed);
    const loss = amount - absorbed;
    this.health = Math.max(0, this.health - loss);
    this.damageCooldown = 0.3;
    return loss;
  }
  dispose() { this.model.dispose(); }
}
