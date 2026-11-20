import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, WeaponState } from '../src/data/weapons.js';
import { FIELD_GUNS, FIELD_SUPPLIES, recoveredLoadout, refillCache } from '../src/world/FieldSupplies.js';
import { handoffWeapon } from '../src/world/SurvivorShelter.js';
import { WeaponManager } from '../src/combat/WeaponManager.js';
import { UndergroundFlow } from '../src/world/UndergroundFlow.js';

function fixture() {
  const flow = Object.create(UndergroundFlow.prototype);
  flow.flags = {};
  const game = { mission: { id: 'underground-signal' }, player: { armor: 20, model: { setWeapon() {} } },
    saves: { mission: () => ({ choices: {} }) }, ui: { showToast() {} } };
  game.weapons = { states: WEAPONS.map(definition => new WeaponState(definition)),
    equipped: ['vesper', 'talon'].map(id => WEAPONS.findIndex(weapon => weapon.id === id)), slot: 0,
    get current() { return this.states[this.equipped[this.slot]]; }, resupply: WeaponManager.prototype.resupply };
  flow.game = game;
  return flow;
}

test('three additional firearms preserve all original registry positions and distinct roles', () => {
  assert.deepEqual(WEAPONS.slice(0, 9).map(weapon => weapon.id), ['kestrel', 'vesper', 'hornet', 'breacher', 'longbow', 'vigil', 'anvil', 'warden', 'talon']);
  assert.deepEqual(WEAPONS.slice(9).map(weapon => weapon.id), ['atlas', 'cyclone', 'rapier']);
  assert.equal(WEAPONS.find(weapon => weapon.id === 'atlas').fireModes[0], 'BURST');
  assert.ok(WEAPONS.find(weapon => weapon.id === 'cyclone').pellets > 1);
  assert.equal(WEAPONS.find(weapon => weapon.id === 'rapier').category, 'Pistol');
});

test('field gun recovery enforces two primary slots and one sidearm; restored ids retain actual inventory', () => {
  const flow = fixture();
  flow.recoverGun('kestrel', { ammo: 30, reserve: 120 });
  for (const item of FIELD_GUNS) assert.equal(flow.recoverGun(item.weaponId), true);
  const carried = flow.game.weapons.equipped.map(index => WEAPONS[index]);
  assert.equal(carried.filter(weapon => weapon.category === 'Pistol').length, 1);
  assert.equal(carried.filter(weapon => !weapon.melee && weapon.category !== 'Pistol').length, 2);
  assert.ok(carried.some(weapon => weapon.id === 'rapier'));
  assert.ok(carried.some(weapon => weapon.id === 'cyclone'));
  assert.ok(carried.some(weapon => weapon.id === 'talon'));
  assert.deepEqual(recoveredLoadout(flow.flags), carried.map(weapon => weapon.id));
  assert.equal(handoffWeapon(flow.game.weapons.states, flow.game.weapons.equipped, 'rapier'), null);
});

test('supplies fill carried ammunition only and are useful again after spending rounds', () => {
  const flow = fixture(), weapons = flow.game.weapons;
  for (const index of weapons.equipped) weapons.states[index].reserve = WEAPONS[index].reserveLimit;
  assert.equal(refillCache(weapons, FIELD_SUPPLIES['silent-landing'][0].ammunition), 0);
  weapons.current.reserve -= 20;
  assert.equal(refillCache(weapons, FIELD_SUPPLIES['silent-landing'][0].ammunition), 20);
  assert.equal(weapons.states.find(state => state.definition.id === 'atlas').reserve, 216);
});

test('legacy underground checkpoints retain original loadout and committed handoffs', () => {
  assert.deepEqual(recoveredLoadout({ 'recovery-case': true, 'maintenance-cache': true }, { 'given-kestrel': true }), ['hornet', 'vesper', 'talon']);
  const flow = fixture();
  flow.game.saves.mission = () => ({ choices: { 'given-atlas': true } });
  assert.equal(flow.recoverGun('atlas'), false);
});
