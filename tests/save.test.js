import test from 'node:test';
import assert from 'node:assert/strict';
import { SaveManager, SAVE_KEY, SAVE_VERSION, MISSION_IDS } from '../src/core/SaveManager.js';

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { values, getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)) };
}
function snapshot(id = 'silent-landing') {
  return { version: 1, missionId: id, stage: 2, elapsed: 24.5,
    player: { x: -12, y: 1, z: 3, health: 80, armor: 40, stamina: 95 },
    weapons: [{ id: 'kestrel', ammo: 17, reserve: 90, modeIndex: 0 }],
    enemies: [{ id: 'guard-1', x: 3, y: 0, z: -5, health: 50, state: 'patrol', group: 'yard', active: true }],
    flags: { gateOpen: true }, evidence: ['intel-1'], pickups: ['ammo-1'], alarm: false };
}
const clone = value => JSON.parse(JSON.stringify(value));

test('missing saves initialize independent defaults and leave settings alone', () => {
  const local = storage({ 'shadow-strike.settings.v1': '{"mute":true}' });
  const save = new SaveManager(local);
  assert.equal(save.storageAvailable, true);
  assert.equal(save.value.version, SAVE_VERSION);
  assert.deepEqual(Object.keys(save.value.missions), MISSION_IDS);
  assert.deepEqual(save.value.missions['silent-landing'], { completed: false, bestTime: null,
    difficulty: 'normal', loadout: ['kestrel', 'vesper'], unlocks: ['kestrel', 'vesper'], evidence: [], checkpoint: null });
  save.setMission('silent-landing', { difficulty: 'hard', loadout: ['vesper'], arbitrary: 'discard', completed: 'yes' });
  assert.equal(save.value.missions['silent-landing'].difficulty, 'hard');
  assert.equal(save.value.missions['silent-landing'].completed, false);
  assert.equal('arbitrary' in save.value.missions['silent-landing'], false);
  assert.equal(save.value.missions['broken-district'].difficulty, 'normal');
  assert.deepEqual(save.default.missions['silent-landing'].loadout, ['kestrel', 'vesper']);
  assert.equal(local.getItem('shadow-strike.settings.v1'), '{"mute":true}');
  assert.deepEqual(new SaveManager(local).value, save.value);
});

test('corrupt, future, and malformed stored saves are backed up byte for byte', () => {
  for (const raw of ['{broken', 'null', '[]', '{"version":99,"missions":{}}',
    '{"version":1,"missions":{"silent-landing":{"completed":"yes"}}}']) {
    const local = storage({ [SAVE_KEY]: raw });
    const save = new SaveManager(local);
    assert.deepEqual(save.value, save.default);
    assert.equal(local.getItem(`${SAVE_KEY}.backup`), raw);
    assert.deepEqual(JSON.parse(local.getItem(SAVE_KEY)), save.default);
  }
});

test('unavailable, blocked, and full storage retain usable in-memory progress', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  for (const local of [null, {}, blocked, { getItem: () => null, setItem() { throw new Error('quota'); } }]) {
    const save = new SaveManager(local);
    save.complete('broken-district', 12);
    assert.equal(save.storageAvailable, false);
    assert.equal(save.value.missions['broken-district'].completed, true);
    assert.equal(save.value.missions['silent-landing'].completed, false);
    assert.doesNotThrow(() => save.exportJSON());
  }
  const full = { getItem: () => 'bad JSON', setItem() { throw new Error('quota'); } };
  const recovered = new SaveManager(full);
  assert.equal(recovered.storageAvailable, false);
  assert.deepEqual(recovered.value, recovered.default);
});

test('default constructor handles a throwing localStorage getter', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied'); } });
    const save = new SaveManager();
    assert.equal(save.storageAvailable, false);
    assert.deepEqual(save.value, save.default);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('version zero and versionless known shapes migrate and persist version one', () => {
  for (const version of [0, undefined]) {
    const legacy = { missions: { 'silent-landing': { completed: true, bestTime: 19, evidence: ['intel'] } } };
    if (version !== undefined) legacy.version = version;
    const local = storage({ [SAVE_KEY]: JSON.stringify(legacy) });
    const save = new SaveManager(local);
    assert.equal(save.value.version, 1);
    assert.equal(save.value.missions['silent-landing'].completed, true);
    assert.equal(save.value.missions['silent-landing'].bestTime, 19);
    assert.deepEqual(save.value.missions['silent-landing'].loadout, ['kestrel', 'vesper']);
    assert.equal(save.value.missions['broken-district'].completed, false);
    assert.deepEqual(JSON.parse(local.getItem(SAVE_KEY)), save.value);
    assert.equal(local.getItem(`${SAVE_KEY}.backup`), null);
  }
});

test('completion affects only its target, keeps the fastest time, and merges evidence', () => {
  const save = new SaveManager(storage());
  save.setCheckpoint('silent-landing', snapshot());
  const other = clone(save.value.missions['broken-district']);
  save.complete('silent-landing', 50, ['intel-1']);
  save.complete('silent-landing', 80, ['intel-2', 'intel-1']);
  assert.equal(save.value.missions['silent-landing'].bestTime, 50);
  assert.equal(save.value.missions['silent-landing'].checkpoint, null);
  assert.deepEqual(save.value.missions['silent-landing'].evidence, ['intel-1', 'intel-2']);
  assert.deepEqual(save.value.missions['broken-district'], other);
  save.complete('silent-landing', 30);
  assert.equal(save.value.missions['silent-landing'].bestTime, 30);
  const before = save.exportJSON();
  for (const time of [-1, NaN, Infinity, '10']) assert.throws(() => save.complete('broken-district', time), /elapsed/);
  assert.throws(() => save.complete('unknown', 10), /unknown mission/);
  assert.throws(() => save.setMission('__proto__', { completed: false }), /unknown mission/);
  assert.throws(() => save.setCheckpoint('unknown', null), /unknown mission/);
  assert.equal(save.exportJSON(), before);
});

test('checkpoints persist structured copies without retaining caller references', () => {
  const local = storage();
  const save = new SaveManager(local);
  const input = snapshot();
  const result = save.setCheckpoint('silent-landing', input);
  input.player.health = 0;
  input.weapons[0].ammo = 0;
  input.flags.gateOpen = false;
  result.checkpoint.enemies[0].health = 0;
  assert.equal(save.value.missions['silent-landing'].checkpoint.player.health, 80);
  assert.equal(save.value.missions['silent-landing'].checkpoint.weapons[0].ammo, 17);
  assert.equal(save.value.missions['silent-landing'].checkpoint.flags.gateOpen, true);
  assert.equal(new SaveManager(local).value.missions['silent-landing'].checkpoint.enemies[0].health, 50);
  const patch = { loadout: ['vesper'], evidence: ['intel'] };
  save.setMission('broken-district', patch);
  patch.loadout.push('other');
  assert.deepEqual(save.value.missions['broken-district'].loadout, ['vesper']);
  save.setCheckpoint('silent-landing', null);
  assert.equal(save.value.missions['silent-landing'].checkpoint, null);
});

test('checkpoint validation rejects invalid ammo, numbers, identifiers, fields, and oversized collections atomically', () => {
  const local = storage();
  const save = new SaveManager(local);
  save.setCheckpoint('silent-landing', snapshot());
  const before = save.exportJSON();
  const invalid = [
    [s => { s.weapons[0].ammo = -1; }, /ammo/],
    [s => { s.weapons[0].ammo = 1.5; }, /ammo/],
    [s => { s.weapons[0].reserve = 10001; }, /reserve/],
    [s => { s.weapons[0].ammo = Infinity; }, /ammo/],
    [s => { s.weapons[0].modeIndex = -1; }, /modeIndex/],
    [s => { s.player.health = NaN; }, /health/],
    [s => { s.player.stamina = 10001; }, /stamina/],
    [s => { s.player.x = Infinity; }, /player.x/],
    [s => { s.stage = 8; }, /stage/],
    [s => { s.stage = 0.5; }, /stage/],
    [s => { s.elapsed = -1; }, /elapsed/],
    [s => { s.flags.gateOpen = 1; }, /flags.gateOpen/],
    [s => { s.alarm = 'false'; }, /alarm/],
    [s => { s.enemies[0].id = 'a'.repeat(129); }, /id/],
    [s => { s.enemies[0].active = 0; }, /active/],
    [s => { s.enemies = Array(257).fill(s.enemies[0]); }, /enemies/],
    [s => { s.weapons = Array(257).fill(s.weapons[0]); }, /weapons/],
    [s => { s.flags = Object.fromEntries(Array.from({ length: 257 }, (_, i) => [`flag${i}`, true])); }, /flags/],
    [s => { s.evidence = Array(257).fill('intel'); }, /evidence/],
    [s => { s.pickups = ['']; }, /pickups/],
    [s => { s.version = 2; }, /version/],
    [s => { s.missionId = 'broken-district'; }, /missionId/],
    [s => { s.injected = true; }, /unknown field/],
    [s => { delete s.player.armor; }, /armor/],
  ];
  for (const [mutate, error] of invalid) {
    const input = snapshot(); mutate(input);
    assert.throws(() => save.setCheckpoint('silent-landing', input), error);
    assert.equal(save.exportJSON(), before);
    assert.equal(local.getItem(SAVE_KEY), before);
  }
  const boundary = snapshot();
  boundary.stage = 7; boundary.player.health = 10000;
  boundary.weapons[0].ammo = 10000; boundary.weapons[0].reserve = 0;
  boundary.enemies = Array.from({ length: 256 }, (_, index) => ({ ...boundary.enemies[0], id: `guard-${index}` }));
  assert.doesNotThrow(() => save.setCheckpoint('silent-landing', boundary));
});

test('safe versioned export/import round trips and returns detached data', () => {
  const source = new SaveManager(storage());
  source.complete('broken-district', 42, ['district-intel']);
  source.setCheckpoint('silent-landing', snapshot());
  const targetStorage = storage({ 'shadow-strike.settings.v1': 'untouched' });
  const target = new SaveManager(targetStorage);
  const imported = target.importJSON(source.exportJSON());
  assert.deepEqual(target.value, source.value);
  imported.missions['silent-landing'].checkpoint.player.health = 0;
  assert.equal(target.value.missions['silent-landing'].checkpoint.player.health, 80);
  assert.equal(targetStorage.getItem('shadow-strike.settings.v1'), 'untouched');
  assert.deepEqual(new SaveManager(targetStorage).value, target.value);
});

test('import rejects invalid schemas and oversized text without changing memory or storage', () => {
  const local = storage();
  const save = new SaveManager(local);
  save.complete('silent-landing', 22);
  const before = save.exportJSON();
  const malformed = [null, '', '{', 'null', '[]', '{}', JSON.stringify({ version: 99, missions: {} }),
    JSON.stringify({ version: 1, missions: { unknown: {} } }), ' '.repeat(1024 * 1024 + 1),
    JSON.stringify({ version: 0, missions: { 'silent-landing': { completed: 'true' } } })];
  for (const mutate of [
    v => { v.missions['silent-landing'].completed = 'yes'; },
    v => { v.missions['silent-landing'].bestTime = -1; },
    v => { v.missions['silent-landing'].loadout = ['x'.repeat(129)]; },
    v => { v.missions['silent-landing'].evidence = Array(257).fill('intel'); },
    v => { v.missions['silent-landing'].checkpoint = snapshot('broken-district'); },
    v => { v.missions['silent-landing'].checkpoint = snapshot(); v.missions['silent-landing'].checkpoint.weapons[0].ammo = -1; },
    v => { v.missions['silent-landing'].unknown = true; },
    v => { delete v.missions['silent-landing'].difficulty; },
  ]) {
    const value = JSON.parse(before); mutate(value); malformed.push(JSON.stringify(value));
  }
  for (const text of malformed) {
    assert.throws(() => save.importJSON(text), Error);
    assert.equal(save.exportJSON(), before);
    assert.equal(local.getItem(SAVE_KEY), before);
    assert.equal(local.getItem(`${SAVE_KEY}.backup`), null);
  }
  assert.throws(() => save.importJSON('"' + 'é'.repeat(600000) + '"'), /1 MB/);
  assert.equal(save.exportJSON(), before);
});

test('legacy import restores missing supported missions and never introduces a lock field', () => {
  const save = new SaveManager(storage());
  save.importJSON(JSON.stringify({ version: 0, missions: { retired: { locked: true }, 'silent-landing': { completed: true } } }));
  assert.deepEqual(Object.keys(save.value.missions), MISSION_IDS);
  assert.deepEqual(save.value.missions['broken-district'], save.default.missions['broken-district']);
  save.setMission('broken-district', { locked: true, available: false });
  assert.equal('locked' in save.value.missions['broken-district'], false);
  assert.equal('available' in save.value.missions['broken-district'], false);
});
