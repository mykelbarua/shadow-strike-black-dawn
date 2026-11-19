import test from 'node:test';
import assert from 'node:assert/strict';
import { TacticalGear, GEAR } from '../src/world/TacticalGear.js';

test('gear codecs bound capacity and cooldowns and discard malformed tokens', () => {
  const gear = new TacticalGear({ equipment: [] }); gear.stock();
  const tokens = gear.encode(); const restored = new TacticalGear({ equipment: [] }); restored.restore([...tokens, 'gear/emp/999', 'cooldown/stun/-4', 'gear/other/3']);
  assert.equal(restored.charges.emp, GEAR.emp.capacity);
  assert.equal(restored.cooldowns.stun, 0);
  assert.equal(restored.charges.other, undefined);
});
test('invalid gear targets do not consume charges and cooldown blocks repeats', () => {
  const flow = { equipment: [], game: { ui: { showToast() {} } } };
  const gear = new TacticalGear(flow); gear.stock(); gear.target = () => false;
  assert.equal(gear.use('emp'), false); assert.equal(gear.charges.emp, 2);
  gear.target = () => true;
  assert.equal(gear.use('jammer'), true); assert.equal(gear.charges.jammer, 1);
  assert.equal(gear.use('jammer'), false); assert.equal(gear.charges.jammer, 1);
});
