import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Enemy } from '../src/ai/Enemy.js';
import { NavigationSystem } from '../src/ai/NavigationSystem.js';
import { Player } from '../src/player/Player.js';

function fixture(blocked = false) {
  const scene = new THREE.Scene();
  const level = { spawn: { x: 0, z: 8 }, bounds: { minX: -12, maxX: 12, minZ: -12, maxZ: 12 }, coverPoints: [], colliders: blocked ? [{ minX: -4, maxX: 4, minY: 0, maxY: 4, minZ: 3, maxZ: 4 }] : [] };
  const enemy = new Enemy(scene, level, new NavigationSystem(level), { x: 0, z: 0, route: [{ x: 0, z: 0 }] }, 0);
  enemy.heading = Math.PI;
  const player = new Player(scene, level);
  const game = { onAlert() {}, enemyFire() {} };
  return { enemy, player, game };
}

test('walls prevent enemy detection even when the player is in its view cone', () => {
  const { enemy, player, game } = fixture(true);
  for (let i = 0; i < 180; i++) enemy.update(1 / 60, i / 60, player, game);
  assert.equal(enemy.detection, 0);
  assert.equal(enemy.alerted, false);
  enemy.dispose(); player.dispose();
});

test('visible player is detected gradually and an unseen player is eventually lost', () => {
  const { enemy, player, game } = fixture();
  enemy.update(1 / 60, 0, player, game);
  assert.ok(enemy.detection > 0 && enemy.detection < 1);
  for (let i = 0; i < 180; i++) enemy.update(1 / 60, i / 60, player, game);
  assert.equal(enemy.alerted, true);
  player.position.set(100, 0, 100);
  for (let i = 0; i < 650; i++) enemy.update(1 / 60, i / 60, player, game);
  assert.equal(enemy.alerted, false);
  assert.equal(enemy.state, 'patrol');
  enemy.dispose(); player.dispose();
});

test('sound investigation uses distance without requiring a y coordinate', () => {
  const { enemy, player } = fixture();
  enemy.hear({ x: 100, z: 100 }, 10); assert.equal(enemy.state, 'patrol');
  enemy.hear({ x: 3, z: 3 }, 10); assert.equal(enemy.state, 'investigating');
  assert.deepEqual(enemy.lastKnown, { x: 3, y: 0, z: 3 });
  enemy.dispose(); player.dispose();
});

test('armor absorbs part of damage and depleted armor leaves health exposed', () => {
  const { enemy, player } = fixture();
  player.takeDamage(20); assert.equal(player.armor, 61); assert.equal(player.health, 94);
  player.armor = 0; player.takeDamage(20); assert.equal(player.health, 74);
  player.takeDamage(1000); assert.equal(player.health, 0);
  enemy.dispose(); player.dispose();
});
