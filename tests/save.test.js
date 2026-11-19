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
function versionOne() {
  const landing = snapshot();
  landing.stage = 7;
  landing.weapons.push({ id: 'vesper', ammo: 3, reserve: 21, modeIndex: 1 });
  landing.flags.generatorDisabled = false;
  landing.evidence.push('landing-recording');
  const district = snapshot('broken-district');
  district.stage = 6;
  district.elapsed = 113.75;
  district.player = { x: 41, y: -2, z: -87, health: 33, armor: 0, stamina: 64 };
  district.weapons = [{ id: 'vesper', ammo: 0, reserve: 47, modeIndex: 2 }];
  district.flags = { tramRestored: true, cacheOpened: false };
  district.evidence = ['district-recording'];
  district.pickups = ['district-ammo', 'district-armor'];
  district.alarm = true;
  return { version: 1, missions: {
    'silent-landing': { completed: true, bestTime: 98.25, difficulty: 'hard',
      loadout: ['vesper', 'kestrel'], unlocks: ['vesper', 'kestrel', 'legacy-rifle'],
      evidence: ['landing-intel', 'shared-intel'], checkpoint: landing },
    'broken-district': { completed: false, bestTime: null, difficulty: 'easy',
      loadout: ['vesper'], unlocks: ['vesper', 'district-rifle'],
      evidence: ['district-intel'], checkpoint: district },
  } };
}

test('missing saves initialize independent defaults and leave settings alone', () => {
  const local = storage({ 'shadow-strike.settings.v1': '{"mute":true}' });
  const save = new SaveManager(local);
  assert.equal(save.storageAvailable, true);
  assert.equal(save.value.version, SAVE_VERSION);
  assert.deepEqual(Object.keys(save.value.missions), MISSION_IDS);
  assert.equal(SAVE_KEY, 'shadow-strike.progress.v1');
  assert.equal(SAVE_VERSION, 2);
  assert.deepEqual(MISSION_IDS, ['silent-landing', 'broken-district', 'underground-signal']);
  for (const id of MISSION_IDS) {
    assert.deepEqual(save.value.missions[id], { completed: false, bestTime: null,
      difficulty: 'normal', loadout: ['kestrel', 'vesper'], unlocks: ['kestrel', 'vesper'],
      evidence: [], choices: {}, optional: {}, score: 0, checkpoint: null });
  }
  assert.notStrictEqual(save.value.missions['silent-landing'].choices, save.value.missions['broken-district'].choices);
  assert.notStrictEqual(save.value.missions['silent-landing'].optional, save.default.missions['silent-landing'].optional);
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
    '{"version":1,"missions":{"silent-landing":{"completed":"yes"}}}',
    '{"version":2,"missions":{"silent-landing":{"completed":"yes"}}}']) {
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

test('version zero and versionless known shapes migrate and persist version two', () => {
  for (const version of [0, undefined]) {
    const legacy = { missions: { 'silent-landing': { completed: true, bestTime: 19, evidence: ['intel'] } } };
    if (version !== undefined) legacy.version = version;
    const raw = JSON.stringify(legacy);
    const local = storage({ [SAVE_KEY]: raw });
    const save = new SaveManager(local);
    assert.equal(save.value.version, 2);
    assert.equal(save.value.missions['silent-landing'].completed, true);
    assert.equal(save.value.missions['silent-landing'].bestTime, 19);
    assert.deepEqual(save.value.missions['silent-landing'].loadout, ['kestrel', 'vesper']);
    assert.equal(save.value.missions['broken-district'].completed, false);
    assert.deepEqual(save.value.missions['underground-signal'].choices, {});
    assert.deepEqual(JSON.parse(local.getItem(SAVE_KEY)), save.value);
    assert.equal(local.getItem(`${SAVE_KEY}.backup`), raw);
  }
});

test('rich version one migration preserves both old missions and settings with additive defaults', () => {
  const legacy = versionOne();
  const raw = `${JSON.stringify(legacy, null, 2)}\n`;
  const settings = '{"mute":true,"sensitivity":0.37,"difficulty":"hard"}';
  const local = storage({ [SAVE_KEY]: raw, 'shadow-strike.settings.v1': settings });
  const writes = [];
  const setItem = local.setItem;
  local.setItem = (key, value) => { writes.push([key, value]); setItem(key, value); };
  const save = new SaveManager(local);
  assert.equal(save.storageAvailable, true);
  assert.equal(save.value.version, 2);
  for (const id of ['silent-landing', 'broken-district']) {
    assert.deepEqual(save.value.missions[id], { ...legacy.missions[id], choices: {}, optional: {}, score: 0,
      checkpoint: { ...legacy.missions[id].checkpoint, version: 2, equipment: [], battery: 100 } });
  }
  assert.deepEqual(save.value.missions['underground-signal'], save.default.missions['underground-signal']);
  assert.deepEqual(writes.map(([key]) => key), [`${SAVE_KEY}.backup`, SAVE_KEY]);
  assert.equal(writes[0][1], raw);
  assert.equal(local.getItem(`${SAVE_KEY}.backup`), raw);
  assert.equal(local.getItem('shadow-strike.settings.v1'), settings);
  assert.deepEqual(JSON.parse(local.getItem(SAVE_KEY)), save.value);
  const imported = new SaveManager(storage());
  assert.deepEqual(imported.importJSON(raw), save.value);
  const reloaded = new SaveManager(local);
  assert.deepEqual(reloaded.value, save.value);
  assert.equal(writes.length, 2);
  assert.equal(local.getItem(`${SAVE_KEY}.backup`), raw);
});

test('failed migration backup or persistence retains valid migrated in-memory progress', () => {
  const raw = JSON.stringify(versionOne());
  const expected = new SaveManager(storage()).importJSON(raw);
  for (const failedKey of [`${SAVE_KEY}.backup`, SAVE_KEY]) {
    const local = storage({ [SAVE_KEY]: raw, 'shadow-strike.settings.v1': 'unchanged' });
    const writes = [];
    const setItem = local.setItem;
    local.setItem = (key, value) => {
      writes.push(key);
      if (key === failedKey) throw new Error('quota');
      setItem(key, value);
    };
    const save = new SaveManager(local);
    assert.equal(save.storageAvailable, false);
    assert.deepEqual(save.value, expected);
    assert.deepEqual(JSON.parse(save.exportJSON()), expected);
    assert.equal(local.getItem(SAVE_KEY), raw);
    assert.equal(local.getItem('shadow-strike.settings.v1'), 'unchanged');
    assert.deepEqual(writes, failedKey === SAVE_KEY ? [`${SAVE_KEY}.backup`, SAVE_KEY] : [`${SAVE_KEY}.backup`]);
    assert.equal(local.getItem(`${SAVE_KEY}.backup`), failedKey === SAVE_KEY ? raw : null);
    save.setMission('underground-signal', { difficulty: 'story' });
    assert.equal(save.mission('underground-signal').difficulty, 'story');
    assert.equal(local.getItem(SAVE_KEY), raw, 'starting a mission must not overwrite an unbacked save');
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
    [s => { s.stage = 18; }, /stage/],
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
    [s => { s.version = 3; }, /version/],
    [s => { s.missionId = 'broken-district'; }, /missionId/],
    [s => { s.injected = true; }, /unknown field/],
    [s => { delete s.player.armor; }, /armor/],
  ];
  for (const version of [1, 2]) {
    for (const [mutate, error] of invalid) {
      const input = snapshot(); input.version = version; mutate(input);
      assert.throws(() => save.setCheckpoint('silent-landing', input), error);
      assert.equal(save.exportJSON(), before);
      assert.equal(local.getItem(SAVE_KEY), before);
    }
  }
  const boundary = snapshot();
  boundary.version = SAVE_VERSION;
  boundary.stage = 7; boundary.player.health = 10000;
  boundary.weapons[0].ammo = 10000; boundary.weapons[0].reserve = 0;
  boundary.enemies = Array.from({ length: 256 }, (_, index) => ({ ...boundary.enemies[0], id: `guard-${index}` }));
  assert.doesNotThrow(() => save.setCheckpoint('silent-landing', boundary));
});

test('checkpoint versions one and two normalize additive defaults and preserve supplied equipment and battery', () => {
  for (const version of [1, 2]) {
    const local = storage();
    const save = new SaveManager(local);
    const input = snapshot('underground-signal');
    input.version = version;
    const result = save.setCheckpoint('underground-signal', input);
    assert.deepEqual(result.checkpoint, { ...input, version: 2, equipment: [], battery: 100 });
    assert.equal('equipment' in input, false);
    assert.equal('battery' in input, false);
    for (const battery of [0, 42.5, 100]) {
      const equipped = { ...input, equipment: ['flashlight', 'scanner'], battery };
      save.setCheckpoint('underground-signal', equipped);
      equipped.equipment.push('caller-mutation');
      assert.deepEqual(save.mission('underground-signal').checkpoint.equipment, ['flashlight', 'scanner']);
      assert.equal(save.mission('underground-signal').checkpoint.battery, battery);
      assert.equal(save.mission('underground-signal').checkpoint.version, 2);
      assert.deepEqual(new SaveManager(local).value, save.value);
    }
  }
});

test('checkpoint stage caps are mission-specific for both versions and updates are atomic', () => {
  for (const id of MISSION_IDS) {
    const cap = id === 'underground-signal' ? 17 : 7;
    for (const version of [1, 2]) {
      const local = storage();
      const save = new SaveManager(local);
      for (const stage of [0, cap]) {
        save.setCheckpoint(id, { ...snapshot(id), version, stage });
        assert.equal(save.mission(id).checkpoint.stage, stage);
        assert.equal(save.mission(id).checkpoint.version, 2);
      }
      const before = save.exportJSON();
      for (const stage of [-1, 0.5, cap + 1, 18, '7', Infinity, NaN]) {
        assert.throws(() => save.setCheckpoint(id, { ...snapshot(id), version, stage }), /stage/);
        assert.throws(() => save.setMission(id, { completed: true, checkpoint: { ...snapshot(id), version, stage } }), /stage/);
        assert.equal(save.exportJSON(), before);
        assert.equal(local.getItem(SAVE_KEY), before);
      }
    }
  }
});

test('checkpoint equipment and battery reject supplied invalid values for both versions', () => {
  const local = storage();
  const save = new SaveManager(local);
  save.setCheckpoint('silent-landing', snapshot());
  const before = save.exportJSON();
  const invalid = {
    equipment: [undefined, null, false, 0, '', {}, [''], ['x'.repeat(129)], Array(257).fill('scanner'), Array(1)],
    battery: [undefined, null, false, '', '100', [], {}, -1, 100.01, NaN, Infinity, -Infinity],
  };
  for (const version of [1, 2]) {
    for (const [field, values] of Object.entries(invalid)) {
      for (const value of values) {
        assert.throws(() => save.setCheckpoint('silent-landing', { ...snapshot(), version, [field]: value }),
          new RegExp(field));
        assert.equal(save.exportJSON(), before);
        assert.equal(local.getItem(SAVE_KEY), before);
      }
    }
  }
});

test('invalid checkpoints are rejected in older stored saves and imports without partial updates', () => {
  const validV2 = new SaveManager(storage()).importJSON(JSON.stringify(versionOne()));
  const invalid = [
    [s => { s.weapons[0].ammo = -1; }, /ammo/],
    [s => { s.weapons[0].reserve = 1.5; }, /reserve/],
    [s => { s.player.health = '80'; }, /health/],
    [s => { s.stage = 8; }, /stage/],
    [s => { s.stage = -1; }, /stage/],
    [s => { s.battery = null; }, /battery/],
    [s => { s.battery = 101; }, /battery/],
    [s => { s.equipment = false; }, /equipment/],
    [s => { s.flags.gateOpen = 'yes'; }, /flags.gateOpen/],
    [s => { s.missionId = 'silent-landing'; }, /missionId/],
    [s => { s.version = 3; }, /version/],
    [s => { s.injected = true; }, /unknown field/],
    [s => { delete s.player.armor; }, /armor/],
  ];
  const local = storage({ 'shadow-strike.settings.v1': 'unchanged' });
  const save = new SaveManager(local);
  save.complete('underground-signal', 51, ['current-intel']);
  const before = save.exportJSON();
  for (const version of [undefined, 0, 1, 2]) {
    for (const checkpointVersion of [1, 2]) {
      for (const [mutate, error] of invalid) {
        const value = version === 2 ? clone(validV2) : versionOne();
        if (version === undefined) delete value.version;
        else value.version = version;
        value.missions['broken-district'].checkpoint.version = checkpointVersion;
        mutate(value.missions['broken-district'].checkpoint);
        const raw = JSON.stringify(value);
        assert.throws(() => save.importJSON(raw), error);
        assert.equal(save.exportJSON(), before);
        assert.equal(local.getItem(SAVE_KEY), before);
        assert.equal(local.getItem(`${SAVE_KEY}.backup`), null);
        assert.equal(local.getItem('shadow-strike.settings.v1'), 'unchanged');
        const stored = storage({ [SAVE_KEY]: raw, 'shadow-strike.settings.v1': 'unchanged' });
        const recovered = new SaveManager(stored);
        assert.deepEqual(recovered.value, recovered.default);
        assert.equal(stored.getItem(`${SAVE_KEY}.backup`), raw);
        assert.deepEqual(JSON.parse(stored.getItem(SAVE_KEY)), recovered.default);
        assert.equal(stored.getItem('shadow-strike.settings.v1'), 'unchanged');
      }
    }
  }
});

test('safe versioned export/import round trips and returns detached data', () => {
  const source = new SaveManager(storage());
  source.complete('broken-district', 42, ['district-intel']);
  source.setCheckpoint('silent-landing', snapshot());
  const patch = { choices: { spareGuard: true, disableRelay: false }, optional: { supplyCache: true }, score: 1250 };
  source.setMission('underground-signal', patch);
  patch.choices.spareGuard = false;
  patch.optional.supplyCache = false;
  assert.deepEqual(source.mission('underground-signal').choices, { spareGuard: true, disableRelay: false });
  assert.deepEqual(source.mission('underground-signal').optional, { supplyCache: true });
  assert.equal(source.mission('underground-signal').score, 1250);
  source.setCheckpoint('underground-signal', { ...snapshot('underground-signal'), version: 2,
    stage: 17, equipment: ['scanner'], battery: 0 });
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
    JSON.stringify({ version: 1, missions: { unknown: {} } }),
    JSON.stringify({ version: 2, missions: { unknown: {} } }), ' '.repeat(1024 * 1024 + 1),
    JSON.stringify({ version: 0, missions: { 'silent-landing': { completed: 'true' } } }),
    JSON.stringify({ version: 2, missions: { 'silent-landing': { completed: true } } })];
  for (const mutate of [
    v => { v.missions['silent-landing'].completed = 'yes'; },
    v => { v.missions['silent-landing'].bestTime = -1; },
    v => { v.missions['silent-landing'].loadout = ['x'.repeat(129)]; },
    v => { v.missions['silent-landing'].evidence = Array(257).fill('intel'); },
    v => { v.missions['silent-landing'].checkpoint = snapshot('broken-district'); },
    v => { v.missions['silent-landing'].checkpoint = snapshot(); v.missions['silent-landing'].checkpoint.weapons[0].ammo = -1; },
    v => { v.missions['silent-landing'].unknown = true; },
    v => { v.missions['silent-landing'].choices = { spareGuard: 'yes' }; },
    v => { v.missions['silent-landing'].optional = []; },
    v => { v.missions['silent-landing'].optional = { cache: 1 }; },
    v => { v.missions['silent-landing'].choices = Object.fromEntries(Array.from({ length: 257 }, (_, i) => [`choice${i}`, true])); },
    v => { v.missions['silent-landing'].score = -1; },
    v => { v.missions['silent-landing'].score = '10'; },
    v => { delete v.missions['silent-landing'].choices; },
    v => { delete v.missions['silent-landing'].optional; },
    v => { delete v.missions['silent-landing'].score; },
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
