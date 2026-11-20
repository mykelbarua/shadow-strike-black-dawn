import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEAPONS, WeaponState, AMMO_TYPES } from '../src/data/weapons.js';
import { WeaponManager } from '../src/combat/WeaponManager.js';

test('every weapon defines complete, valid ballistics data', () => {
  assert.equal(WEAPONS.length, 12);
  const ids = new Set();
  for (const weapon of WEAPONS) {
    assert.ok(!ids.has(weapon.id), 'unique id'); ids.add(weapon.id);
    assert.ok(weapon.name && weapon.category && weapon.kind);
    assert.ok(AMMO_TYPES.includes(weapon.ammoType) || weapon.ammoType === 'none');
    assert.ok(weapon.damage > 0 && weapon.headshot >= 1);
    assert.ok(weapon.fireRate > 0 && weapon.magazineSize >= 0 && weapon.reserve >= 0);
    assert.ok(weapon.reserveLimit >= weapon.reserve);
    assert.ok(weapon.reloadDuration >= 0 && weapon.range > 0 && weapon.falloffSpan > 0);
    assert.ok(weapon.falloffFloor > 0 && weapon.falloffFloor <= 1);
    assert.ok(weapon.recoil > 0 && weapon.aimSpread <= weapon.spread);
    assert.ok(weapon.melee || weapon.moveSpread > 0, 'guns define moving accuracy');
    assert.ok(weapon.movementPenalty >= 0 && weapon.movementPenalty < 0.5);
    assert.ok(weapon.soundRadius > 0 && weapon.fireModes.length > 0);
  }
  for (const type of AMMO_TYPES) assert.ok(WEAPONS.some(weapon => weapon.ammoType === type), `ammo ${type} used`);
  assert.ok(WEAPONS.some(weapon => weapon.melee));
});

function makeManager(loadout = ['kestrel', 'vesper']) {
  const game = {
    player: { model: { setWeapon() {}, recoil: 0 } },
    mission: { id: 'test' },
    saves: { value: { missions: { test: { loadout } } } },
    enemies: [],
    level: { colliders: [] },
    view: { camera: { position: new THREE.Vector3(0, 1.6, 0) } },
    camera: { forward: new THREE.Vector3(0, 0, -1), right: new THREE.Vector3(1, 0, 0), kick() {} },
    ui: { showToast() {}, hit() {} },
    audio: { shot() {}, hit() {}, tone() {}, empty() {} },
    effects: { tracer() {}, flash() {}, shell() {}, impact() {} },
  };
  return { game, manager: new WeaponManager(game) };
}

test('new firearms conserve ammunition through firing, cooldown and reload', () => {
  for (const id of ['atlas', 'cyclone', 'rapier']) {
    const state = new WeaponState(WEAPONS.find(weapon => weapon.id === id));
    const total = state.ammo + state.reserve;
    assert.equal(state.fire(), true); assert.equal(state.fire(), false);
    state.update(1); assert.equal(state.fire(), true);
    assert.equal(state.reload(), true); state.update(4);
    assert.equal(state.ammo, state.definition.magazineSize);
    assert.equal(state.ammo + state.reserve, total - 2);
    state.cycleMode(); assert.equal(state.mode, 'SEMI');
  }
});

test('melee weapons ignore ammunition and respect cooldowns', () => {
  const blade = new WeaponState(WEAPONS.find(weapon => weapon.melee));
  assert.equal(blade.ammo, 0);
  assert.equal(blade.fire(), true);
  assert.equal(blade.fire(), false, 'cooldown blocks the next swing');
  assert.equal(blade.ammo, 0);
  assert.equal(blade.reload(), false);
});

test('shotgun shells reload pump-action magazines from limited shells', () => {
  const shotgun = new WeaponState(WEAPONS.find(weapon => weapon.pellets));
  shotgun.ammo = 1; shotgun.reserve = 3;
  assert.equal(shotgun.fire(), true); assert.equal(shotgun.ammo, 0);
  shotgun.reload(); shotgun.update(4);
  assert.equal(shotgun.ammo, 3, 'fills from the 3 remaining shells'); assert.equal(shotgun.reserve, 0);
});

test('loadout equips saved weapons and always carries a melee fallback', () => {
  const { manager: mgr } = makeManager(['kestrel']);
  assert.deepEqual(mgr.equipped.map(index => mgr.states[index].definition.id), ['kestrel', 'talon']);
});

test('cycling and typed resupply respect equipped order and reserve limits', () => {
  const { manager: mgr } = makeManager(['kestrel', 'hornet', 'vesper']);
  assert.equal(mgr.equipped.length, 4, 'blade appended');
  assert.equal(mgr.current.definition.id, 'kestrel');
  let cyclePressed = false;
  mgr.game.input = {
    consumeAction: action => action === 'cycleWeapon' && cyclePressed ? (cyclePressed = false, true) : false,
    consume: () => false, wheel: 0, fire: false,
  };
  const cycle = () => mgr.current.definition.id;
  cyclePressed = true; mgr.update(0.016); assert.equal(cycle(), 'hornet');
  cyclePressed = true; mgr.update(0.016); assert.equal(cycle(), 'vesper');
  cyclePressed = true; mgr.update(0.016); assert.equal(cycle(), 'talon');
  cyclePressed = true; mgr.update(0.016); assert.equal(cycle(), 'kestrel', 'cycles back to the first weapon');
  mgr.update(0.016); assert.equal(cycle(), 'kestrel', 'no repeat cycling without a new press');
  const breacher = mgr.states.find(state => state.definition.id === 'breacher');
  breacher.reserve = 10;
  assert.equal(mgr.resupply('shell', 50), 0, 'uncarried guns do not absorb pickups');
  mgr.equipped.push(mgr.states.indexOf(breacher));
  const absorbed = mgr.resupply('shell', 100);
  assert.equal(absorbed, breacher.definition.reserveLimit - 10, 'shotgun shells fill to its limit only');
  assert.equal(breacher.reserve, breacher.definition.reserveLimit);
  assert.equal(mgr.states.find(state => state.definition.id === 'kestrel').reserve, 225, 'rifle untouched by shells');
});
