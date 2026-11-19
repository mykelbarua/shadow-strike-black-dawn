import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseTunnel, gasActive, inEchoGas, ECHO_ITEMS } from '../src/world/EchoTunnels.js';

test('tunnel route commitment is exclusive and idempotent', () => {
  for (const id of ['route-blue', 'route-maintenance']) {
    const flags = {};
    assert.equal(chooseTunnel(flags, id), true);
    assert.equal(chooseTunnel(flags, id), false);
    assert.equal(chooseTunnel(flags, id === 'route-blue' ? 'route-maintenance' : 'route-blue'), false);
    assert.equal(Object.keys(flags).length, 1);
  }
});
test('gas cycles with a clear walkway and excludes upper floors', () => {
  assert.equal(gasActive(1), true); assert.equal(gasActive(4), false);
  assert.equal(inEchoGas({ x: 4, y: -3, z: -107 }, 1), true);
  assert.equal(inEchoGas({ x: 9, y: -3, z: -107 }, 1), false);
  assert.equal(inEchoGas({ x: 4, y: 0, z: -107 }, 1), false);
  assert.equal(inEchoGas({ x: 4, y: -3, z: -107 }, 4), false);
});
test('tunnel supplies, evidence and junction have stable unique ids', () => {
  assert.equal(new Set(ECHO_ITEMS.map(item => item.id)).size, ECHO_ITEMS.length);
});
