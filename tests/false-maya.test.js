import test from 'node:test';
import assert from 'node:assert/strict';
import { FALSE_MAYA_BEATS, recordRevelation } from '../src/world/FalseMaya.js';
import { MissionSequence } from '../src/world/MissionSequence.js';
test('False Maya natural and skip record identical critical information once', () => {
  const results = [];
  for (const skip of [false,true]) {
    const flags = {}; let count = 0;
    const sequence = new MissionSequence(FALSE_MAYA_BEATS,()=>{},()=>{},()=>{if(recordRevelation(flags)) count++;});
    if(skip)sequence.skip();else sequence.update(30);
    sequence.skip(); assert.equal(count,1); results.push(flags);
  }
  assert.deepEqual(results[0],results[1]);
  assert.ok(results[0]['maya-live-interruption'] && results[0]['boss-unlocked']);
});
