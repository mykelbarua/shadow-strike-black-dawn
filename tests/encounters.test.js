import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EncounterManager } from '../src/ai/EncounterManager.js';
import { NavigationSystem } from '../src/ai/NavigationSystem.js';
import { ARCHETYPES, MAX_ACTIVE_ENEMIES, MAX_ACTIVE_GRENADES } from '../src/data/enemies.js';

function fixture(roster) {
  const scene = new THREE.Scene();
  const level = { spawn: { x: 0, z: 0 }, bounds: { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, colliders: [], coverPoints: [] };
  const game = {
    view: { scene }, level, navigation: new NavigationSystem(level),
    player: { position: new THREE.Vector3(0, 0, 0), crouched: false, sprinting: false, velocity: new THREE.Vector3(), health: 100 },
    time: 0, enemies: [], flow: { stage: 0 },
    audio: { tone() {}, noise() {}, alert() {}, hurt() {}, hit() {} },
    ui: { showToast() {}, damage() {}, hit() {} },
    effects: { flash() {}, showGrenade() {}, hideGrenade() {}, explosion() {}, impact() {} },
    enemyFire() {}, onAlert() {}, grenadeBlast() {},
  };
  return { game, encounters: new EncounterManager(game, roster) };
}
const rifle = (id, x, z, extra = {}) => ({ id, archetype: 'rifle', stage: 0, x, z, route: [{ x, z }], ...extra });

test('eliminated enemies topple backward and settle, never freeze mid-fall', () => {
  const roster = [rifle('f1', 0, -2), rifle('f2', 0, -6)];
  const { game, encounters } = fixture(roster);
  game.player.position.set(0, 0, -2);
  encounters.update(1 / 60);
  assert.ok(encounters.active.length >= 1, 'fixture activates its units');
  const [first, second] = encounters.units.map(unit => unit.enemy);
  first.damage(1000, { x: 0, z: 5 }, 'head');
  second.damage(1000, { x: 0, z: 5 }, 'head');
  // Both fall simultaneously; the budget may not freeze the topple early.
  for (let i = 0; i < 40; i++) encounters.update(1 / 60);
  assert.ok(first.model.rig.rotation.x > 1.4, `settled fall rotation ${first.model.rig.rotation.x.toFixed(2)}`);
  assert.ok(second.model.rig.rotation.x > 1.4, 'second corpse also settles');
  assert.ok(first.model.rig.position.y > -0.2, 'body rests on the ground, not sunk');
  assert.ok(first.model.legs[0].rotation.z > 0.2, 'limbs splay');
  assert.equal(first.model.group.visible, true, 'corpse stays visible');
  assert.equal(encounters.grenades.length, 0);
  // A restart clears the fallen pose.
  encounters.resetAll();
  assert.equal(first.model.rig.rotation.x, 0);
  assert.equal(first.model.legs[0].rotation.z, 0);
});

test('archetypes carry readable strengths and weaknesses', () => {
  assert.equal(ARCHETYPES.heavy.armor > 0 && ARCHETYPES.heavy.weakPoint > 1, true);
  assert.equal(ARCHETYPES.shield.frontalBlock > 0, true);
  assert.equal(ARCHETYPES.sniper.glint > 0, true);
  assert.equal(ARCHETYPES.commander.commandRadius > 12, true);
  assert.equal(ARCHETYPES.assault.grenades || ARCHETYPES.commander.grenades, true);
});

test('staged activation respects the active-enemy budget', () => {
  const roster = Array.from({ length: 14 }, (_, index) => rifle(`u${index}`, 0, -index * 2));
  const { game, encounters } = fixture(roster);
  game.player.position.set(0, 0, -2);
  encounters.update(1 / 60);
  assert.equal(encounters.active.length, MAX_ACTIVE_ENEMIES);
  assert.equal(game.enemies.length, MAX_ACTIVE_ENEMIES);
  assert.ok(game.enemies.every(enemy => enemy.model.group.visible));
  assert.ok(encounters.units.filter(unit => !unit.active).every(unit => !unit.enemy.model.group.visible));
});

test('stageClear tracks authored units and activation follows mission stage', () => {
  const roster = [rifle('a', 0, -2, { stage: 0 }), rifle('b', 0, -4, { stage: 1 })];
  const { game, encounters } = fixture(roster);
  assert.equal(encounters.stageClear(1), false);
  encounters.units[1].enemy.health = 0;
  assert.equal(encounters.stageClear(1), true);
  assert.equal(encounters.stageClear(0), false);
  encounters.units[1].enemy.health = 100;
  game.flow.stage = 1;
  game.player.position.set(0, 0, -2);
  encounters.update(1 / 60);
  assert.ok(encounters.active.some(unit => unit.id === 'b'), 'later-stage unit activates by stage');
});

test('shields block frontal body shots but not rear or headshots', () => {
  const shieldRoster = [{ id: 's', archetype: 'shield', stage: 0, x: 0, z: 0, route: [{ x: 0, z: 0 }] }];
  const { encounters } = fixture(shieldRoster);
  const shield = encounters.units[0].enemy;
  shield.heading = 0; // facing -z
  const front = { x: 0, z: -5 }, rear = { x: 0, z: 5 };
  shield.health = shield.maxHealth;
  shield.damage(40, front, 'torso');
  const afterFront = shield.health;
  shield.health = shield.maxHealth;
  shield.damage(40, rear, 'torso');
  const afterRear = shield.health;
  assert.ok(afterFront > afterRear, 'frontal fire is reduced');
  shield.health = shield.maxHealth;
  const beforeHead = shield.health;
  shield.damage(40, front, 'head');
  assert.equal(shield.health, beforeHead - 40, 'headshots bypass the shield');
});

test('heavies resist body shots and take bonus headshot damage', () => {
  const heavyRoster = [{ id: 'h', archetype: 'heavy', stage: 0, x: 0, z: 0, route: [{ x: 0, z: 0 }] }];
  const { encounters } = fixture(heavyRoster);
  const heavy = encounters.units[0].enemy;
  heavy.damage(40, { x: 0, z: 5 }, 'torso');
  assert.ok(heavy.health > heavy.maxHealth - 40, 'body shots are reduced by armor');
  const afterBody = heavy.health;
  heavy.damage(40, { x: 0, z: 5 }, 'head');
  assert.ok(heavy.maxHealth - heavy.health > heavy.maxHealth - afterBody, 'headshots are the weakness');
});

test('grenade throws are limited by cooldown and active count', () => {
  const roster = [
    { id: 'g1', archetype: 'commander', stage: 0, x: 0, z: 0, route: [{ x: 0, z: 0 }] },
    { id: 'g2', archetype: 'commander', stage: 0, x: 2, z: 0, route: [{ x: 2, z: 0 }] },
    { id: 'g3', archetype: 'commander', stage: 0, x: 4, z: 0, route: [{ x: 4, z: 0 }] },
  ];
  const { game, encounters } = fixture(roster);
  const [first, second, third] = encounters.units.map(unit => unit.enemy);
  encounters.throwGrenade(first, { x: 1, y: 0, z: 1 });
  encounters.throwGrenade(second, { x: 1, y: 0, z: 1 });
  assert.equal(encounters.grenades.length, 2);
  encounters.throwGrenade(third, { x: 1, y: 0, z: 1 });
  assert.equal(encounters.grenades.length, MAX_ACTIVE_GRENADES, 'third grenade exceeds the cap');
  encounters.update(1.2);
  assert.equal(encounters.grenades.length, 0, 'grenades detonate and clear');
  encounters.throwGrenade(first, { x: 1, y: 0, z: 1 });
  assert.equal(encounters.grenades.length, 0, 'cooldown blocks an immediate re-throw');
});

test('roster snapshots restore by stable id', () => {
  const roster = [rifle('a', 0, -2), rifle('b', 0, -4)];
  const { game, encounters } = fixture(roster);
  encounters.units[0].enemy.health = 40;
  encounters.units[0].enemy.position.set(5, 0, 6);
  const snapshot = encounters.snapshot();
  encounters.resetAll();
  assert.equal(encounters.units[0].enemy.health, 100);
  encounters.restore(snapshot);
  assert.equal(encounters.units[0].enemy.health, 40);
  assert.equal(encounters.units[0].enemy.position.x, 5);
  assert.equal(encounters.units[1].enemy.health, 100);
});

test('restore rebuilds active roster and clears transient combat independently of runtime state', () => {
  const { game, encounters } = fixture([rifle('a', 0, -2), rifle('b', 0, -4)]);
  encounters.activate(encounters.units[0]);
  const snapshot = encounters.snapshot();
  encounters.deactivate(encounters.units[0]); encounters.activate(encounters.units[1]);
  encounters.units[0].enemy.stunRemaining = 8;
  encounters.grenades.push({ index: 0 });
  encounters.restore(snapshot);
  assert.deepEqual(encounters.active.map(unit => unit.id), ['a']);
  assert.deepEqual(game.enemies, [encounters.units[0].enemy]);
  assert.equal(encounters.units[0].enemy.stunRemaining, 0);
  assert.equal(encounters.grenades.length, 0);
  assert.equal(encounters.units[1].enemy.model.group.visible, false);
});
