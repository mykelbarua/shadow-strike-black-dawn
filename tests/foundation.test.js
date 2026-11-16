import test from 'node:test';
import assert from 'node:assert/strict';
import { rayBox, hasLineOfSight, moveCapsule, floorHeight } from '../src/world/Collision.js';
import { sanitizeSettings, DEFAULT_SETTINGS } from '../src/core/SettingsManager.js';

const wall = { minX: -1, maxX: 1, minY: 0, maxY: 3, minZ: -4, maxZ: -3 };

test('a wall blocks rays and sight but not a parallel ray outside its bounds', () => {
  assert.equal(rayBox({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, wall), 3);
  assert.equal(rayBox({ x: 2, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, wall), Infinity);
  assert.equal(hasLineOfSight({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -10 }, [wall]), false);
  assert.equal(hasLineOfSight({ x: 0, y: 4, z: 0 }, { x: 0, y: 4, z: -10 }, [wall]), true);
});

test('movement cannot tunnel through walls even across a large step', () => {
  const position = { x: 0, y: 0, z: 0 };
  moveCapsule(position, 0, -12, 0.3, 1.8, [wall]);
  assert.ok(position.z > -2.71);
  moveCapsule(position, 3, 0, 0.3, 1.8, [wall]);
  assert.ok(position.x > 2.9);
});

test('jumping above low cover permits crossing and landing on it', () => {
  const cover = { ...wall, maxY: 0.9 };
  const position = { x: 0, y: 1.2, z: -2 };
  moveCapsule(position, 0, -1.5, 0.3, 1.8, [cover]);
  assert.equal(position.z, -3.5);
  assert.equal(floorHeight(position, 0.3, 1.2, 0.8, [cover]), 0.9);
});

test('corrupt and legacy settings recover safely and numeric values are bounded', () => {
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings('invalid'), DEFAULT_SETTINGS);
  const settings = sanitizeSettings({ quality: 'ultra', fov: 999, sensitivity: -1, music: NaN, mute: 'yes', unknown: true });
  assert.equal(settings.quality, 'medium');
  assert.equal(settings.fov, 90);
  assert.equal(settings.sensitivity, 0.2);
  assert.equal(settings.music, DEFAULT_SETTINGS.music);
  assert.equal(settings.mute, false);
  assert.equal('unknown' in settings, false);
});
