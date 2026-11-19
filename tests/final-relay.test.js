import test from 'node:test';
import assert from 'node:assert/strict';
import { RELAY_OPTIONS, commitRelay, relayOutcome } from '../src/world/FinalRelay.js';
test('each relay outcome commits one canonical carryover and rejects replacement',()=>{
  for(const option of RELAY_OPTIONS){
    const choices=commitRelay({'route-blue':true},option.id);
    assert.equal(relayOutcome(choices).id,option.id);assert.ok(choices[option.carry]&&choices['iron-harbor-ready']);
    for(const other of RELAY_OPTIONS)assert.equal(commitRelay(choices,other.id),null);
    assert.ok(choices['route-blue']);
  }
});
