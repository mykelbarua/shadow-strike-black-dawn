import test from 'node:test';
import assert from 'node:assert/strict';
import { KadeState } from '../src/world/WardenKade.js';
test('Kade rejects shielded hits and needs the correct environmental phase', () => {
  const kade = new KadeState();
  assert.equal(kade.damage(100), false); assert.equal(kade.health,300);
  assert.equal(kade.counter(1),false);
  for(let phase=0;phase<3;phase++) {
    assert.equal(kade.counter(phase),true);
    assert.equal(kade.health,250-phase*100);
    assert.equal(kade.counter(phase),true);
    assert.equal(kade.health,200-phase*100);
  }
  assert.equal(kade.finished,true); assert.equal(kade.counter(2),false);
});
test('weapon damage cannot skip Kade phase objectives', () => {
  const kade=new KadeState();kade.counter(0);kade.damage(10000);
  assert.equal(kade.phase,1);assert.equal(kade.health,200);assert.equal(kade.exposed,false);
  kade.damage(10000);assert.equal(kade.health,200);
});
