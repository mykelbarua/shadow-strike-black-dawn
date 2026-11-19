import test from 'node:test';
import assert from 'node:assert/strict';
import { CRASH_ITEMS, CRASH_STAGES, crashLoadout, insideTractionHazard, applyCrashInteraction } from '../src/world/UndergroundSurvival.js';

test('crash loadout restricts the primary until recovery and retains an emergency blade', () => {
  assert.deepEqual(crashLoadout(), ['vesper', 'talon']);
  assert.deepEqual(crashLoadout(true), ['kestrel', 'vesper', 'talon']);
});

test('crash interactions are single-use and recovery stage never regresses', () => {
  const state = { flags: {}, stage: 0 };
  assert.equal(applyCrashInteraction(state, 'emergency-hatch'), true);
  assert.equal(state.stage, 1);
  assert.equal(applyCrashInteraction(state, 'injured-soldier'), true);
  assert.equal(state.flags['security-event'], true);
  assert.equal(applyCrashInteraction(state, 'recovery-case'), true);
  assert.equal(state.stage, 2);
  assert.equal(applyCrashInteraction(state, 'recovery-case'), false);
  assert.equal(applyCrashInteraction(state, 'emergency-hatch'), false);
  assert.equal(state.stage, 2);
});

test('traction hazard has a safe side walkway and is disabled by its breaker', () => {
  assert.equal(insideTractionHazard({ x: 0, y: 0, z: -22 }, false), true);
  assert.equal(insideTractionHazard({ x: -5, y: 0, z: -22 }, false), false);
  assert.equal(insideTractionHazard({ x: 0, y: 3, z: -22 }, false), false);
  assert.equal(insideTractionHazard({ x: 0, y: 0, z: -22 }, true), false);
});

test('authored crash objectives and interactables have unique stable ids', () => {
  for (const collection of [CRASH_ITEMS, CRASH_STAGES]) assert.equal(new Set(collection.map(item => item.id)).size, collection.length);
});
