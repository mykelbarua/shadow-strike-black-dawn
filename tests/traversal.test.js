import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceHeight, floorHeight, ceilingHeight } from '../src/world/Collision.js';
import { NavigationSystem } from '../src/ai/NavigationSystem.js';
const surfaces = [
  { minX: -4, maxX: 4, minZ: 0, maxZ: 12, ramp: { axis: 'z', start: 0, end: 12, from: -3, to: 0 } },
  { minX: -4, maxX: 4, minZ: -10, maxZ: 0, y: -3 },
];
test('explicit surfaces support a negative tunnel and leave holes empty', () => {
  const level = { walkSurfaces: surfaces };
  assert.equal(surfaceHeight(level, 0, -5, -3), -3);
  assert.equal(surfaceHeight(level, 20, 0, 0), -Infinity);
  assert.equal(surfaceHeight(level, 0, 6, -1.4), -1.5);
  assert.equal(floorHeight({ x: 0, y: -3.1, z: -5 }, .3, -2.9, -3.1, [], level), -3);
});
test('floor landings do not snap onto roofs above the player and ceilings stop ascent', () => {
  const level = { walkSurfaces: [{ minX: -4, maxX: 4, minZ: -4, maxZ: 4, y: 4 }] };
  assert.equal(floorHeight({ x: 0, z: 0 }, .3, 3.7, 3.6, [], level), -Infinity);
  assert.equal(ceilingHeight({ x: 0, z: 0 }, .3, 1.8, 2, 2.5, [], level), 4);
});
test('layered paths follow ramp height and reject disconnected roofs', () => {
  const level = { bounds: { minX: -5, maxX: 5, minZ: -10, maxZ: 13 }, colliders: [], walkSurfaces: [...surfaces, { minX: -4, maxX: 4, minZ: -10, maxZ: 0, y: 8 }] };
  const nav = new NavigationSystem(level);
  const path = nav.findPath({ x: 0, y: 0, z: 11 }, { x: 0, y: -3, z: -8 });
  assert.ok(path.length > 5); assert.ok(path.some(point => point.y < -2.9));
  assert.equal(nav.findPath({ x: 0, y: 0, z: 11 }, { x: 0, y: 8, z: -8 }).length, 0);
});
