import test from 'node:test';
import assert from 'node:assert/strict';
import { NODES, disableNode, nodesComplete } from '../src/world/ContainmentBreach.js';
const orders = a => a.length < 2 ? [a] : a.flatMap((v,i) => orders(a.filter((_,j)=>i!==j)).map(tail=>[v,...tail]));
test('all six containment shutdown orders converge with idempotent nodes', () => {
  assert.equal(orders(NODES).length, 6);
  for (const order of orders(NODES)) {
    const flags = {};
    order.forEach((id,i) => { assert.equal(disableNode(flags,id),true); assert.equal(disableNode(flags,id),false); assert.equal(nodesComplete(flags),i===2); });
    assert.equal(disableNode(flags,'unknown'),false);
  }
});
