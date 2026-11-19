export const SAVE_KEY = 'shadow-strike.progress.v1';
export const SAVE_VERSION = 2;
export const MISSION_IDS = Object.freeze(['silent-landing', 'broken-district', 'underground-signal']);
const BACKUP_KEY = `${SAVE_KEY}.backup`;
const MAX_ITEMS = 256;
const MAX_ID = 128;
const MAX_IMPORT_BYTES = 1024 * 1024;
const copy = value => JSON.parse(JSON.stringify(value));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const fail = (path, reason) => { throw new Error(`${path}: ${reason}`); };
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

function missionDefault() {
  return { completed: false, bestTime: null, difficulty: 'normal', loadout: ['kestrel', 'vesper'],
    unlocks: ['kestrel', 'vesper'], evidence: [], choices: {}, optional: {}, score: 0, checkpoint: null };
}
function defaults() {
  return { version: SAVE_VERSION, missions: Object.fromEntries(MISSION_IDS.map(id => [id, missionDefault()])) };
}
function keys(value, allowed, path) {
  if (!object(value)) fail(path, 'expected an object');
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${path}.${key}`, 'unknown field');
}
function identifier(value, path) {
  if (typeof value !== 'string' || !value.trim() || value.length > MAX_ID) {
    fail(path, `expected a nonempty string of at most ${MAX_ID} characters`);
  }
  return value;
}
function number(value, path, min = 0, max = 10000, integer = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max
    || (integer && !Number.isInteger(value))) {
    fail(path, `expected a finite ${integer ? 'integer' : 'number'} between ${min} and ${max}`);
  }
  return value;
}
function boolean(value, path) {
  if (typeof value !== 'boolean') fail(path, 'expected a boolean');
  return value;
}
function list(value, path, validate) {
  if (!Array.isArray(value) || value.length > MAX_ITEMS) fail(path, `expected an array with at most ${MAX_ITEMS} entries`);
  // Array.from also validates holes in arrays supplied directly by callers.
  return Array.from(value, (item, index) => validate(item, `${path}[${index}]`));
}
const ids = (value, path) => list(value, path, identifier);
const time = (value, path) => number(value, path, 0, Number.MAX_SAFE_INTEGER);
const position = (value, path) => number(value, path, -100000, 100000);

function checkpoint(value, missionId, path = 'checkpoint') {
  if (value === null) return null;
  keys(value, ['version', 'missionId', 'stage', 'elapsed', 'player', 'weapons', 'enemies', 'flags', 'evidence', 'pickups', 'alarm', 'equipment', 'battery'], path);
  if (![1, SAVE_VERSION].includes(value.version)) fail(`${path}.version`, 'invalid checkpoint version');
  if (value.missionId !== missionId) fail(`${path}.missionId`, `expected ${missionId}`);
  keys(value.player, ['x', 'y', 'z', 'health', 'armor', 'stamina'], `${path}.player`);
  const player = {};
  for (const key of ['x', 'y', 'z']) player[key] = position(value.player[key], `${path}.player.${key}`);
  for (const key of ['health', 'armor', 'stamina']) player[key] = number(value.player[key], `${path}.player.${key}`);
  const weapons = list(value.weapons, `${path}.weapons`, (weapon, at) => {
    keys(weapon, ['id', 'ammo', 'reserve', 'modeIndex'], at);
    return { id: identifier(weapon.id, `${at}.id`), ammo: number(weapon.ammo, `${at}.ammo`, 0, 10000, true),
      reserve: number(weapon.reserve, `${at}.reserve`, 0, 10000, true), modeIndex: number(weapon.modeIndex, `${at}.modeIndex`, 0, 255, true) };
  });
  const enemies = list(value.enemies, `${path}.enemies`, (enemy, at) => {
    keys(enemy, ['id', 'x', 'y', 'z', 'health', 'state', 'group', 'active'], at);
    return { id: identifier(enemy.id, `${at}.id`), x: position(enemy.x, `${at}.x`),
      y: position(enemy.y, `${at}.y`), z: position(enemy.z, `${at}.z`), health: number(enemy.health, `${at}.health`),
      state: identifier(enemy.state, `${at}.state`), group: identifier(enemy.group, `${at}.group`), active: boolean(enemy.active, `${at}.active`) };
  });
  if (!object(value.flags) || Object.keys(value.flags).length > MAX_ITEMS) fail(`${path}.flags`, 'expected an object with at most 256 flags');
  const flags = Object.fromEntries(Object.entries(value.flags).map(([key, flag]) => [identifier(key, `${path}.flags key`), boolean(flag, `${path}.flags.${key}`)]));
  const maxStage = missionId === 'underground-signal' ? 17 : 7;
  return { version: SAVE_VERSION, missionId, stage: number(value.stage, `${path}.stage`, 0, maxStage, true),
    elapsed: time(value.elapsed, `${path}.elapsed`), player, weapons, enemies, flags,
    evidence: ids(value.evidence, `${path}.evidence`), pickups: ids(value.pickups, `${path}.pickups`), alarm: boolean(value.alarm, `${path}.alarm`),
    equipment: ids(own(value, 'equipment') ? value.equipment : [], `${path}.equipment`),
    battery: number(own(value, 'battery') ? value.battery : 100, `${path}.battery`, 0, 100) };
}

const MISSION_FIELDS = ['completed', 'bestTime', 'difficulty', 'loadout', 'unlocks', 'evidence', 'choices', 'optional', 'score', 'checkpoint'];
function missionField(key, value, id, path) {
  switch (key) {
    case 'completed': return boolean(value, path);
    case 'bestTime': return value === null ? null : time(value, path);
    case 'difficulty': return identifier(value, path);
    case 'loadout': case 'unlocks': case 'evidence': return ids(value, path);
    case 'choices': case 'optional':
      if (!object(value) || Object.keys(value).length > MAX_ITEMS) fail(path, 'expected a bounded object');
      return Object.fromEntries(Object.entries(value).map(([choice, selected]) => [identifier(choice, `${path}.${choice}`), boolean(selected, `${path}.${choice}`)]));
    case 'score': return number(value, path, 0, Number.MAX_SAFE_INTEGER);
    case 'checkpoint': return checkpoint(value, id, path);
  }
}
function progress(value) {
  keys(value, ['version', 'missions'], 'progress');
  const legacy = !own(value, 'version') || value.version === 0;
  if (!legacy && ![1, SAVE_VERSION].includes(value.version)) fail('progress.version', `unsupported version ${String(value.version)}`);
  if (!object(value.missions)) fail('progress.missions', 'expected an object');
  const result = defaults();
  for (const [id, saved] of Object.entries(value.missions)) {
    // Old saves may contain retired missions; they cannot change either supported mission.
    if (!MISSION_IDS.includes(id)) {
      if (!legacy) fail(`progress.missions.${id}`, 'unknown mission');
      continue;
    }
    const path = `progress.missions.${id}`;
    const allowed = value.version === 1
      ? MISSION_FIELDS.filter(field => !['choices', 'optional', 'score'].includes(field))
      : MISSION_FIELDS;
    keys(saved, allowed, path);
    for (const key of MISSION_FIELDS) {
      if (own(saved, key)) {
        result.missions[id][key] = missionField(key, saved[key], id, `${path}.${key}`);
      } else if (!legacy && (value.version === SAVE_VERSION || !['choices', 'optional', 'score'].includes(key))) {
        fail(`${path}.${key}`, 'missing required field');
      }
    }
  }
  return result;
}

export class SaveManager {
  constructor(storage = undefined) {
    this.default = defaults();
    this.value = defaults();
    this.storageAvailable = true;
    // Accessing localStorage itself can throw in private or sandboxed contexts.
    try { this.storage = storage === undefined ? globalThis.localStorage : storage; }
    catch { this.storage = null; }
    if (!this.storage || typeof this.storage.getItem !== 'function' || typeof this.storage.setItem !== 'function') {
      this.storageAvailable = false;
      return;
    }
    let raw;
    try { raw = this.storage.getItem(SAVE_KEY); }
    catch { this.storageAvailable = false; return; }
    if (raw === null || raw === undefined) return;
    try {
      if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES) fail('progress', 'save exceeds 1 MB');
      const parsed = JSON.parse(raw);
      this.value = progress(parsed);
      if (parsed.version === SAVE_VERSION) return;
    } catch {
      this.value = defaults();
    }
    // Back up the exact original before replacing migrated or corrupt saves.
    // A failed write must not discard validated progress or overwrite its source.
    try { this.storage.setItem(BACKUP_KEY, raw); }
    catch { this.storageAvailable = false; return; }
    this.persist();
  }

  persist() {
    if (!this.storage || !this.storageAvailable) { this.storageAvailable = false; return; }
    try { this.storage.setItem(SAVE_KEY, JSON.stringify(this.value)); }
    catch { this.storageAvailable = false; }
  }

  mission(id) {
    if (!MISSION_IDS.includes(id)) fail('missionId', `unknown mission ${String(id)}`);
    return this.value.missions[id];
  }

  setMission(id, patch) {
    const current = this.mission(id);
    if (!object(patch)) fail('patch', 'expected an object');
    const next = copy(current);
    for (const key of MISSION_FIELDS) {
      if (!own(patch, key)) continue;
      if (key === 'checkpoint') next[key] = checkpoint(patch[key], id);
      else {
        // General progress updates tolerate invalid fields while retaining valid state.
        try { next[key] = missionField(key, patch[key], id, `patch.${key}`); } catch { /* retain previous value */ }
      }
    }
    this.value.missions[id] = next;
    this.persist();
    return copy(next);
  }

  setCheckpoint(id, snapshot) {
    const current = this.mission(id);
    const validated = checkpoint(snapshot, id);
    this.value.missions[id] = { ...current, checkpoint: validated };
    this.persist();
    return copy(this.value.missions[id]);
  }

  complete(id, elapsed, evidence = []) {
    const current = this.mission(id);
    const duration = time(elapsed, 'elapsed');
    const collected = ids(evidence, 'evidence');
    const combined = ids([...new Set([...current.evidence, ...collected])], 'evidence');
    this.value.missions[id] = { ...current, completed: true,
      bestTime: current.bestTime === null ? duration : Math.min(current.bestTime, duration),
      evidence: combined, checkpoint: null };
    this.persist();
    return copy(this.value.missions[id]);
  }

  exportJSON() {
    return JSON.stringify(progress(this.value));
  }

  importJSON(text) {
    if (typeof text !== 'string') fail('import', 'expected JSON text');
    if (text.length > MAX_IMPORT_BYTES || new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) fail('import', 'exceeds 1 MB limit');
    let parsed;
    try { parsed = JSON.parse(text); }
    catch { fail('import', 'invalid JSON'); }
    const validated = progress(parsed);
    this.value = validated;
    this.persist();
    return copy(this.value);
  }
}
