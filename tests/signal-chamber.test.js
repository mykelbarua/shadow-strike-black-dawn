import test from 'node:test';
import assert from 'node:assert/strict';
import { FRAGMENTS, collectFragment } from '../src/world/SignalChamber.js';
import { sanitizeSettings } from '../src/core/SettingsManager.js';
test('five optional memories collect once and reject unknown identifiers', () => {
  const evidence = [];
  for (const item of FRAGMENTS) { assert.equal(collectFragment(evidence, item.id), true); assert.equal(collectFragment(evidence, item.id), false); }
  assert.equal(evidence.length, 5); assert.equal(collectFragment(evidence, 'unknown'), false);
});
test('subtitle scale validates and bounds accessibility preference', () => {
  assert.equal(sanitizeSettings({ subtitleScale: 9 }).subtitleScale, 1.6);
  assert.equal(sanitizeSettings({ subtitleScale: NaN }).subtitleScale, 1);
});
