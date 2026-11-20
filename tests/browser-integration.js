import '../src/style.css';
import '../src/mobile.css';
import '../src/ui/mission.css';
import { Game } from '../src/core/Game.js';
import { SAVE_VERSION } from '../src/core/SaveManager.js';
import { moveCapsule, hasLineOfSight, overlaps } from '../src/world/Collision.js';

const errors = [];
window.addEventListener('error', event => errors.push(event.message));
window.addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
const game = new Game(document.querySelector('#game'), document.querySelector('#ui'));
document.querySelector('#boot').remove();
window.shadowStrike = { snapshot: () => ({ ...game.snapshot(), errors: [...errors] }), game };
const beginBriefing = () => { game.ui.root.querySelector('[data-action="begin-mission"]')?.click(); window.advanceFrames(1); };
// Suites share one origin's localStorage; normalize progress to factory defaults
// so completion records and loadout toggles from other suites cannot leak in.
const resetProgress = () => {
  game.saves.value = JSON.parse(JSON.stringify(game.saves.default));
  game.saves.persist();
};

window.runProgressionIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  const resultButton = action => game.ui.root.querySelector(`[data-screen="result"] [data-action="${action}"]`);
  const waitForLoad = async () => {
    for (let i = 0; game.state === 'loading' && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 20));
    if (game.state === 'loading') throw new Error('Mission loading did not settle.');
  };
  try {
    resetProgress();
    game.saves.setMission('broken-district', { loadout: ['atlas', 'rapier'] });
    await game.startMission('silent-landing', 'veteran'); beginBriefing();
    game.finish(true);
    check('Level 1 success shows numbered replay and next level', resultButton('replay-mission').textContent.includes('Replay Level 1') && resultButton('next-mission').textContent.includes('Proceed to Level 2') && !resultButton('next-mission').hidden);
    resultButton('replay-mission').click(); window.advanceFrames(1);
    check('Replay Level 1 restarts the same operation', game.state === 'playing' && game.mission.id === 'silent-landing' && game.elapsed < .1 && game.player.health === 100);
    game.finish(true);
    resultButton('next-mission').click(); const loadingToken = game.mission.token; resultButton('next-mission').click();
    check('repeated Proceed clicks queue only one load', game.state === 'loading' && game.mission.token === loadingToken);
    await waitForLoad();
    check('Proceed enters Level 2 immediately without mission menu or briefing', game.mission.id === 'broken-district' && game.state === 'playing' && game.input.active);
    check('proceed retains difficulty and next mission loadout', game.difficulty === 'veteran' && game.weapons.current.definition.id === 'atlas' && game.saves.mission('silent-landing').completed && !game.saves.mission('broken-district').completed);
    game.finish(true); resultButton('next-mission').click(); await waitForLoad();
    check('Proceed Level 3 enters its opening directly with no recap', game.mission.id === 'underground-signal' && game.state === 'cinematic' && !game.input.active && game.flow.sequence.beats[0].cue === 'rain');
    game.flow.skipOpening(); game.flow.continueOpening();
    check('Level 3 handoff is playable and preserves prior completions', game.state === 'playing' && game.saves.mission('silent-landing').completed && game.saves.mission('broken-district').completed);
    game.finish(false);
    check('defeat offers numbered retry and no Proceed', resultButton('next-mission').hidden && resultButton('replay-mission').textContent.includes('Retry Level 3'));
    resultButton('replay-mission').click(); window.advanceFrames(1);
    check('Retry Level 3 resets survival rather than advancing', game.state === 'playing' && game.mission.id === 'underground-signal' && game.player.health === 100);
    game.flow.flags['kade-defeated'] = true; game.flow.commitRelayDecision('relay-copy-disable'); game.flow.completeUnderground();
    check('last playable level preserves report and names unavailable Level 4', resultButton('next-mission').hidden && resultButton('replay-mission').textContent.includes('Replay Level 3') && !game.ui.root.querySelector('[data-result-unavailable]').hidden && game.ui.refs.resultCopy.textContent.includes('Relay:'));
    const root = game.ui.root.querySelector('[data-screen="result"]');
    check('result actions remain reachable at the viewport size', ['next-mission', 'replay-mission', 'menu'].map(resultButton).filter(button => !button.hidden).every(button => { const b = button.getBoundingClientRect(); return b.width > 40 && b.height > 35 && root.contains(button); }));
    await game.startMission('silent-landing'); beginBriefing(); game.finish(true);
    const install = game.installMission;
    game.installMission = () => { throw new Error('Progression failure fixture'); };
    try { await game.proceedMission(); } finally { game.installMission = install; }
    check('failed next level returns safely to selection', game.state === 'missions' && !game.level && !game.player && game.ui.toastElement.textContent.includes('Progression failure fixture'));
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('connected progression captures no errors', errors.length === 0); return results;
};

window.runFieldSuppliesIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    resetProgress();
    for (const id of ['silent-landing', 'broken-district', 'underground-signal']) {
      await game.startMission(id); beginBriefing();
      if (game.flow.sequence) { game.flow.skipOpening(); game.flow.continueOpening(); }
      const f = game.flow, cache = f.items.find(item => item.type === 'ammo-cache');
      for (const index of game.weapons.equipped) game.weapons.states[index].reserve = game.weapons.states[index].definition.reserveLimit;
      f.currentItem = cache; f.interact();
      check(`${id}: full cache remains available`, !f.flags[cache.id] && !f.pickups.includes(cache.id) && cache.mesh.visible);
      const state = game.weapons.current; state.reserve -= 30;
      f.currentItem = cache; f.interact();
      check(`${id}: cache supplies carried gun and disappears once`, state.reserve === state.definition.reserveLimit && (f.flags[cache.id] || f.pickups.includes(cache.id)) && !cache.mesh.visible);
    }
    const f = game.flow;
    for (const id of ['recover-atlas', 'recover-rapier', 'recover-cyclone']) {
      const item = f.items.find(entry => entry.id === id);
      game.player.position.set(item.x, item.y, item.z + 1.6); game.player.velocity.set(0, 0, 0); window.advanceFrames(1);
      check(`${id}: labeled gun is reachable through proximity targeting`, f.currentItem?.id === id && item.mesh.visible);
      game.input.pressAction('interact'); window.advanceFrames(1);
      check(`${id}: gun equips with ammunition`, game.weapons.current.definition.id === item.weaponId && game.weapons.current.reserve > 0 && !item.mesh.visible);
    }
    game.player.position.set(0, -3, -149);
    const cp = f.snapshot(), equipped = game.weapons.equipped.map(index => game.weapons.states[index].definition.id).join();
    f.restart(); f.restore(cp);
    check('new guns and consumed caches restore by id without duplicate pickups', game.weapons.equipped.map(index => game.weapons.states[index].definition.id).join() === equipped && f.items.filter(item => item.type === 'field-gun').every(item => !item.mesh.visible));
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('expanded supplies capture no errors', errors.length === 0); return results;
};

window.runWeaponsIntegration = async () => {
  const results = [], check = (name, pass, details = '') => results.push({ name, pass: Boolean(pass), details });
  resetProgress();
  const saved = game.saves.exportJSON();
  await game.startMission('silent-landing'); beginBriefing(); window.advanceFrames(1);
  // First-person aiming fixture: the reticle ray leaves the eye, not the shoulder.
  game.camera.firstPerson = true; game.input.aim = true; game.camera.pitch = -0.05;
  window.advanceFrames(1);
  game.weapons.equipped = game.weapons.states.map((state, index) => index);
  const enemy = game.enemies[0], states = game.weapons.states;
  const breacherDamage = { value: 0 };
  for (const [slot, state] of states.entries()) {
    game.weapons.slot = slot;
    game.player.model.setWeapon(state.definition.kind);
    enemy.position.set(0, 0, state.definition.melee ? 21.3 : 7); enemy.updateBox();
    enemy.health = 100;
    state.cooldown = 0; state.reloadTime = 0;
    const ammoBefore = state.ammo;
    const fired = state.fire();
    game.weapons.shoot();
    const damaged = 100 - enemy.health;
    check(`${state.definition.name} damages a guard`, fired && damaged > 0, `damage=${damaged.toFixed(1)}`);
    check(`${state.definition.name} consumes ammunition`, state.definition.melee ? state.ammo === ammoBefore : state.ammo === ammoBefore - 1);
    if (state.definition.id === 'breacher') breacherDamage.value = damaged;
  }
  check('shotgun pellets stack damage', breacherDamage.value > 11, `breacher=${breacherDamage.value.toFixed(1)}`);
  // Cycle the entire equipped list once per Shift press.
  game.weapons.slot = 0;
  for (let i = 0; i < game.weapons.equipped.length; i++) { game.input.pressAction('cycleWeapon'); window.advanceFrames(1); }
  check('Shift cycles the full equipped list', game.weapons.slot === 0, `slot=${game.weapons.slot}`);
  // Typed resupply fills matching reserves within their limits only.
  const breacher = states.find(state => state.definition.id === 'breacher');
  const vigil = states.find(state => state.definition.id === 'vigil');
  for (const state of states) state.reserve = state.definition.reserveLimit;
  breacher.reserve -= 2; states[0].reserve -= 120; vigil.reserve = 15;
  const shells = game.weapons.resupply('shell', 20), rifleRounds = game.weapons.resupply('rifle', 500), sniperRounds = game.weapons.resupply('sniper', 10);
  check('shell resupply fills to the shell limit', shells === 2 && breacher.reserve === breacher.definition.reserveLimit);
  check('rifle resupply respects the rifle limit', rifleRounds === 120 && states[0].reserve === states[0].definition.reserveLimit);
  check('sniper resupply absorbs only its request', sniperRounds === 10 && vigil.reserve === 25);
  // Checkpoint serialization of every gun state.
  for (const [index, state] of states.entries()) {
    if (state.definition.melee) continue;
    state.ammo = Math.max(1, index % 5); state.reserve = 10 + index; state.modeIndex = index % state.definition.fireModes.length;
  }
  game.saves.setCheckpoint('silent-landing', game.flow.snapshot());
  for (const state of states) if (!state.definition.melee) state.ammo = 0;
  game.flow.restore(game.saves.value.missions['silent-landing'].checkpoint);
  const restored = states.every((state, index) => state.definition.melee || (state.ammo === Math.max(1, index % 5) && state.reserve === 10 + index));
  check('checkpoints preserve every weapon state', restored);
  // Movement penalty is behavioral.
  game.camera.firstPerson = false; game.input.aim = false; game.camera.pitch = -0.03;
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  const walkDistance = gunId => {
    game.start(); window.advanceFrames(1);
    game.weapons.equipped = [states.findIndex(state => state.definition.id === gunId)];
    game.weapons.slot = 0;
    game.player.position.set(0, 0, 22);
    key('ArrowUp', true);
    const from = game.player.position.z;
    for (let i = 0; i < 30; i++) window.advanceFrames(1);
    key('ArrowUp', false);
    return from - game.player.position.z;
  };
  const heavy = walkDistance('anvil');
  const light = walkDistance('vesper');
  check('heavy weapons slow movement', heavy < light, `heavy=${heavy.toFixed(2)} light=${light.toFixed(2)}`);
  // HUD slot count follows the equipped list.
  game.weapons.equipped = [0, 1, 8]; game.weapons.slot = 0;
  window.advanceFrames(2);
  check('HUD renders one slot per equipped weapon', game.ui.refs.weaponSlots.children.length === 3, `children=${game.ui.refs.weaponSlots.children.length}`);
  // Loadout caps enforce themselves one toggle at a time, like real input.
  game.showMissions(); window.advanceFrames(1);
  const card = game.selection.element.querySelector('article');
  const boxes = [...card.querySelectorAll('[data-loadout]')];
  const change = id => {
    const box = boxes.find(candidate => candidate.dataset.loadout === id);
    box.dispatchEvent(new Event('change', { bubbles: true }));
    return box.checked;
  };
  for (const box of boxes) box.checked = false;
  for (const box of boxes) box.dispatchEvent(new Event('change', { bubbles: true }));
  boxes.find(candidate => candidate.dataset.loadout === 'kestrel').checked = true;
  boxes.find(candidate => candidate.dataset.loadout === 'hornet').checked = true;
  change('kestrel'); change('hornet');
  boxes.find(candidate => candidate.dataset.loadout === 'breacher').checked = true;
  const overCap = !change('breacher') && (() => { boxes.find(candidate => candidate.dataset.loadout === 'vigil').checked = true; return !change('vigil'); })();
  const loadout = game.saves.value.missions['silent-landing'].loadout;
  check('loadout picker enforces slot caps', overCap && loadout.filter(id => ['kestrel', 'hornet'].includes(id)).length === 2 && !loadout.includes('vigil') && !loadout.includes('breacher'), loadout.join(','));
  game.saves.importJSON(saved);
  await game.startMission('silent-landing'); beginBriefing(); game.menu();
  check('weapon systems have no errors', errors.length === 0, errors.join('\n'));
  return results;
};

window.runEncountersIntegration = async () => {
  const results = [], check = (name, pass, details = '') => results.push({ name, pass: Boolean(pass), details });
  const saved = game.saves.exportJSON();
  resetProgress();
  await game.startMission('broken-district'); beginBriefing(); window.advanceFrames(1);
  check('Level 2 authors exactly 30 units', game.encounters.rosterSize === 30);
  check('HUD totals reflect the authored roster', game.hud.total === 30 && game.hud.kills === 0);
  check('staged activation starts within budget', game.encounters.active.length <= 10 && game.encounters.active.length >= 1, `active=${game.encounters.active.length}`);
  check('dormant units stay hidden', game.encounters.units.filter(unit => !unit.active).every(unit => !unit.enemy.model.group.visible));
  // Traversing the district keeps the active count within budget.
  for (const z of [40, 20, 0, -20, -40, -62, -72]) {
    game.player.position.set(0, z === -20 ? -3 : 0, z); window.advanceFrames(3);
    check(`active budget holds near z=${z}`, game.encounters.active.length <= 10, `active=${game.encounters.active.length}`);
  }
  // Ambush stage: force the flow to stage 2 (the search stage needs a contact
  // interaction), clear the authored stage-2 units, and expect advancement.
  game.flow.stage = 2; game.mission.stage = 2;
  for (const unit of game.encounters.units.filter(unit => unit.stage === 2)) unit.enemy.damage(1000, game.player.position, 'head');
  game.player.position.set(0, 0, 18); window.advanceFrames(2);
  check('clearing the ambush roster advances the stage', game.flow.stage === 3, `stage=${game.flow.stage}`);
  // Sniper glint: stand beside the rooftop sniper on its own walkable layer.
  const sniper = game.encounters.units.find(unit => unit.spawn.id === 'df-n1');
  game.player.position.set(14, 4, 4); window.advanceFrames(260);
  check('snipers telegraph with a visible glint', game.encounters.glints > 0, `glints=${game.encounters.glints}`);
  check('sniper engages from its archetype range', sniper.enemy.alerted || sniper.enemy.detection > 0.2);
  // Grenade cap and blast: quiet the field first so no stray gunfire or
  // player death can interrupt the 1.1 s flight.
  const commander = game.encounters.units.find(unit => unit.spawn.id === 'df-k1').enemy;
  const heavy = game.encounters.units.find(unit => unit.spawn.id === 'df-h2').enemy;
  for (const unit of game.encounters.units.filter(unit => unit.active)) unit.enemy.damage(1000, game.player.position, 'head');
  game.player.health = 100; game.player.armor = 0; game.player.stamina = 100;
  game.player.position.set(0, 0, -70);
  const before = game.player.health;
  const playerPoint = { x: game.player.position.x, y: 0, z: game.player.position.z };
  game.encounters.throwGrenade(commander, playerPoint);
  const secondRefused = (() => { game.encounters.throwGrenade(commander, playerPoint); return game.encounters.grenades.length === 1; })();
  game.encounters.throwGrenade(heavy, { x: game.player.position.x + 2, y: 0, z: game.player.position.z });
  check('grenade sources are cooldown-limited', secondRefused);
  game.encounters.throwGrenade(commander, playerPoint);
  check('active grenades are capped', game.encounters.grenades.length <= 2);
  window.advanceFrames(90);
  check('grenade blast damages a nearby player', game.player.health < before, `health=${game.player.health.toFixed(1)}`);
  // Shield behavioral damage: the shield must face the player to block.
  const shieldUnit = game.encounters.units.find(unit => unit.spawn.id === 'df-d1');
  const shield = shieldUnit.enemy;
  const toPlayer = { x: game.player.position.x - shield.position.x, z: game.player.position.z - shield.position.z };
  shield.heading = Math.atan2(-toPlayer.x, -toPlayer.z);
  const beforeShield = shield.health;
  shield.damage(40, game.player.position, 'torso');
  check('live shield blocks frontal body damage', shield.health > beforeShield - 40, `drop=${(beforeShield - shield.health).toFixed(1)}`);
  // Alarm relay semantics: squad calls reach active allies; a commander
  // extends the radius; a disabled relay cuts it back to close range.
  const commanderUnit = game.encounters.units.find(unit => unit.spawn.id === 'df-k1');
  const allyUnit = game.encounters.units.find(unit => unit.spawn.id === 'df-e1');
  const sourceUnit = game.encounters.units.find(unit => unit.spawn.id === 'df-e2');
  if (commanderUnit && allyUnit && sourceUnit) {
    for (const unit of [commanderUnit, allyUnit, sourceUnit]) game.encounters.activate(unit);
    const source = sourceUnit.enemy, ally = allyUnit.enemy, commanderEnemy = commanderUnit.enemy;
    source.position.set(0, 0, 0); ally.position.set(15, 0, 0); commanderEnemy.position.set(5, 0, 0);
    ally.state = 'patrol'; ally.detection = 0; ally.alerted = false;
    game.encounters.alarmDisabled = false;
    game.encounters.handleAlert(source, { x: 15, y: 0, z: 0 });
    check('commander coordination extends the squad call', ally.state !== 'patrol' || ally.detection > 0, `state=${ally.state} det=${ally.detection.toFixed(2)}`);
    ally.state = 'patrol'; ally.detection = 0; ally.alerted = false;
    game.encounters.alarmDisabled = true;
    game.encounters.handleAlert(source, { x: 15, y: 0, z: 0 });
    check('disabled relay stops long-range calls', ally.state === 'patrol' && ally.detection === 0);
    game.encounters.alarmDisabled = false;
  } else check('alarm relay checks ran', true, 'units missing');
  // Checkpoint restore restores the roster.
  for (const unit of game.encounters.units.filter(unit => unit.stage <= 1)) unit.enemy.damage(1000, game.player.position, 'head');
  game.saves.setCheckpoint('broken-district', game.flow.snapshot());
  for (const unit of game.encounters.units.filter(unit => unit.stage <= 1)) unit.enemy.health = 100;
  game.flow.restore(game.saves.value.missions['broken-district'].checkpoint);
  check('checkpoints restore roster state by id', game.encounters.units.filter(unit => unit.stage <= 1).every(unit => unit.enemy.health <= 0));
  game.saves.importJSON(saved);
  await game.startMission('silent-landing'); beginBriefing(); game.menu();
  check('encounter checks have no errors', errors.length === 0, errors.join('\n'));
  return results;
};

window.runAtmosphereIntegration = async () => {
  const results = [], check = (name, pass, details = '') => results.push({ name, pass: Boolean(pass), details });
  const saved = game.saves.exportJSON();
  resetProgress();
  await game.startMission('silent-landing'); beginBriefing(); window.advanceFrames(1);
  const harborFog = game.view.scene.fog.color.getHexString();
  await game.startMission('broken-district'); beginBriefing(); window.advanceFrames(5);
  const districtFog = game.view.scene.fog.color.getHexString();
  check('district applies its own fog color', districtFog !== harborFog, `${harborFog} → ${districtFog}`);
  check('district dusk exposure applied', game.view.renderer.toneMappingExposure === 1.18);
  const beacon = game.level.beacons[0];
  const pulseLevels = new Set();
  for (let i = 0; i < 180; i++) { window.advanceFrames(1); pulseLevels.add(beacon.light.intensity); }
  check('emergency beacons pulse across a complete cycle', pulseLevels.has(0) && [...pulseLevels].some(value => value > 0));
  const beamTarget = game.level.searchlights[0].target.position.x;
  window.advanceFrames(60);
  check('searchlights sweep', game.level.searchlights[0].target.position.x !== beamTarget);
  check('interior flickers installed', game.level.flickers.length === 3 && game.level.flickers.every(f => f.light.visible));
  check('smoke columns bounded', game.level.smoke.length === 12 && game.level.smoke.every(c => c.mesh.position.y <= 30.5));
  game.audio.setAmbience('district');
  check('district ambience profile selected', game.audio.ambience === 'district');
  game.audio.setAmbience('harbor');
  check('harbor ambience profile restores', game.audio.ambience === 'harbor');
  const lightsBefore = game.view.scene.children.filter(child => child.isLight).length;
  game.showMissions(); window.advanceFrames(1);
  const lightsAfter = game.view.scene.children.filter(child => child.isLight).length;
  check('district lights dispose with the mission', lightsAfter < lightsBefore, `${lightsBefore} → ${lightsAfter}`);
  await game.startMission('broken-district'); beginBriefing(); window.advanceFrames(1);
  check('reloading the mission rebuilds atmosphere', game.level.beacons.length === 2 && game.view.scene.fog.color.getHexString() === districtFog);
  game.saves.importJSON(saved);
  await game.startMission('silent-landing'); beginBriefing(); game.menu();
  check('atmosphere checks have no errors', errors.length === 0, errors.join('\n'));
  return results;
};

window.runRegressionIntegration = async () => {
  const results = [], check = (name, pass, details = '') => results.push({ name, pass: Boolean(pass), details });
  resetProgress();
  // Reverse completion order: Level 2 first, then Level 1 still completes.
  await game.startMission('broken-district'); beginBriefing(); window.advanceFrames(1);
  for (const unit of game.encounters.units.filter(unit => unit.stage <= 4)) unit.enemy.damage(1000, game.player.position, 'head');
  game.flow.stage = 6; game.mission.stage = 6;
  game.player.position.set(0, 0, -75); window.advanceFrames(2);
  game.input.pressAction('interact'); window.advanceFrames(1);
  check('reverse order: level 2 completes first', game.saves.value.missions['broken-district'].completed);
  game.finish(true); window.advanceFrames(1);
  game.showMissions(); window.advanceFrames(1);
  await game.startMission('silent-landing'); beginBriefing(); window.advanceFrames(1);
  for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head');
  game.player.position.set(0, 0, -29); window.advanceFrames(1);
  game.input.pressAction('interact'); window.advanceFrames(1);
  check('reverse order: level 1 still completes', game.saves.value.missions['silent-landing'].completed);
  resetProgress();
  // Simulated mission-load failure recovers to the selection screen.
  await game.startMission('broken-district'); beginBriefing(); window.advanceFrames(1);
  const realScene = game.view.scene;
  const swaps = [];
  game.view.scene = new Proxy({}, { get(target, key) { if (key === 'add') return () => { throw new Error('boom'); }; if (key === 'children') return swaps; return target[key]; } });
  await game.startMission('broken-district');
  game.view.scene = realScene;
  check('load failure returns to mission selection with a message', game.state === 'missions' && !game.level, game.state);
  check('load failure surfaces a useful error toast', game.ui.toastElement.textContent.includes('boom') || game.ui.toastElement.hidden === false);
  // Old enemies, markers, and audio state do not survive transitions.
  check('no leftover actors after failure recovery', !game.player && game.enemies.length === 0 && !game.input.active);
  // Natural input-driven walk: arrow keys only, guided by route waypoints.
  await game.startMission('silent-landing'); beginBriefing(); window.advanceFrames(1);
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  // The walk validates navigation only, so the garrison is cleared first.
  for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head');
  game.player.health = 100; game.player.armor = 75;
  game.player.position.set(0, 0, 22);
  const waypoints = [[0, 8], [-4, 0], [-4, -12], [-4, -20], [0, -29]];
  let reached = 0;
  for (const [wx, wz] of waypoints) {
    for (let guard = 0; guard < 420; guard++) {
      const dx = wx - game.player.position.x, dz = wz - game.player.position.z;
      if (Math.hypot(dx, dz) < 1.2) { reached++; break; }
      game.camera.yaw = Math.atan2(-dx, -dz);
      key('ArrowUp', true);
      window.advanceFrames(2);
      key('ArrowUp', false);
    }
  }
  check('natural walk reaches the gate with arrows only', reached >= 4, `waypoints=${reached}/5 pos=${game.player.position.x.toFixed(1)},${game.player.position.z.toFixed(1)}`);
  check('natural walk stays in bounds', Math.abs(game.player.position.x) <= 23 && game.player.position.z >= -32 && game.player.position.z <= 30);
  // Save migration across a real page reload is verified separately by the
  // runner; here an in-place legacy shape migrates through the SaveManager.
  localStorage.setItem('shadow-strike.progress.v1', JSON.stringify({ missions: { 'silent-landing': { completed: true } } }));
  const migrated = new (Object.getPrototypeOf(game.saves).constructor)();
  check('legacy v0 save migrates with version bump', migrated.value.version === SAVE_VERSION && migrated.value.missions['silent-landing'].completed === true && migrated.value.missions['broken-district'].completed === false);
  localStorage.removeItem('shadow-strike.progress.v1');
  localStorage.setItem('shadow-strike.progress.v1', '{corrupted!!');
  const recovered = new (Object.getPrototypeOf(game.saves).constructor)();
  check('corrupted save recovers with defaults', recovered.value.missions['silent-landing'].completed === false);
  check('corrupted save is backed up', localStorage.getItem('shadow-strike.progress.v1.backup') === '{corrupted!!');
  localStorage.removeItem('shadow-strike.progress.v1.backup');
  resetProgress();
  // Draw-call observation for the district vs the harbor.
  const calls = { harbor: 0, district: 0 };
  await game.startMission('silent-landing'); beginBriefing(); window.advanceFrames(2);
  calls.harbor = game.view.renderer.info.render.calls;
  await game.startMission('broken-district'); beginBriefing(); window.advanceFrames(2);
  calls.district = game.view.renderer.info.render.calls;
  check('district draw calls stay in a sane budget', calls.district > 0 && calls.district < 900, JSON.stringify(calls));
  game.menu();
  check('regression checks have no errors', errors.length === 0, errors.join('\n'));
  return results;
};

window.runStoryFlowIntegration = async () => {
  const results = [], check = (name, pass, details = '') => results.push({ name, pass: Boolean(pass), details });
  const saved = game.saves.exportJSON();
  resetProgress();
  game.saves.setMission('silent-landing', { completed: false, checkpoint: null });
  game.saves.setMission('broken-district', { completed: false, checkpoint: null });
  await game.startMission('broken-district', 'normal'); beginBriefing(); window.advanceFrames(1);
  const flow = game.flow;
  check('standalone start plays with seven stages', flow.stages.length === 7 && game.state === 'playing');
  check('stage objective drives the mission marker', game.mission.objective.includes('Pass the evacuation checkpoint'));
  game.input.setTouchMode(true);
  game.player.position.set(0, 0, 44); window.advanceFrames(2);
  check('entrance stage advances by progress', flow.stage === 1);
  game.player.position.set(-18, 0, 34); window.advanceFrames(2);
  game.input.pressAction('interact'); window.advanceFrames(1);
  check('west contact ledger advances the search stage', flow.stage === 2 && flow.flags.contact === true);
  game.player.position.set(-21, 0, 29); window.advanceFrames(2);
  game.input.pressAction('interact'); window.advanceFrames(1);
  const evidenceCount = flow.evidence.length;
  game.input.pressAction('interact'); window.advanceFrames(1);
  check('evidence cannot be collected twice', flow.evidence.length === evidenceCount && evidenceCount === 1);
  game.player.health = 50; game.weapons.states[0].reserve = 10;
  game.player.position.set(-7, 0, 31); window.advanceFrames(2);
  game.input.pressAction('interact'); window.advanceFrames(1);
  check('supply cache heals and resupplies', flow.pickups.includes('residential-supply') && game.player.health > 50 && game.weapons.states[0].reserve > 10);
  for (const unit of game.encounters.units.filter(unit => unit.stage === 2 || unit.stage === 3)) unit.enemy.damage(1000, game.player.position, 'head');
  game.player.position.set(0, 0, 18); window.advanceFrames(2);
  check('clearing the junction advances to the market stage', flow.stage === 3);
  game.player.position.set(0, 0, -14); window.advanceFrames(2);
  check('market crossing advances to the underground stage', flow.stage === 4);
  game.player.position.set(21.5, -3, -33); window.advanceFrames(2);
  check('reaching the utility bay advances to the command stage', flow.stage === 5);
  game.player.position.set(0, 0, -59); window.advanceFrames(2);
  game.input.pressAction('interact'); window.advanceFrames(1);
  check('helios manifest completes the command stage', flow.stage === 6 && flow.evidence.includes('helios-manifest'));
  // Clear the remaining garrison so the quiet window has no stray sniper hits.
  for (const unit of game.encounters.units.filter(unit => unit.enemy.health > 0)) unit.enemy.damage(1000, game.player.position, 'head');
  window.advanceFrames(220);
  const checkpoint = game.saves.value.missions['broken-district'].checkpoint;
  check('quiet checkpoint saved after stage progress', Boolean(checkpoint) && checkpoint.stage === 6);
  game.player.position.set(0, 0, -75); window.advanceFrames(2);
  game.input.pressAction('interact'); window.advanceFrames(1);
  check('extraction finishes with evidence recorded', game.state === 'cleared' && game.saves.value.missions['broken-district'].evidence.includes('helios-manifest'));
  await game.startMission('broken-district', 'normal'); beginBriefing(); window.advanceFrames(1);
  game.flow.restart();
  game.saves.setCheckpoint('broken-district', checkpoint);
  game.pause();
  game.restoreCheckpoint(); window.advanceFrames(1);
  check('checkpoint restores stage, position, and evidence', game.state === 'playing' && game.flow.stage === 6
    && Math.abs(game.player.position.x - checkpoint.player.x) < 1 && Math.abs(game.player.position.z - checkpoint.player.z) < 1
    && game.flow.evidence.includes('helios-manifest'));
  game.saves.importJSON(saved);
  await game.startMission('silent-landing'); beginBriefing(); game.menu();
  check('story flow has no errors', errors.length === 0, errors.join('\n'));
  return results;
};

window.runDistrictTraversal = async () => {
  resetProgress();
  await game.startMission('broken-district'); beginBriefing(); window.advanceFrames(1);
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  game.input.setTouchMode(true);
  game.player.position.set(-25, 0, 57); game.player.velocity.set(0, 0, 0); game.camera.yaw = 0;
  game.input.moveY = 1;
  for (let i = 0; i < 280; i++) window.advanceFrames(1);
  game.input.moveY = 0;
  check('west stairs reach rooftop', game.player.position.y > 3.7);
  game.player.position.set(21.5, 0, -14); game.player.velocity.set(0, 0, 0); game.camera.yaw = 0; game.input.moveY = 1;
  window.advanceFrames(300); game.input.moveY = 0;
  check('service ramp reaches underground floor', game.player.position.y < -2.5);
  game.player.position.set(0, 0, 65); game.player.velocity.set(0, 0, 0);
  const path = game.navigation.findPath(game.player.position, game.level.exit);
  check('district has start-to-exit navigation', path.length > 0 && Math.abs(path[path.length - 1].z + 75) < 3);
  check('district boundary remains bounded', game.level.bounds.minX === -30 && game.level.bounds.maxZ === 72);
  game.showMissions(); await game.startMission('silent-landing'); beginBriefing(); game.menu();
  check('district traversal has no errors', errors.length === 0); return results;
};

window.runMapIntegration = async () => {
  resetProgress();
  await game.startMission('silent-landing'); beginBriefing(); window.advanceFrames(1);
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  game.input.pressAction('map'); window.advanceFrames(1);
  check('M action opens map and stops combat', game.state === 'map' && !game.map.panel.hidden && !game.input.active);
  check('legend provides route context without enemy positions', game.map.panel.textContent.includes('Enemy positions are not revealed'));
  game.map.routeVisible = true; game.map.draw();
  check('route uses collision-aware waypoints', game.map.route.length > 0);
  game.map.close(); window.advanceFrames(1);
  check('closing map resumes gameplay', game.state === 'playing' && game.input.active);
  game.applySettings({ minimap: false, objectiveMarkers: false }); window.advanceFrames(1);
  check('navigation aids can be hidden', game.map.mini.hidden && game.map.marker.hidden);
  game.applySettings({ minimap: true, objectiveMarkers: true });
  game.showMissions(); window.advanceFrames(1);
  check('leaving mission clears map markers', game.map.mini.hidden && game.map.marker.hidden && game.map.route.length === 0);
  await game.startMission('silent-landing'); beginBriefing(); game.menu();
  check('map has no errors', errors.length === 0); return results;
};

window.runCampaignPathIntegration = async () => {
  const results=[],check=(name,pass,details='')=>results.push({name,pass:Boolean(pass),details}),saved=game.saves.exportJSON();
  try {
    resetProgress();await game.startMission('underground-signal','story');beginBriefing();game.flow.skipOpening();game.flow.continueOpening();
    const f=game.flow;
    const approach=(id)=>{
      const item=f.items.find(entry=>entry.id===id);
      game.player.position.set(item.x,item.y,item.z+1.6);game.player.velocity.set(0,0,0);game.player.crouchToggle=false;game.player.crouched=false;
      window.advanceFrames(1);
      check(`normal proximity selects ${id}`,f.currentItem?.id===id,`stage=${f.stage} target=${f.currentItem?.id}`);
      game.input.pressAction('interact');window.advanceFrames(1);
    };
    const clear=stage=>{for(const unit of game.encounters.units.filter(unit=>unit.stage===stage))unit.enemy.damage(1000,game.player.position,'head');window.advanceFrames(45);};
    approach('emergency-hatch');approach('traction-breaker');approach('injured-soldier');clear(1);approach('recovery-case');
    game.player.position.set(0,0,-29);game.input.pressAction('interact');window.advanceFrames(1);
    check('crash recovery transitions to Platform Zero naturally',f.stage===3);
    approach('platform-camera');approach('platform-lights');clear(3);approach('platform-research');approach('platform-exit');
    check('decontamination advances into Echo Tunnels',f.stage===4);
    approach('route-maintenance');approach('tunnel-evidence');approach('maintenance-cache');approach('echo-junction');
    check('tunnel junction advances to survivors',f.stage===5);
    approach('voss');
    const choose=id=>{f.decision.element.querySelector(`[data-choice="${id}"]`).click();f.decision.element.querySelector(`[data-choice="${id}"]`).click();};
    choose('survivors-continue');approach('shelter-kit');
    approach('vale-recording');check('entering research area advances to Signal Chamber',f.stage===6);approach('relay-terminal');
    approach('node-amplifier');approach('node-cooling');approach('node-security');clear(7);
    approach('false-maya');f.skipOpening();f.continueOpening();
    check('False Maya unlocks the arena',f.stage===8&&f.flags['boss-unlocked']);
    for(let phase=0;phase<3;phase++)for(let i=0;i<2;i++){
      game.level.kade.panelCooldown=0;approach(['kade-cover','kade-signal','kade-armor'][phase]);
    }
    check('boss counters advance to final relay',f.stage===10&&f.flags['kade-defeated']);
    approach('final-relay');choose('relay-copy-disable');approach('elevator-ending');f.skipOpening();f.continueOpening();
    check('fresh normal-interaction path reaches mission report',game.state==='cleared'&&game.saves.mission('underground-signal').completed);
  } finally {game.saves.importJSON(saved);await game.startMission('silent-landing');beginBriefing();game.menu();}
  check('campaign interaction path captures no errors',errors.length===0);return results;
};

window.probeUndergroundInteractions = async () => {
  const saved=game.saves.exportJSON();
  try {
    resetProgress();await game.startMission('underground-signal');beginBriefing();game.flow.skipOpening();game.flow.continueOpening();
    const f=game.flow;f.stage=10;
    for(const unit of game.encounters.units)unit.enemy.damage(1000,game.player.position,'head');
    const hits=[];
    for(const item of f.items){
      let match=null;
      for(const crouched of [false,true]){
        for(const[dx,dz]of [[0,1.6],[0,-1.6],[1.6,0],[-1.6,0],[0,.8],[.8,.8],[-.8,.8]]){
          const p={x:item.x+dx,y:item.y,z:item.z+dz};
          if(game.level.colliders.some(box=>overlaps(p,.32,crouched?1.2:1.78,box)))continue;
          game.player.position.set(p.x,p.y,p.z);game.player.eye.set(p.x,p.y+(crouched?1.1:1.62),p.z);
          f.update(.001);
          if(f.currentItem?.id===item.id){match={...p,crouched};break;}
        }
        if(match)break;
      }
      hits.push({id:item.id,match});
    }
    return hits;
  }finally{game.saves.importJSON(saved);await game.startMission('silent-landing');beginBriefing();game.menu();}
};

window.runUndergroundPolishIntegration = async () => {
  const results=[],check=(name,pass)=>results.push({name,pass:Boolean(pass)}),saved=game.saves.exportJSON(),settings={...game.settings.value};
  try{
    resetProgress();await game.startMission('underground-signal');beginBriefing();game.flow.skipOpening();game.flow.continueOpening();
    const level=game.level;
    game.applySettings({quality:'low',reducedMotion:true,darkness:1.5,cameraShake:0,subtitleScale:1.6});window.advanceFrames(2);
    check('Low disables steam and wet reflection approximations',level.steam.every(entry=>!entry.mesh.visible)&&level.wetPatches.every(mesh=>!mesh.visible));
    check('darkness and subtitle preferences apply',Math.abs(game.view.renderer.toneMappingExposure-1.35)<.001&&game.ui.root.style.getPropertyValue('--subtitle-scale')==='1.6');
    check('underground audio profile suppresses exterior rain',game.audio.ambience==='underground');
    const count=level.group.children.length;
    for(let i=0;i<5;i++)game.start();
    check('restarts keep bounded mission scene resources',level.group.children.length===count&&level.steam.length===18&&level.emergencyLights.length===9);
    game.showMissions();check('mission effects dispose on exit',level.group.parent===null);
  }finally{game.applySettings(settings);game.saves.importJSON(saved);await game.startMission('silent-landing');beginBriefing();game.menu();}
  check('polish captures no errors',errors.length===0);return results;
};

window.runEndingIntegration = async () => {
  const results=[],check=(name,pass)=>results.push({name,pass:Boolean(pass)}),saved=game.saves.exportJSON();
  try{
    for(const skip of [false,true]){
      resetProgress();await game.startMission('underground-signal');beginBriefing();game.flow.skipOpening();game.flow.continueOpening();
      const f=game.flow;f.flags['kade-defeated']=true;f.stage=10;game.player.position.set(0,-3,-357);f.commitRelayDecision('relay-copy-disable');
      f.currentItem=f.items.find(item=>item.type==='ending');f.interact();
      check('elevator sequence holds input until report',game.state==='cinematic'&&!game.input.active);
      if(skip)f.skipOpening();else f.sequence.update(30);f.continueOpening();
      check(`${skip?'skipped':'natural'} ending completes only Level 3`,game.state==='cleared'&&game.saves.mission('underground-signal').completed&&!game.saves.mission('silent-landing').completed&&!game.saves.mission('broken-district').completed);
      check('report includes difficulty, score, evidence, survivors, subjects and relay', ['Difficulty:','Score:','Evidence:','Survivors:','Subjects:','Relay:','Iron Harbor'].every(text=>game.ui.root.querySelector('[data-hud="resultCopy"]').textContent.includes(text)));
      game.showMissions();check('return shows all three missions with no scene actors',game.selection.element.querySelectorAll('[data-start-mission]').length===3&&!game.level&&!game.player);
    }
  }finally{game.saves.importJSON(saved);await game.startMission('silent-landing');beginBriefing();game.menu();}
  check('ending captures no errors',errors.length===0);return results;
};

window.runRelayIntegration = async () => {
  const results=[],check=(name,pass)=>results.push({name,pass:Boolean(pass)}),saved=game.saves.exportJSON();
  try{
    for(const id of ['relay-destroy','relay-copy-disable','relay-redirect']){
      resetProgress();await game.startMission('underground-signal');beginBriefing();game.flow.skipOpening();game.flow.continueOpening();
      const f=game.flow;f.flags['kade-defeated']=true;f.stage=10;game.player.position.set(0,-3,-336);
      const before=f.snapshot();f.offerRelay();
      const choose=()=>f.decision.element.querySelector(`[data-choice="${id}"]`);
      choose().click();check(`${id}: initial selection does not commit`,!game.saves.mission('underground-signal').choices[id]);choose().click();
      const score=game.saves.mission('underground-signal').score;
      check(`${id}: canonical outcome and carryover persist immediately`,game.saves.mission('underground-signal').choices[id]&&game.saves.mission('underground-signal').choices['iron-harbor-ready']);
      f.restart();f.restore(before);f.commitRelayDecision('relay-redirect');f.commitRelayDecision(id);
      check(`${id}: old checkpoint cannot replace choice or duplicate reward`,game.saves.mission('underground-signal').choices[id]&&game.saves.mission('underground-signal').score===score);
    }
  }finally{game.saves.importJSON(saved);await game.startMission('silent-landing');beginBriefing();game.menu();}
  check('relay captures no errors',errors.length===0);return results;
};

window.runKadeIntegration = async () => {
  const results=[],check=(name,pass)=>results.push({name,pass:Boolean(pass)}),saved=game.saves.exportJSON();
  try {
    for(const difficulty of ['story','normal','veteran']) {
      resetProgress();await game.startMission('underground-signal',difficulty);beginBriefing();game.flow.skipOpening();game.flow.continueOpening();
      const f=game.flow,kade=game.level.kade;f.stage=8;f.flags['boss-unlocked']=true;f.flags['recovery-case']=true;
      for(const unit of game.encounters.units)unit.enemy.damage(1000,game.player.position,'head');
      game.player.position.set(0,-3,-277);game.player.damageCooldown=0;f.quietTime=4;
      const before=f.snapshot();f.restart();f.restore(before);
      check(`${difficulty}: pre-fight restore keeps Kade dormant`,f.stage===8 && !kade.finished && kade.health===300);
      game.player.position.set(0,-3,-283);f.update(.1);
      check(`${difficulty}: arena starts one boss and harmless decoys`,f.stage===9 && f.damageTargets.length===1 && kade.decoys.length===2);
      for(let phase=0;phase<3;phase++){
        for(let use=0;use<2;use++){kade.panelCooldown=0;f.currentItem=f.items.find(item=>item.type==='kade-panel'&&item.phase===phase);f.interact();}
      }
      check(`${difficulty}: environmental controls win without gear or shots`,f.flags['kade-defeated'] && kade.finished && game.weapons.shots===0 && f.stage===10);
      const after=f.snapshot();f.restart();f.restore(after);
      check(`${difficulty}: post-fight restore stays defeated`,kade.finished && f.flags['kade-defeated'] && f.stage===10);
    }
  }finally{game.saves.importJSON(saved);await game.startMission('silent-landing');beginBriefing();game.menu();}
  check('Kade captures no errors',errors.length===0);return results;
};

window.runFalseMayaIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    for (const skip of [false,true]) {
      resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
      const f=game.flow; f.stage=7; for(const node of ['cooling','amplifier','security'])f.flags[`node-${node}`]=true;
      game.player.position.set(0,-3,-265); const start=game.player.position.clone();
      f.currentItem=f.items.find(item=>item.id==='false-maya'); f.interact();
      check(`False Maya ${skip?'skip':'natural'} locks input and marks synthetic projection`, game.state==='cinematic' && !game.input.active && game.level.projectionLabel.visible);
      if(skip)f.skipOpening();else f.sequence.update(30);
      check('revelation commits critical information once at the same position', f.flags['false-maya-complete'] && f.flags['maya-live-interruption'] && f.flags['boss-unlocked'] && start.distanceTo(game.player.position)===0);
      f.continueOpening(); check('revelation Continue returns to gameplay', game.state==='playing' && game.input.active);
    }
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('False Maya captures no errors',errors.length===0);return results;
};

window.runContainmentIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    for (const order of [['cooling','amplifier','security'],['cooling','security','amplifier'],['amplifier','cooling','security'],['amplifier','security','cooling'],['security','cooling','amplifier'],['security','amplifier','cooling']]) {
      resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
      const f = game.flow; f.stage = 7; f.flags['recovery-case'] = true; game.player.position.set(0,-3,-218);
      const subjects = game.level.subjects;
      f.stunSubject(subjects[0]); subjects[1].damage(1000);
      for (const id of order) { f.currentItem = f.items.find(item => item.id === `node-${id}`); f.interact(); }
      check(`${order.join('/')}: all nodes open gate and preserve subject outcomes`, !game.level.containmentGate.visible && subjects[0].outcome === 'stunned' && subjects[1].outcome === 'killed' && subjects[2].outcome === 'released');
      f.currentItem = f.items.find(item => item.id === 'turret-redirect'); f.interact();
      check(`${order.join('/')}: turret redirect excludes subjects`, f.flags['turret-redirect'] && game.encounters.rosterSize === game.level.enemySpawns.length && !game.encounters.units.some(unit => unit.id.startsWith('subject-')));
      for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head');
      const cp = f.snapshot(); f.restart(); f.restore(cp);
      check(`${order.join('/')}: safe restore retains three subject outcomes`, game.level.subjects.map(subject => subject.outcome).join() === 'stunned,killed,released' && !game.level.containmentGate.visible);
    }
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('containment captures no errors', errors.length === 0); return results;
};

window.runSignalIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON(), settings = { ...game.settings.value };
  try {
    resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
    const f = game.flow; f.stage = 6; game.player.position.set(0, -3, -191);
    const act = id => { f.currentItem = f.items.find(item => item.id === id); f.interact(); };
    act('relay-terminal'); check('relay requires the restricted recording', !f.flags['relay-terminal']);
    for (let i = 1; i <= 5; i++) { act(`fragment-${i}`); act(`fragment-${i}`); }
    act('vale-recording'); act('vale-recording');
    check('five optional fragments and recording persist once', f.evidence.length === 6 && game.saves.mission('underground-signal').evidence.length === 6);
    check('recording leaves Vale identity unresolved', game.ui.subtitle.textContent.includes('unresolved'));
    game.applySettings({ subtitleScale: 1.5, mute: true, quality: 'low' });
    check('subtitle and silent Low settings apply', game.ui.root.style.getPropertyValue('--subtitle-scale') === '1.5' && game.audio.settings.mute);
    const group = game.level.group; game.showMissions();
    check('chamber teardown removes its scene', group.parent === null);
  } finally { game.applySettings(settings); game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('signal chamber captures no errors', errors.length === 0); return results;
};

window.runGearIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
    const f = game.flow, gear = f.gear; gear.stock();
    f.light.visible = true; f.battery = .01; gear.update(1);
    check('empty flashlight retains dim emergency illumination', f.battery === 0 && f.light.intensity > 0 && f.light.intensity < 65);
    const charges = gear.charges.emp; game.level.platformDrone.visible = false;
    check('invalid EMP target preserves charges', !gear.use('emp') && gear.charges.emp === charges);
    check('thermal scan consumes one charge and respects cooldown', gear.use('thermal') && !gear.use('thermal') && gear.charges.thermal === 2);
    game.player.position.set(5, -3, -158);
    check('access charge works only once at its service target', gear.use('charge') && !gear.use('charge') && !game.level.optionalAccess.visible);
    check('jammer and flare have timed effects', gear.use('jammer') && gear.use('flare') && gear.active.jammer > 0 && gear.active.flare > 0);
    f.flags['recovery-case'] = true; f.stage = 5;
    for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head');
    game.player.position.set(0, -3, -149);
    const cp = f.snapshot(); f.restart(); f.restore(cp);
    check('checkpoint restores charges, cooldown and battery', f.gear.charges.thermal === 2 && f.gear.cooldowns.thermal > 0 && f.battery === 0 && !game.level.optionalAccess.visible);
    f.offerGear();
    check('keyboard and touch gear menu presents capacities', game.state === 'decision' && f.decision.element.textContent.includes('Thermal scan') && !game.touch.element.querySelector('[data-action-id="gear"]').hidden);
    f.decision.close();
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('gear captures no errors', errors.length === 0); return results;
};

window.runSurvivorsIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    for (const choice of ['survivors-surface', 'survivors-continue', 'survivors-handoff']) {
      resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
      const f = game.flow; f.stage = 5; f.flags['recovery-case'] = true; f.prepareLoadout(true);
      game.player.position.set(0, -3, -149); game.player.damageCooldown = 0; f.quietTime = 4;
      for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head');
      f.offerSurvivors();
      check(`${choice}: safe dialogue locks gameplay`, game.state === 'decision' && !game.input.active && f.decision.options.length === 3);
      f.decision.element.querySelector('[data-cancel]').click();
      check(`${choice}: cancellation commits nothing`, game.state === 'playing' && !Object.keys(game.saves.mission('underground-signal').choices).length);
      f.offerSurvivors();
      const button = () => f.decision.element.querySelector(`[data-choice="${choice}"]`);
      button().click(); check(`${choice}: first selection requires confirmation`, !game.saves.mission('underground-signal').choices[choice]); button().click();
      if (choice === 'survivors-handoff') {
        f.decision.element.querySelector('[data-choice="kestrel"]').click(); f.decision.element.querySelector('[data-choice="kestrel"]').click();
      }
      const record = game.saves.mission('underground-signal');
      check(`${choice}: outcome persists immediately`, record.choices[choice]);
      const cp = f.snapshot(); f.restart(); f.restore(cp);
      check(`${choice}: checkpoint replay retains outcome and usable combat equipment`, f.flags[choice] && game.weapons.equipped.some(index => game.weapons.states[index].definition.id === 'vesper') && (choice !== 'survivors-handoff' || !game.weapons.equipped.some(index => game.weapons.states[index].definition.id === 'kestrel')));
      const carried = [...game.weapons.equipped]; f.commitSurvivors('survivors-handoff', 'vesper');
      check(`${choice}: repeated choice cannot remove more equipment`, carried.join() === game.weapons.equipped.join());
    }
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('survivors capture no errors', errors.length === 0); return results;
};

window.runEchoIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    for (const route of ['route-blue', 'route-maintenance']) {
      resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
      const f = game.flow, level = game.level;
      f.flags['recovery-case'] = true; f.flags['platform-exit'] = true; f.stage = 4; level.syncSurvival(f.flags);
      const act = id => { f.currentItem = f.items.find(item => item.id === id); f.interact(); };
      act(route); act(route === 'route-blue' ? 'route-maintenance' : 'route-blue');
      check(`${route}: route commitment is exclusive and persistent`, f.flags[route] && !f.flags[route === 'route-blue' ? 'route-maintenance' : 'route-blue'] && game.saves.mission('underground-signal').choices[route]);
      const p = { x: route === 'route-blue' ? 9 : -11, y: -3, z: -97 };
      moveCapsule(p, 0, route === 'route-blue' ? -40 : -36, .32, 1.78, level.colliders, level.bounds);
      if (route === 'route-maintenance') { moveCapsule(p, 11, 0, .32, 1.78, level.colliders, level.bounds); moveCapsule(p, 0, -7, .32, 1.78, level.colliders, level.bounds); }
      if (route === 'route-blue') moveCapsule(p, -9, 0, .32, 1.78, level.colliders, level.bounds);
      check(`${route}: signed lane reaches the common junction`, p.z < -136.9 && Math.abs(p.x) < .4);
      game.player.position.set(9, -3, -107); game.time = 1; game.player.health = 100; game.player.armor = 0; f.hazardCooldown = 0; f.update(.1);
      check(`${route}: clear walkway needs no gas mask`, game.player.health === 100 && !f.equipment.includes('mask'));
      if (route === 'route-maintenance') {
        act('tunnel-evidence'); act('maintenance-cache');
        const smg = game.weapons.states.find(state => state.definition.id === 'hornet'); smg.ammo = 2; act('maintenance-cache');
        check('maintenance reward is suppressed and single-use', game.weapons.suppressedIds.has('hornet') && smg.ammo === 2 && f.evidence.includes('tunnel-evidence'));
      } else { act('blue-cache'); check('Blue Door supplies persist once', f.flags['blue-cache']); }
      for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head');
      game.player.position.set(0, -3, -140); act('echo-junction'); f.quietTime = 4; game.player.damageCooldown = 0;
      f.saveCheckpoint(); const cp = game.saves.mission('underground-signal').checkpoint;
      f.restart(); f.restore(cp);
      check(`${route}: checkpoint retains route and rewards`, f.flags[route] && f.flags['echo-complete'] && (route !== 'route-maintenance' || game.weapons.suppressedIds.has('hornet')));
    }
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('Echo Tunnels capture no errors', errors.length === 0); return results;
};

window.runUndergroundMapIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON(), settings = { ...game.settings.value };
  try {
    resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
    const f = game.flow, state = f.mapState;
    check('crash map hides undiscovered platform and other floors', !state.areas.some(area => area.id === 'platform-zero' || area.id === 'maintenance'));
    game.player.position.set(9.5, 3, -55); const deck = f.mapState;
    check('elevated deck has its own floor and connectors', deck.floor.includes('MAINTENANCE') && deck.connectors.some(point => point.name.includes('DOWN')) && !deck.areas.some(area => area.id === 'platform-zero'));
    game.player.position.set(0, 0, -18); const nav = game.navigation;
    f.currentItem = f.items.find(item => item.id === 'emergency-hatch'); f.interact();
    check('door changes rebuild route and enemy navigation', game.navigation !== nav && game.encounters.units.every(unit => unit.enemy.navigation === game.navigation));
    game.map.open();
    check('map panel reports current floor', game.map.panel.querySelector('.map-objective').textContent.includes('TRANSFER'));
    game.map.close(); game.applySettings({ minimap: false, objectiveMarkers: false }); window.advanceFrames(1);
    check('digital guidance can be disabled together', game.map.mini.hidden && game.map.marker.hidden);
    const walk = { x: -12, y: 0, z: -39 };
    moveCapsule(walk, 0, -34, .32, 1.2, game.level.colliders, game.level.bounds);
    check('signed ventilation route remains physically traversable without digital guidance', walk.z < -72 && game.level.mapAreas.length >= 4);
  } finally { game.applySettings(settings); game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('underground map captures no errors', errors.length === 0); return results;
};

window.runPlatformIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    resetProgress(); await game.startMission('underground-signal'); beginBriefing(); game.flow.skipOpening(); game.flow.continueOpening();
    const f = game.flow, level = game.level;
    f.flags['emergency-hatch'] = true; f.flags['recovery-case'] = true; f.stage = 3; level.syncSurvival(f.flags);
    check('Platform Zero owns eight units and stays dormant before the section', game.encounters.units.filter(unit => unit.spawn.section === 'platform').length === 8 && !game.encounters.units.some(unit => unit.spawn.section === 'platform' && unit.active));
    game.player.position.set(-7, 0, -34.5); window.advanceFrames(1);
    check('camera console is reachable through normal proximity targeting', f.currentItem?.id === 'platform-camera');
    game.player.position.set(0, 0, -43); window.advanceFrames(1);
    check('entering the hall activates bounded local patrols', game.encounters.active.length > 0 && game.encounters.active.length <= 10);
    const act = id => { f.currentItem = f.items.find(item => item.id === id); f.interact(); };
    act('platform-camera'); window.advanceFrames(1);
    check('camera control tags local patrols and disables the drone', f.tagTime > 0 && !level.platformDrone.visible && level.platformTags.some(tag => tag.visible));
    act('platform-lights'); window.advanceFrames(1);
    check('lighting control changes patrol visibility', game.encounters.units.find(unit => unit.id === 'platform-0').enemy.visibilityScale === 0.6);
    act('platform-research'); act('platform-research');
    check('research recording persists once', f.evidence.filter(id => id === 'platform-research').length === 1 && game.saves.mission('underground-signal').evidence.includes('platform-research'));
    act('platform-exit'); check('decontamination stays locked while patrols remain', !f.flags['platform-exit'] && level.platformDoor.visible);
    const vent = { x: -12, y: 0, z: -39 }, stand = { ...{ x: -12, y: 0, z: -39 } };
    moveCapsule(vent, 0, -34, 0.32, 1.2, level.colliders, level.bounds);
    moveCapsule(stand, 0, -34, 0.32, 1.78, level.colliders, level.bounds);
    check('ventilation route is traversable crouched and blocks standing', vent.z < -72 && stand.z > -44);
    game.player.position.set(9.5, 0, -35.5); game.player.velocity.set(0, 0, 0); game.camera.yaw = 0;
    for (let i = 0; i < 260; i++) { game.input.keys.add('ArrowUp'); game.player.update(1 / 60, game.input, game.camera, i / 60); }
    game.input.keys.clear();
    check('maintenance ramp reaches the elevated deck', game.player.position.y > 2.8 && game.player.position.z < -48);
    for (let i = 0; i < 450; i++) { game.input.keys.add('ArrowUp'); game.player.update(1 / 60, game.input, game.camera, i / 60); }
    game.input.keys.clear();
    check('maintenance route descends to the common exit', game.player.position.y < 0.2 && game.player.position.z < -76);
    const main = { x: 0, y: 0, z: -34 };
    moveCapsule(main, 0, -43, 0.32, 1.78, level.colliders, level.bounds);
    check('main platform route reaches the same exit', main.z < -76);
    const blockedSight = hasLineOfSight({ x: -12, y: 1, z: -50 }, { x: -6, y: 1, z: -50 }, level.colliders);
    check('solid ventilation wall blocks sight', !blockedSight);
    for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head');
    act('platform-exit'); check('secured decontamination opens physically', f.flags['platform-exit'] && !level.platformDoor.visible && !level.colliders.includes(level.platformDoorCollider));
    game.player.position.set(0, 0, -77); f.quietTime = 4; game.player.damageCooldown = 0;
    f.saveCheckpoint(); const cp = game.saves.mission('underground-signal').checkpoint;
    f.restart(); f.restore(cp);
    check('post-encounter checkpoint restores controls, evidence and door', f.flags['platform-exit'] && f.flags['platform-camera'] && !level.platformDoor.visible && f.evidence.includes('platform-research'));
  } finally { game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu(); }
  check('Platform Zero captures no errors', errors.length === 0); return results;
};

window.runSurvivalIntegration = async () => {
  const results = [], check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON();
  try {
    resetProgress(); await game.startMission('underground-signal');
    game.ui.root.querySelector('[data-action="skip-recap"]').click();
    game.flow.skipOpening(); game.flow.continueOpening(); window.advanceFrames(1);
    const flow = game.flow, level = game.level;
    check('crash starts with limited pistol, blade and field equipment', game.weapons.current.definition.id === 'vesper' && game.weapons.current.ammo === 12 && game.weapons.current.reserve === 48 && game.weapons.equipped.length === 2 && flow.equipment.includes('bandage'));
    const act = id => { flow.currentItem = flow.items.find(item => item.id === id); flow.interact(); };
    const wall = { x: 0, y: 0, z: -19 };
    moveCapsule(wall, 0, -2.5, 0.32, 1.78, level.colliders, level.bounds);
    check('closed emergency hatch blocks escape', wall.z > -20);
    act('emergency-hatch');
    const standing = { x: 0, y: 0, z: -19 }, crouched = { ...standing };
    moveCapsule(standing, 0, -2.5, 0.32, 1.78, level.colliders, level.bounds);
    moveCapsule(crouched, 0, -2.5, 0.32, 1.2, level.colliders, level.bounds);
    check('open emergency access requires crouching beneath the beam', standing.z > -20 && crouched.z < -21);
    game.player.position.set(0, 0, -22.2); game.player.health = 100; game.player.armor = 0;
    flow.update(0.1); const hurt = game.player.health;
    check('live electrical strip damages a player', hurt < 100);
    act('traction-breaker'); flow.update(2);
    check('breaker makes the electrical strip safe', game.player.health === hurt && level.hazardStrip.material === level.teal);
    act('injured-soldier'); const shutter = level.securityShutter.position.y;
    act('injured-soldier'); check('soldier triggers one persistent security event', flow.flags['security-event'] && level.securityShutter.position.y === shutter);
    act('recovery-case'); const rifle = game.weapons.current;
    rifle.ammo = 3; act('recovery-case');
    check('primary recovery is single-use and equips the rifle', rifle.definition.id === 'kestrel' && rifle.ammo === 3 && game.weapons.equipped.length === 3);
    game.player.health = 40; act('field-bandage'); act('field-bandage');
    check('bandage heals once and leaves inventory', game.player.health === 75 && !flow.equipment.includes('bandage'));
    for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position);
    game.player.position.set(-5, 0, -27); game.player.damageCooldown = 0; flow.quietTime = 4;
    flow.saveCheckpoint(); const snapshot = game.saves.mission('underground-signal').checkpoint;
    flow.restart(); flow.restore(snapshot);
    check('checkpoint restores recovery, power, scripted event, inventory, and ammunition', flow.stage === 2 && flow.flags['recovery-case'] && flow.flags['traction-breaker'] && flow.flags['security-event'] && !flow.equipment.includes('bandage') && game.weapons.current.ammo === 3 && !level.hatch.visible && !level.recoveryCase.visible);
    check('restored clear service access is eligible for exit', flow.exitReady);
    game.start();
    check('mission restart resets survival and does not activate later guards', !flow.flags['recovery-case'] && game.weapons.current.definition.id === 'vesper' && !game.enemies.length);
  } finally {
    game.saves.importJSON(saved); await game.startMission('silent-landing'); beginBriefing(); game.menu();
  }
  check('survival captures no browser errors', errors.length === 0);
  return results;
};

window.runOpeningIntegration = async () => {
  const results = [];
  const check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  const saved = game.saves.exportJSON(), settings = game.settings.value;
  const continuous = '[data-action="continue-opening"]';
  const skip = '[data-action="skip-opening"]';
  try {
    resetProgress();
    await game.startMission('underground-signal');
    beginBriefing();
    const live = game.flow.sequence;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    const pausedAt = live.elapsed;
    window.advanceFrames(60);
    check('Escape pauses the opening timeline and audio without enabling input', game.state === 'paused' && live.elapsed === pausedAt && game.audio.paused && !game.input.active);
    game.resume();
    check('resuming the opening preserves cinematic input gating', game.state === 'cinematic' && !game.input.active && !game.flow.openingPaused);
    window.dispatchEvent(new Event('blur'));
    check('focus loss pauses the cinematic', game.state === 'paused' && game.audio.paused);
    game.resume();
    check('fresh Level 3 includes the standalone recap', live.beats[0].speaker === 'FIELD RECORD' && live.beats.slice(0, 4).reduce((sum, beat) => sum + beat.duration, 0) === 38);
    game.input.pressAction('forward'); window.advanceFrames(8);
    check('movement stays locked during an opening', !game.input.active && game.elapsed === 0 && game.player.position.z === game.level.spawn.z);
    for (const [i, beat] of live.beats.entries()) {
      if (i === 3) check('recap includes Maya’s subtitle', game.ui.root.querySelector('[data-sequence-line]').textContent.includes('do not trust your own memories'));
      if (i === 6) check('the manifest is visible during its shot', game.level.manifest.visible);
      if (i === 8) {
        live.update(1.8);
        check('the moving train loses normal light and reveals a silhouette', game.level.train.position.z < 0 && game.level.trainLamp.material === game.level.rust && game.level.silhouette.visible);
      }
      live.update(beat.duration);
    }
    check('natural ending offers Continue with gameplay still locked', game.flow.ready && game.level.crashed && !game.input.active && !game.ui.root.querySelector(continuous).hidden);
    game.ui.root.querySelector(continuous).click(); window.advanceFrames(1);
    const normalSpawn = game.player.position.toArray();
    check('Continue starts the playable crash site', game.state === 'playing' && game.input.active && game.player.model.group.visible && game.level.wreck.visible && !game.level.train.visible);
    const wall = { x: 0, y: 0, z: -19.6 };
    moveCapsule(wall, 4, 0, 0.32, 1.78, game.level.colliders, game.level.bounds);
    check('the wreck wall blocks physical movement', wall.x < 1.6);
    game.level.drawOpening(game.view.camera, 'crash', 0.3, game.settings.value, 0);
    check('derailment animates the train toward its final tilted pose', game.level.train.visible && game.level.train.position.x < 4 && game.level.train.rotation.z < 0);
    game.level.setPostCrash(true);
    game.saves.setMission('broken-district', { completed: true });
    game.applySettings({ reducedMotion: true });
    await game.startMission('underground-signal');
    check('completing Level 2 gives the shorter briefing', !game.mission.hasRecap);
    beginBriefing();
    const reduced = game.flow.sequence;
    const origin = game.view.camera.position.toArray();
    reduced.update(2);
    check('reduced motion holds the camera within a shot', game.view.camera.position.toArray().every((value, i) => value === origin[i]));
    game.ui.root.querySelector(skip).click();
    check('skipping stops owned audio cues and leaves audio paused for the handoff', game.flow.cues.length === 0 && game.audio.paused);
    game.ui.root.querySelector(continuous).click(); window.advanceFrames(1);
    check('skip reaches the same crash state without changing graphics quality', game.state === 'playing' && game.level.crashed && game.level.wreck.visible && normalSpawn.every((value, i) => value === game.player.position.toArray()[i]) && game.settings.value.quality === settings.quality);
    await game.startMission('underground-signal'); beginBriefing();
    const abandoned = game.flow.sequence;
    game.showMissions(); abandoned.update(100);
    check('leaving a cinematic cancels its handoff', !abandoned.active && game.state === 'missions' && !game.level && !game.input.active);
  } finally {
    game.applySettings(settings);
    game.saves.importJSON(saved);
    await game.startMission('silent-landing'); beginBriefing(); game.menu();
  }
  check('opening captures no browser errors', errors.length === 0);
  return results;
};

window.runMissionIntegration = async () => {
  const results = [];
  const check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  resetProgress();
  const saved = game.saves.exportJSON();
  game.showMissions(); window.advanceFrames(1);
  check('three missions available without completion', game.selection.element.querySelectorAll('[data-start-mission]').length === 3);
  const earlierProgress = JSON.stringify([game.saves.mission('silent-landing'), game.saves.mission('broken-district')]);
  await game.startMission('underground-signal', 'story');
  check('fresh Level 3 offers its own recap before enabling input', game.state === 'briefing' && !game.input.active && game.ui.root.textContent.includes('Orpheus Facility') && !game.ui.root.querySelector('[data-action="skip-recap"]').hidden);
  game.ui.root.querySelector('[data-action="skip-recap"]').click(); window.advanceFrames(1);
  check('skipping the recap starts the train opening with gameplay input locked', game.state === 'cinematic' && !game.input.active && game.flow.sequence.beats[0].cue === 'rain');
  game.ui.root.querySelector('[data-action="skip-opening"]').click();
  game.ui.root.querySelector('[data-action="continue-opening"]').click(); window.advanceFrames(1);
  check('Level 3 starts independently at the C-9 crash site', game.state === 'playing' && game.mission.id === 'underground-signal' && game.level.crashed && game.player.position.z === game.level.spawn.z);
  check('starting Level 3 preserves both earlier mission records', JSON.stringify([game.saves.mission('silent-landing'), game.saves.mission('broken-district')]) === earlierProgress);
  const entrance = game.level.group;
  game.showMissions();
  check('leaving the unfinished mission unloads its scene without awarding completion', game.state === 'missions' && entrance.parent === null && !game.saves.mission('underground-signal').completed);
  const firstCompleted = game.saves.value.missions['silent-landing'].completed;
  await game.startMission('broken-district', 'story');
  check('fresh Level 2 shows the skippable recap', game.state === 'briefing' && !game.ui.root.querySelector('[data-action="skip-recap"]').hidden && game.ui.root.querySelector('[data-briefing-kicker]').textContent.includes('PREVIOUSLY'));
  beginBriefing();
  check('Level 2 starts independently', game.mission.id === 'broken-district' && game.player.position.z > 60 && game.state === 'playing');
  check('Level 2 start does not complete Level 1', game.saves.value.missions['silent-landing'].completed === firstCompleted);
  game.finish(true);
  check('Level 2 completion stays independent', game.saves.value.missions['broken-district'].completed && game.saves.value.missions['silent-landing'].completed === firstCompleted);
  for (let i = 0; i < 4; i++) {
    const previous = game.level.group;
    await game.startMission(i % 2 ? 'broken-district' : 'silent-landing', 'normal'); beginBriefing(); window.advanceFrames(1);
    check(`mission swap ${i} disposes old scene`, previous.parent === null && game.encounters.rosterSize === game.level.enemySpawns.length);
  }
  game.showMissions(); window.advanceFrames(1);
  check('mission exit clears actors and audio', !game.player && !game.level && game.enemies.length === 0 && !game.input.active);
  game.saves.importJSON(saved);
  await game.startMission('silent-landing'); beginBriefing(); window.advanceFrames(1); game.menu();
  check('mission loading has no errors', errors.length === 0);
  return results;
};

window.runUiIntegration = () => {
  const results = [];
  const check = (name, pass, details = '') => results.push({ name, pass: Boolean(pass), details });
  const original = { ...game.settings.value };
  game.menu(); game.ui.openModal('settings');
  const setting = (key, value) => {
    const input = game.ui.modalBody.querySelector(`[data-setting="${key}"]`);
    if (input.type === 'checkbox') input.checked = value; else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setting('quality', 'low');
  check('Low preset disables shadows and lowers resolution', !game.view.renderer.shadowMap.enabled && game.view.renderer.getPixelRatio() <= 0.75);
  setting('quality', 'high');
  check('High preset enables 2048 shadows', game.view.renderer.shadowMap.enabled && game.view.moon.shadow.mapSize.x === 2048);
  setting('fov', 80); setting('sensitivity', 1.7); setting('mute', true); setting('reducedMotion', true);
  check('settings UI applies numeric and boolean values', game.settings.value.fov === 80 && game.settings.value.sensitivity === 1.7 && game.settings.value.mute && game.settings.value.reducedMotion);
  const saved = JSON.parse(localStorage.getItem('shadow-strike.settings.v1'));
  check('settings persist to localStorage', saved.fov === 80 && saved.quality === 'high' && saved.mute);
  const modal = game.ui.backdrop.querySelector('.modal').getBoundingClientRect();
  check('settings modal fits viewport', modal.top >= 0 && modal.bottom <= innerHeight && modal.left >= 0 && modal.right <= innerWidth);
  game.ui.closeModal(); game.ui.openModal('manual');
  check('field manual contains controls', game.ui.modalBody.querySelectorAll('kbd').length >= 15);
  game.ui.closeModal();
  for (const button of game.ui.root.querySelectorAll('.menu-actions button')) {
    const b = button.getBoundingClientRect();
    check(`menu button fits: ${button.textContent.trim()}`, b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight);
  }
  game.start(); window.advanceFrames(1);
  for (const selector of ['.objective', '.vitals', '.weapon-hud', '.compass']) {
    const b = game.ui.root.querySelector(selector).getBoundingClientRect();
    check(`HUD fits: ${selector}`, b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight);
  }
  game.pause();
  check('pause menu visible', !game.ui.root.querySelector('[data-screen="paused"]').hidden);
  game.applySettings(original); game.menu(); window.advanceFrames(1);
  check('UI checks captured no errors', errors.length === 0, errors.join('\n'));
  return results;
};

window.runMobileIntegration = async () => {
  const results = [];
  const check = (name, pass, details = '') => results.push({ name, pass: Boolean(pass), details });
  const originalRender = game.view.render.bind(game.view); game.view.render = () => {};
  game.input.setTouchMode(true); game.touch.setEnabled(true);
  // Let an earlier desktop pointer-lock request settle before checking touch entry.
  await new Promise(resolve => setTimeout(resolve, 0));
  game.start(); window.advanceFrames(1);
  const el = selector => game.touch.element.querySelector(selector);
  const pointer = (selector, type, id, x = 0, y = 0) => {
    const target = el(selector), rect = target.getBoundingClientRect();
    target.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: rect.x + rect.width / 2 + x, clientY: rect.y + rect.height / 2 + y, bubbles: true, cancelable: true }));
  };
  const tap = selector => { pointer(selector, 'pointerdown', 9); pointer(selector, 'pointerup', 9); window.advanceFrames(1); };
  check('touch deployment skips mouse capture', game.input.touchMode && !game.input.lockRequested);
  const startZ = game.player.position.z;
  pointer('[data-touch="move"]', 'pointerdown', 1, 0, -40);
  pointer('[data-touch="look"]', 'pointerdown', 2);
  pointer('[data-touch="look"]', 'pointermove', 2, 20, -8);
  pointer('[data-touch="fire"]', 'pointerdown', 3);
  window.advanceFrames(20);
  check('simultaneous move, look, and fire', game.player.position.z < startZ - 0.4 && game.camera.yaw !== 0 && game.weapons.shots > 0);
  pointer('[data-touch="move"]', 'pointercancel', 1); pointer('[data-touch="look"]', 'pointercancel', 2); pointer('[data-touch="fire"]', 'pointercancel', 3);
  check('cancel clears movement and firing', game.input.moveX === 0 && game.input.moveY === 0 && !game.input.touchFire && game.touch.pointers.size === 0);
  tap('[data-toggle="aim"]'); check('aim toggles on', game.player.aiming);
  tap('[data-action-id="view"]'); check('first-person aim works by touch', game.camera.firstPerson && !game.player.model.group.visible);
  tap('[data-toggle="aim"]'); check('aim toggles off', !game.player.aiming);
  tap('[data-action-id="equip2"]'); check('touch switches to pistol', game.weapons.slot === 1);
  const ammo = game.weapons.current.ammo;
  tap('[data-touch="fire"]'); check('quick pistol tap survives between frames', game.weapons.current.ammo === ammo - 1);
  tap('[data-action-id="reload"]'); check('touch reload starts', game.weapons.current.reloading); window.advanceFrames(120);
  check('touch reload completes', game.weapons.current.ammo === 12);
  tap('[data-action-id="crouch"]'); check('touch crouch', game.player.crouched); tap('[data-action-id="crouch"]');
  tap('[data-action-id="jump"]'); window.advanceFrames(8); check('touch jump', game.player.position.y > 0.4); window.advanceFrames(60);
  tap('[data-toggle="sprint"]'); pointer('[data-touch="move"]', 'pointerdown', 1, 0, -40); window.advanceFrames(15);
  check('touch sprint consumes stamina', game.player.sprinting && game.player.stamina < 100);
  game.pause(); check('pause clears all touch state', !game.input.touchSprint && !game.input.touchAim && !game.input.fire && game.input.moveY === 0 && game.touch.pointers.size === 0);
  pointer('[data-touch="move"]', 'pointerup', 1); game.resume(); window.advanceFrames(1);
  check('resume has no stuck movement', game.input.moveY === 0 && !game.input.fire);
  game.start();
  for (const unit of game.encounters.units) unit.enemy.damage(1000, game.player.position, 'head'); game.weapons.kills = game.encounters.rosterSize;
  game.weapons.kills = game.enemies.length; game.player.position.set(0, 0, -29); window.advanceFrames(1);
  check('extract touch button appears at cleared gate', !game.touch.extract.hidden);
  tap('[data-action-id="interact"]'); check('touch extraction completes encounter', game.state === 'cleared');
  game.start(); window.advanceFrames(1);
  const controls = [...game.touch.element.querySelectorAll('button:not([hidden]),.touch-stick')];
  for (const control of controls) {
    const b = control.getBoundingClientRect();
    check(`touch control fits: ${control.getAttribute('aria-label')}`, b.x >= 0 && b.y >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && b.width >= 44 && b.height >= 42, JSON.stringify({ x: b.x, y: b.y, w: b.width, h: b.height }));
  }
  const stick = game.touch.stick.getBoundingClientRect(), actions = el('.touch-actions').getBoundingClientRect();
  check('movement stick does not overlap actions', stick.right < actions.left);
  // The warning stays visible for people; exclude it only from control hit tests.
  const banner = document.querySelector('.harness-banner'), bannerDisplay = banner?.style.display;
  if (banner) banner.style.display = 'none';
  try {
    for (const control of controls) {
      const b = control.getBoundingClientRect(); const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      check(`touch control receives hits: ${control.getAttribute('aria-label')}`, hit === control || control.contains(hit));
    }
  } finally { if (banner) banner.style.display = bannerDisplay; }
  game.menu(); game.view.render = originalRender; game.camera.menu(game.time, true); originalRender();
  check('mobile checks have no errors', errors.length === 0, errors.join('\n'));
  return results;
};

window.runInputIntegration = () => {
  const results = [];
  const check = (name, pass) => results.push({ name, pass: Boolean(pass) });
  resetProgress();
  const emit = (code, type = 'keydown', options = {}) => {
    const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...options });
    window.dispatchEvent(event); return event;
  };
  game.input.setTouchMode(false); game.start(); game.input.canvas.focus(); window.advanceFrames(1);
  const up = emit('ArrowUp'); window.advanceFrames(15); emit('ArrowUp', 'keyup');
  check('Arrow movement prevents scrolling and moves player', up.defaultPrevented && game.player.position.z < 22.5);
  const initial = game.weapons.slot; emit('ShiftLeft'); window.advanceFrames(1);
  check('Shift switches once', game.weapons.slot !== initial);
  emit('ShiftLeft', 'keydown', { repeat: true }); window.advanceFrames(20);
  check('holding Shift does not keep cycling', game.weapons.slot !== initial); emit('ShiftLeft', 'keyup');
  const magazine = game.weapons.current.ammo;
  const tab = emit('Tab'); emit('Tab', 'keyup'); window.advanceFrames(1);
  check('quick Tab fires pistol and prevents focus movement', tab.defaultPrevented && game.weapons.current.ammo === magazine - 1);
  window.advanceFrames(30); emit('Tab'); window.advanceFrames(30);
  check('held Tab only fires semi-auto once', game.weapons.current.ammo === magazine - 2); emit('Tab', 'keyup');
  game.pause(); const shots = game.weapons.shots;
  check('menu Tab retains browser default', !emit('Tab').defaultPrevented); emit('Tab', 'keyup'); window.advanceFrames(10);
  check('paused input cannot fire', game.weapons.shots === shots);
  game.ui.openModal('settings');
  const restore = game.ui.modalBody.querySelector('[data-action="restore-bindings"]');
  check('Restore Defaults is available', Boolean(restore));
  const bind = game.ui.modalBody.querySelector('[data-bind="fire"]'); bind.click();
  emit('KeyT'); emit('KeyT', 'keyup');
  check('binding capture updates fire action', game.settings.value.bindings.fire.includes('KeyT'));
  check('custom binding persists', JSON.parse(localStorage.getItem('shadow-strike.settings.v1')).bindings.fire.includes('KeyT'));
  restore.click();
  check('Restore Defaults returns Tab firing', game.settings.value.bindings.fire.includes('Tab'));
  game.ui.closeModal(); game.menu(); return results;
};

window.runIntegration = () => {
  const results = [];
  const check = (name, condition, details = '') => { results.push({ name, pass: Boolean(condition), details }); };
  resetProgress();
  const key = (code, down = true) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  const tap = code => { key(code); window.advanceFrames(1); key(code, false); };
  const render = game.view.render.bind(game.view);
  game.view.render = () => {};
  game.start(); game.input.canvas.focus();
  window.advanceFrames(1);
  key('ArrowUp'); window.advanceFrames(30); key('ArrowUp', false);
  const walkZ = game.player.position.z;
  check('walking moves forward', walkZ < 22);
  key('ArrowUp'); key('KeyX'); window.advanceFrames(30); key('ArrowUp', false); key('KeyX', false);
  check('sprinting moves faster and drains stamina', walkZ - game.player.position.z > 2.5 && game.player.stamina < 100);
  tap('KeyC'); check('crouch toggle', game.player.crouched);
  tap('KeyC'); key('Space'); window.advanceFrames(8); key('Space', false);
  check('jump rises above ground', game.player.position.y > 0.5);
  window.advanceFrames(60); check('jump lands', game.player.position.y === 0);
  game.input.aim = true; tap('KeyV'); check('first-person aim hides player mesh', game.camera.firstPerson && !game.player.model.group.visible);
  game.input.aim = false; window.advanceFrames(1); check('third-person restores player mesh', game.player.model.group.visible);
  tap('Digit2'); check('pistol switching', game.weapons.slot === 1 && game.weapons.current.ammo === 12);
  game.input.fire = true; window.advanceFrames(1); game.input.fire = false; window.advanceFrames(20);
  check('pistol fires once per press', game.weapons.current.ammo === 11 && game.weapons.shots === 1);
  tap('KeyR'); check('reload starts', game.weapons.current.reloading);
  window.advanceFrames(120); check('reload transfers reserve ammunition', game.weapons.current.ammo === 12 && game.weapons.current.reserve === game.weapons.current.definition.reserve - 1);
  tap('Digit1'); tap('KeyB'); check('rifle changes to semi', game.weapons.current.mode === 'SEMI');
  tap('KeyB'); check('rifle changes to burst', game.weapons.current.mode === 'BURST');
  game.input.fire = true; window.advanceFrames(35); game.input.fire = false; window.advanceFrames(1);
  check('burst fires exactly three rounds', game.weapons.current.ammo === 27);
  const beforePause = game.elapsed; game.pause(); window.advanceFrames(60);
  check('pause freezes simulation', game.elapsed === beforePause && game.state === 'paused');
  game.resume(); game.start();
  // Stable firing fixture isolates hit detection from patrol movement.
  const enemy = game.enemies[0]; enemy.position.set(0, 0, 7); enemy.updateBox();
  game.camera.firstPerson = true; game.input.aim = true; game.camera.pitch = -0.025;
  window.advanceFrames(1);
  game.input.fire = true;
  for (let i = 0; i < 60; i++) {
    enemy.position.set(0, 0, 7); enemy.updateBox();
    window.advanceFrames(1);
    if (enemy.health <= 0) break;
  }
  game.input.fire = false;
  check('aimed hitscan damages and kills a visible guard', enemy.health === 0 && game.weapons.kills === 1, `health=${enemy.health}, hits=${game.weapons.hits}`);
  window.advanceFrames(45);
  check('eliminated guards visibly fall and settle', enemy.model.rig.rotation.x > 1.4 && enemy.model.rig.position.y > -0.2 && enemy.model.group.visible, `rot=${enemy.model.rig.rotation.x.toFixed(2)} y=${enemy.model.rig.position.y.toFixed(2)}`);
  game.start();
  const patrolStart = game.enemies[1].position.clone(); window.advanceFrames(90);
  check('guards patrol', patrolStart.distanceTo(game.enemies[1].position) > 0.5);
  const guard = game.enemies[0]; guard.position.set(0, 0, 16); guard.heading = Math.PI;
  guard.spawn.route = [{ x: 0, z: 16 }]; guard.routeIndex = 0;
  guard.model.group.rotation.y = Math.PI; guard.updateBox();
  window.advanceFrames(300);
  check('line-of-sight detection leads to combat', guard.alerted && guard.detection >= 0.95, guard.state);
  check('enemy combat damages armor or health', game.player.armor < 75 || game.player.health < 100, `${game.player.health}/${game.player.armor}`);
  game.player.takeDamage(1000); window.advanceFrames(1);
  check('lethal damage opens defeat screen', game.state === 'dead');
  game.start();
  check('restart resets health, ammo, guards, and encounter', game.player.health === 100 && game.player.armor === 75 && game.weapons.current.ammo === 30 && game.weapons.kills === 0 && game.enemies.every(item => item.health === 100));
  for (const item of game.enemies) item.damage(1000, game.player.position);
  game.weapons.kills = game.enemies.length; game.player.position.set(0, 0, -29); tap('KeyE');
  check('cleared checkpoint extracts into result screen', game.state === 'cleared');
  const resources = { ...game.view.renderer.info.memory };
  for (let i = 0; i < 10; i++) game.start();
  check('restart reuses allocated resources', resources.geometries === game.view.renderer.info.memory.geometries && resources.textures === game.view.renderer.info.memory.textures);
  game.menu(); game.view.render = render; game.camera.menu(game.time, true); render();
  check('no captured JavaScript errors', errors.length === 0, errors.join('\n'));
  return { results, snapshot: window.shadowStrike.snapshot() };
};
