import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { joystickAxes } from '../src/input/TouchControls.js';
import { Player } from '../src/player/Player.js';
import { sanitizeSettings } from '../src/core/SettingsManager.js';

const level = { spawn: { x: 0, z: 0 }, colliders: [], bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 } };
function travel(x, y) {
  const player = new Player(new THREE.Scene(), level);
  const input = { moveX: x, moveY: y, aim: false, consume: () => false, down: () => false };
  for (let i = 0; i < 60; i++) player.update(1 / 60, input, { yaw: 0 }, i / 60);
  const distance = player.position.length(); player.dispose(); return distance;
}

test('joystick dead zone, analog magnitude, and radial clamping', () => {
  assert.deepEqual(joystickAxes(1, 1, 40), { x: 0, y: 0 });
  const half = joystickAxes(0, -20, 40);
  assert.equal(half.x, 0); assert.ok(half.y > 0.3 && half.y < 0.5);
  const diagonal = joystickAxes(100, -100, 40);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-9);
});

test('analog movement preserves small deflections and limits diagonal speed', () => {
  const full = travel(0, 1), half = travel(0, 0.5), diagonal = travel(1, 1);
  assert.ok(Math.abs(half / full - 0.5) < 0.01);
  assert.ok(Math.abs(diagonal - full) < 0.01);
});

test('touch sensitivity is validated independently from mouse sensitivity', () => {
  const settings = sanitizeSettings({ touchSensitivity: 99, sensitivity: 0.5 });
  assert.equal(settings.touchSensitivity, 3); assert.equal(settings.sensitivity, 0.5);
  assert.equal(sanitizeSettings({ touchSensitivity: NaN }).touchSensitivity, 1);
});
