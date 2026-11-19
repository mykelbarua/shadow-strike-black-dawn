import test from 'node:test';
import assert from 'node:assert/strict';
import { PLATFORM_ITEMS, PLATFORM_ROSTER } from '../src/world/PlatformZero.js';

test('Platform Zero authors eight stable units including operator and elevation', () => {
  assert.equal(PLATFORM_ROSTER.length, 8);
  assert.equal(new Set(PLATFORM_ROSTER.map(unit => unit.id)).size, 8);
  assert.ok(PLATFORM_ROSTER.some(unit => unit.archetype === 'operator'));
  assert.ok(PLATFORM_ROSTER.some(unit => unit.y === 3));
  assert.ok(PLATFORM_ROSTER.every(unit => unit.stage === 3 && unit.section === 'platform'));
});

test('Platform Zero controls and exit have distinct stable persistence ids', () => {
  assert.equal(new Set(PLATFORM_ITEMS.map(item => item.id)).size, PLATFORM_ITEMS.length);
  assert.ok(PLATFORM_ITEMS.some(item => item.type === 'recording'));
  assert.ok(PLATFORM_ITEMS.some(item => item.type === 'platform-exit'));
});
