import test from 'node:test';
import assert from 'node:assert/strict';
import { commitSurvivor, SURVIVOR_CHOICES, handoffWeapon } from '../src/world/SurvivorShelter.js';
import { WEAPONS } from '../src/data/weapons.js';

test('survivor outcomes commit once and reject all later alternatives', () => {
  for (const id of SURVIVOR_CHOICES) {
    const choices = {};
    assert.equal(commitSurvivor(choices, id), true);
    for (const other of SURVIVOR_CHOICES) assert.equal(commitSurvivor(choices, other), false);
    assert.equal(Object.keys(choices).length, 1);
  }
});
test('weapon handoff removes only a carried primary and retains pistol and blade', () => {
  const states = WEAPONS.map(definition => ({ definition }));
  const ids = ['kestrel', 'vesper', 'talon'].map(id => WEAPONS.findIndex(weapon => weapon.id === id));
  assert.deepEqual(handoffWeapon(states, ids, 'kestrel'), ids.slice(1));
  assert.equal(handoffWeapon(states, ids, 'vesper'), null);
  assert.equal(handoffWeapon(states, ids, 'talon'), null);
  assert.equal(handoffWeapon(states, ids, 'hornet'), null);
});
