import test from 'node:test';
import assert from 'node:assert/strict';
import { C9_AREAS, discoverAreas, undergroundFloor } from '../src/world/UndergroundNavigation.js';

test('underground floor labels distinguish street, transfer, deck and tunnel', () => {
  assert.match(undergroundFloor({ y: 4, z: 32 }), /STREET/);
  assert.match(undergroundFloor({ y: 0, z: -50 }), /TRANSFER/);
  assert.match(undergroundFloor({ y: 3, z: -50 }), /MAINTENANCE/);
  assert.match(undergroundFloor({ y: -3, z: -90 }), /LOWER/);
});

test('discovery hides unseen and other-floor areas while retaining visited ids', () => {
  const known = new Set();
  const crash = discoverAreas(C9_AREAS, { x: 0, y: 0, z: -14 }, known);
  assert.ok(crash.some(area => area.id === 'c9-crash'));
  assert.ok(!crash.some(area => area.id === 'maintenance' || area.id === 'platform-zero'));
  const deck = discoverAreas(C9_AREAS, { x: 9.5, y: 3, z: -56 }, known);
  assert.deepEqual(deck.map(area => area.id), ['maintenance']);
  assert.ok(known.has('c9-crash'));
});
