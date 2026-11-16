import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, WeaponState } from '../src/data/weapons.js';
import { NavigationSystem } from '../src/ai/NavigationSystem.js';

test('shots consume finite ammunition and respect cooldown', () => {
  const weapon = new WeaponState(WEAPONS[0]);
  assert.equal(weapon.fire(), true); assert.equal(weapon.ammo, 29);
  assert.equal(weapon.fire(), false);
  weapon.update(0.2); assert.equal(weapon.fire(), true);
});

test('reload waits for duration, conserves ammunition, and uses remaining reserves', () => {
  const weapon = new WeaponState(WEAPONS[0]); weapon.ammo = 3; weapon.reserve = 5;
  assert.equal(weapon.reload(), true); assert.equal(weapon.fire(), false);
  weapon.update(1); assert.equal(weapon.ammo, 3);
  weapon.update(2); assert.equal(weapon.ammo, 8); assert.equal(weapon.reserve, 0);
  assert.equal(weapon.reload(), false);
});

test('empty reload takes longer and fire modes cycle only through supported modes', () => {
  const rifle = new WeaponState(WEAPONS[0]); rifle.ammo = 0; rifle.reload();
  assert.equal(rifle.reloadDuration, WEAPONS[0].emptyReloadDuration);
  rifle.cycleMode(); assert.equal(rifle.mode, 'SEMI');
  rifle.cycleMode(); assert.equal(rifle.mode, 'BURST');
  rifle.cycleMode(); assert.equal(rifle.mode, 'AUTO');
  const pistol = new WeaponState(WEAPONS[1]); pistol.cycleMode(); assert.equal(pistol.mode, 'SEMI');
});

test('navigation routes around a solid wall through a valid gap', () => {
  const wall = { minX: -1, maxX: 1, minY: 0, maxY: 3, minZ: -3, maxZ: 3 };
  const navigation = new NavigationSystem({ bounds: { minX: -9, maxX: 9, minZ: -9, maxZ: 9 }, colliders: [wall] });
  const path = navigation.findPath({ x: -6, z: 0 }, { x: 6, z: 0 });
  assert.ok(path.length > 5);
  assert.ok(path.some(point => Math.abs(point.z) > 3));
  assert.ok(path.at(-1).x > 5);
});
