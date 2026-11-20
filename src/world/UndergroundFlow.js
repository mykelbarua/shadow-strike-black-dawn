import { MissionFlow } from './MissionFlow.js';
import { MissionSequence, signalOpening } from './MissionSequence.js';
import { CRASH_ITEMS, CRASH_STAGES, insideTractionHazard, applyCrashInteraction } from './UndergroundSurvival.js';
import { hasLineOfSight, overlaps } from './Collision.js';
import { PLATFORM_STAGE, PLATFORM_ITEMS } from './PlatformZero.js';
import { undergroundFloor, discoverAreas, refreshUndergroundNavigation } from './UndergroundNavigation.js';
import { ECHO_STAGE, ECHO_ITEMS, chooseTunnel, inEchoGas } from './EchoTunnels.js';
import { SURVIVOR_STAGE, SURVIVOR_ITEMS, SURVIVOR_CHOICES, commitSurvivor, handoffWeapon } from './SurvivorShelter.js';
import { MissionDecision } from '../ui/MissionDecision.js';
import { TacticalGear, GEAR } from './TacticalGear.js';
import { SIGNAL_STAGE, SIGNAL_ITEMS, collectFragment } from './SignalChamber.js';
import { BREACH_STAGE, BREACH_ITEMS, disableNode, nodesComplete } from './ContainmentBreach.js';
import { FALSE_MAYA_STAGE, FALSE_MAYA_ITEM, FALSE_MAYA_BEATS, recordRevelation, drawFalseMaya } from './FalseMaya.js';
import { KADE_STAGE, KADE_ITEMS, KADE_PHASES } from './WardenKade.js';
import { RELAY_STAGE, RELAY_ITEM, RELAY_OPTIONS, relayOutcome, commitRelay } from './FinalRelay.js';
import { ENDING_STAGE, ENDING_ITEM, ENDING_BEATS, undergroundReport } from './UndergroundEnding.js';
import { FIELD_SUPPLIES, FIELD_GUNS, buildFieldSupplies, refillCache, recoveredLoadout } from './FieldSupplies.js';

export class UndergroundFlow extends MissionFlow {
  constructor(game) {
    super(game);
    this.cues = [];
    this.decision = new MissionDecision(game);
    this.gear = new TacticalGear(this);
    this.itemsGear = [
      { id: 'shelter-kit', type: 'kit', label: 'Collect optional tactical kit and filter mask', x: 6, y: -3, z: -151 },
      { id: 'battery-crate', type: 'battery', label: 'Replace flashlight battery', x: -5, y: -3, z: -147 },
    ];
    this.stages = [...CRASH_STAGES, PLATFORM_STAGE, ECHO_STAGE, SURVIVOR_STAGE, SIGNAL_STAGE, BREACH_STAGE, FALSE_MAYA_STAGE, KADE_STAGE, RELAY_STAGE, ENDING_STAGE];
    this.items = [...CRASH_ITEMS, ...PLATFORM_ITEMS, ...ECHO_ITEMS, ...SURVIVOR_ITEMS, ...SIGNAL_ITEMS, ...BREACH_ITEMS, FALSE_MAYA_ITEM, ...KADE_ITEMS, RELAY_ITEM, ENDING_ITEM, ...this.itemsGear, ...FIELD_SUPPLIES['underground-signal'], ...FIELD_GUNS].map(item => ({ ...item }));
    buildFieldSupplies(game.level, this.items.filter(item => ['ammo-cache', 'field-gun'].includes(item.type)));
    this.openingKey = event => {
      if (event.code === 'Escape' && game.state === 'cinematic') {
        event.preventDefault(); game.pause();
      }
    };
    window.addEventListener('keydown', this.openingKey);
  }

  stopCues() {
    for (const cue of this.cues || []) this.game.audio.stopCue(cue);
    this.cues = [];
  }

  restart() {
    super.restart();
    this.sequence?.cancel(); this.stopCues();
    this.ready = false; this.openingPaused = false;
    this.game.level.setPostCrash(true);
    Object.assign(this.flags, this.game.saves.mission(this.game.mission.id).choices);
    this.game.level.syncSurvival(this.flags);
    this.hazardCooldown = 0; this.tagTime = 0; this.knownAreas = new Set();
    for (const tag of this.game.level.platformTags) tag.visible = false;
    this.equipment = ['flashlight', 'bandage', 'damaged-radio']; this.battery = 100;
    if (this.gear) this.gear = new TacticalGear(this);
    for (const subject of this.game.level.subjects) subject.reset();
    this.game.level.kade.reset();
    this.turretTimer = 2; this.ambientTimer = 3;
  }

  prepareLoadout(restoring = false) {
    const g = this.game, ids = recoveredLoadout(this.flags, g.saves.mission(g.mission.id).choices);
    g.weapons.suppressedIds = new Set(this.flags['maintenance-cache'] ? ['hornet'] : []);
    g.weapons.equipped = ids.map(id => g.weapons.states.findIndex(state => state.definition.id === id)).filter(index => index >= 0);
    g.weapons.slot = 0;
    g.player.model.setWeapon(g.weapons.current.definition.kind);
    if (!restoring) {
      const pistol = g.weapons.states.find(state => state.definition.id === 'vesper');
      pistol.ammo = 12; pistol.reserve = 48; g.player.armor = 20;
      for (const state of g.weapons.states) if (!ids.includes(state.definition.id)) { state.ammo = 0; state.reserve = 0; }
    }
  }

  recordCarriedWeapons() {
    for (const key of Object.keys(this.flags)) if (key.startsWith('carried-')) delete this.flags[key];
    for (const index of this.game.weapons.equipped) this.flags[`carried-${this.game.weapons.states[index].definition.id}`] = true;
  }

  recoverGun(id, ammunition) {
    const g = this.game, index = g.weapons.states.findIndex(state => state.definition.id === id);
    if (index < 0 || g.saves.mission(g.mission.id).choices[`given-${id}`]) { g.ui.showToast('That weapon was committed to the survivors.'); return false; }
    const state = g.weapons.states[index], sidearm = state.definition.category === 'Pistol';
    const slots = g.weapons.equipped.filter(slot => !g.weapons.states[slot].definition.melee && (g.weapons.states[slot].definition.category === 'Pistol') === sidearm);
    if (!g.weapons.equipped.includes(index)) {
      if (slots.length >= (sidearm ? 1 : 2)) {
        const replaced = slots.includes(g.weapons.equipped[g.weapons.slot]) ? g.weapons.equipped[g.weapons.slot] : slots[0];
        g.weapons.equipped = g.weapons.equipped.filter(slot => slot !== replaced);
      }
      g.weapons.equipped.unshift(index);
    }
    state.ammo = ammunition?.ammo ?? state.definition.magazineSize;
    state.reserve = ammunition?.reserve ?? state.definition.reserve;
    g.weapons.slot = g.weapons.equipped.indexOf(index); state.reloadTime = 0; state.cooldown = 0;
    g.player.model.setWeapon(state.definition.kind); this.recordCarriedWeapons();
    g.ui.showToast(`${state.definition.name} recovered · ${state.ammo} loaded / ${state.reserve} reserve.`);
    return true;
  }

  beginOpening(withRecap) {
    this.beginSequence(signalOpening(withRecap), false);
  }

  beginSequence(beats, revelation = false) {
    const g = this.game, ending = revelation === 'ending';
    this.sequenceKind = ending ? 'ending' : revelation ? 'revelation' : 'opening';
    this.stopCues();
    if (!revelation) g.level.setPostCrash(false);
    g.state = 'cinematic';
    g.input.active = false;
    g.player.model.group.visible = false;
    g.ui.setScreen('cinematic');
    this.openingPanel = g.ui.root.querySelector('[data-screen="cinematic"]');
    this.skipButton = this.openingPanel.querySelector('[data-action="skip-opening"]');
    this.continueButton = this.openingPanel.querySelector('[data-action="continue-opening"]');
    const speaker = this.openingPanel.querySelector('[data-sequence-speaker]');
    const line = this.openingPanel.querySelector('[data-sequence-line]');
    this.skipButton.hidden = false;
    this.continueButton.hidden = true;
    this.skipButton.focus();
    g.audio.setPaused(false);
    g.audio.start();
    this.sequence = new MissionSequence(beats, beat => {
      speaker.textContent = beat.speaker;
      line.textContent = beat.text;
      let cue;
      if (beat.cue === 'radio') cue = g.audio.noise(0.35, 0.23, 1200);
      if (beat.cue === 'rail') cue = g.audio.tone(68, 1.1, 0.14, 'triangle', 40);
      if (beat.cue === 'crash') cue = g.audio.noise(0.7, 0.6, 350);
      if (beat.cue === 'rain') cue = g.audio.noise(1.4, 0.22, 800);
      if (cue) this.cues.push(cue);
    }, (beat, progress, dt = 0) => {
      if (ending) { g.view.camera.position.set(2, -1.2, -353); g.view.camera.lookAt(0, -1, -364); }
      else if (revelation) drawFalseMaya(g.level, g.view.camera, beat, progress, g.settings.value);
      else g.level.drawOpening(g.view.camera, beat.shot, progress, g.settings.value, dt);
    }, () => {
      this.stopCues();
      if (ending) this.flags['ending-seen'] = true;
      else if (revelation) { recordRevelation(this.flags); this.stage = 8; this.pendingCheckpoint = true; }
      else { g.level.setPostCrash(true); g.player.position.set(g.level.spawn.x, g.level.spawn.y, g.level.spawn.z); }
      this.ready = true;
      this.skipButton.hidden = true;
      this.continueButton.hidden = false;
      this.continueButton.focus();
      speaker.textContent = ending ? 'SIEGE OF IRON HARBOR / NEXT' : revelation ? 'SYNTHETIC SIGNAL EXPOSED' : 'THE DERAILMENT';
      line.textContent = ending ? 'The Underground Signal is complete. Iron Harbor and the retained relay outcome are next.' : revelation ? 'The projection was false. A live Maya transmission warned Vale about Kade. Vale’s identity remains unverified.' : 'Vale regains consciousness in the damaged carriage.';
      if (!revelation) g.level.drawOpening(g.view.camera, 'crash', 1, g.settings.value, 0);
      g.audio.setPaused(true);
    });
  }

  updateOpening(dt) {
    if (!document.hidden && !this.openingPaused) this.sequence?.update(dt);
  }
  pauseOpening() {
    if (this.game.state !== 'cinematic') return false;
    this.openingPaused = true;
    this.game.state = 'paused';
    this.game.audio.setPaused(true);
    this.game.ui.setScreen('paused');
    return true;
  }
  resumeOpening() {
    this.openingPaused = false;
    this.game.state = 'cinematic';
    this.game.ui.setScreen('cinematic');
    this.game.audio.setPaused(this.ready);
    (this.ready ? this.continueButton : this.skipButton).focus();
  }
  skipOpening() { if (this.game.state === 'cinematic') this.sequence?.skip(); }
  continueOpening() {
    if (!this.ready || this.game.state !== 'cinematic') return;
    this.ready = false;
    if (this.sequenceKind === 'ending') { this.completeUnderground(); return; }
    this.game.camera.reset();
    this.game.enterMission();
  }

  dispose() {
    this.sequence?.cancel(); this.stopCues(); this.decision?.dispose();
    window.removeEventListener('keydown', this.openingKey);
    super.dispose();
  }
  get exitReady() { return this.stage >= 2 && this.game.encounters.stageClear(1); }

  get target() {
    const stage = this.stages[Math.min(this.stage, this.stages.length - 1)];
    return { ...stage, label: stage.objective };
  }

  interact() {
    const g = this.game, item = this.currentItem;
    if (!item && g.nearExit) {
      if (!this.exitReady) { g.ui.showToast('Recover the primary weapon and secure the service access first.'); return; }
      if (this.stage === 2) {
        this.stage = 3; this.pendingCheckpoint = true;
        g.ui.radio('VALE: Platform Zero. Medical transfers, armed escorts. Ventilation west; maintenance rises to the east.', 9);
        g.map.routeTimer = 0;
      }
      return;
    }
    if (!item || this.flags[item.id]) return;
    if (item.type === 'ammo-cache') {
      const rounds = refillCache(g.weapons, item.ammunition);
      if (!rounds) { g.ui.showToast('Carried ammunition is full. Cache left for later.'); return; }
      this.flags[item.id] = true; item.mesh.visible = false;
      g.ui.showToast(`Ammunition recovered: ${rounds} rounds for carried weapons.`); return;
    }
    if (item.type === 'field-gun') {
      if (!this.recoverGun(item.weaponId)) return;
      this.flags[item.id] = true; item.mesh.visible = false; return;
    }
    if (item.type === 'ending') { if (relayOutcome(g.saves.mission(g.mission.id).choices) && this.flags['kade-defeated']) this.beginSequence(ENDING_BEATS, 'ending'); else g.ui.showToast('Commit a relay outcome before boarding the elevator.'); return; }
    if (item.type === 'final-relay') { this.offerRelay(); return; }
    if (item.type === 'kade-panel') {
      if (this.stage === 9 && g.level.kade.counter(item.phase)) {
        g.ui.showToast(`Counter successful. ${KADE_PHASES[g.level.kade.phase]} / ${g.level.kade.health} armor integrity. Controls recharge in 5s.`);
        if (g.level.kade.finished) this.finishKade();
      } else g.ui.showToast('Use the control matching Kade’s phase after its five-second recharge.');
      return;
    }
    if (item.type === 'false-maya') {
      if (nodesComplete(this.flags) && !this.flags['false-maya-complete']) this.beginSequence(FALSE_MAYA_BEATS, true);
      return;
    }
    if (item.type === 'node' && this.stage === 7) {
      if (!disableNode(this.flags, item.node)) return;
      if (item.node === 'amplifier') for (const subject of g.level.subjects) if (subject.outcome === 'conditioned') subject.outcome = 'released';
      g.level.syncSurvival(this.flags); refreshUndergroundNavigation(g);
      g.ui.radio(`${item.node.toUpperCase()} OFFLINE: ${item.node === 'cooling' ? 'Floor vents are safe.' : item.node === 'amplifier' ? 'Conditioning interrupted. Subjects retain their own choices.' : 'Security turret powered down.'}`, 8);
      if (nodesComplete(this.flags)) { this.flags['breach-complete'] = true; this.pendingCheckpoint = true; }
      return;
    }
    if (item.type === 'redirect') { if (this.flags['node-security']) { this.flags['turret-redirect'] = true; g.ui.showToast('Turret redirected: Dominion security roster only. Subjects excluded.'); } return; }
    if (SIGNAL_ITEMS.some(entry => entry.id === item.id)) {
      if (this.stage < 6) return;
      if (item.type === 'relay-terminal' && !this.flags['vale-recording']) { g.ui.showToast('Recover the restricted VALE recording before accessing the relay.'); return; }
      if (this.flags[item.id]) return;
      this.flags[item.id] = true;
      if (item.type === 'fragment') collectFragment(this.evidence, item.id);
      else if (item.type === 'vale-recording') this.evidence.push(item.id);
      g.saves.setMission(g.mission.id, { evidence: [...new Set([...g.saves.mission(g.mission.id).evidence, ...this.evidence])] });
      g.ui.radio(item.type === 'fragment' ? `MEMORY / UNVERIFIED: ${item.text}` : item.type === 'vale-recording' ? 'VALE / RESEARCH RECORD: The subject answers to Vale. Whether this identity predates induction remains unresolved. Do not treat recognition as proof of origin.' : 'RELAY: Unauthorized memory archive access detected. Containment protocol armed.', 12);
      if (item.type === 'relay-terminal') this.stage = 7;
      this.pendingCheckpoint = true; return;
    }
    if (item.type === 'kit' && !this.flags[item.id]) { this.flags[item.id] = true; this.gear.stock(); g.ui.showToast(`${g.input.bindingLabel('gear')} / GEAR opens optional equipment.`); return; }
    if (item.type === 'battery' && !this.flags[item.id]) { this.flags[item.id] = true; this.battery = 100; g.ui.showToast('Flashlight battery replaced.'); return; }
    if (item.type === 'survivors') { this.offerSurvivors(); return; }
    if (item.type === 'shelter-exit') { g.ui.radio(this.flags['survivors-surface'] ? 'VOSS: Surface route is clear. We remember what you did. VALE: Keep moving. I am going to Orpheus.' : this.flags['survivors-handoff'] ? 'NIA: We can defend the shelter now. VALE: Stay behind the bulkhead. I will shut down the signal.' : 'TOMAS: Then find the source. Make sure the next decision is ours.', 10); return; }
    if (PLATFORM_ITEMS.some(entry => entry.id === item.id) && this.stage < 3) return;
    if (ECHO_ITEMS.some(entry => entry.id === item.id) && this.stage < 4) return;
    if (item.type === 'route') {
      if (!chooseTunnel(this.flags, item.id)) return;
      g.saves.setMission(g.mission.id, { choices: { ...g.saves.mission(g.mission.id).choices, [item.id]: true } });
      g.ui.showToast(item.id === 'route-blue' ? 'Blue Door selected. Gas cycles: wait for teal or keep to the right walkway.' : 'Maintenance route selected. Follow the cyan lamps to the junction.');
      return;
    }
    if (item.type === 'platform-exit' && !g.encounters.stageClear(3)) { g.ui.showToast('Secure the transfer hall before opening decontamination.'); return; }
    if (!applyCrashInteraction(this, item.id)) return;
    if (item.type === 'echo-supply') { g.weapons.resupply('pistol', 18); g.player.health = Math.min(100, g.player.health + 20); }
    if (item.type === 'suppressed') {
      this.recoverGun('hornet', { ammo: 32, reserve: 128 });
      g.weapons.suppressedIds.add('hornet');
    }
    if (item.type === 'junction') { this.stage = 5; this.flags['echo-complete'] = true; this.pendingCheckpoint = true; g.ui.radio('VALE: Shelter lights. Someone survived down here.', 7); }
    if (item.type === 'camera') { this.tagTime = 8; g.ui.showToast('Transfer cameras disabled. Local patrol tags available for eight seconds.'); }
    if (item.type === 'lights') g.ui.showToast('Emergency lighting selected. Patrol visibility reduced.');
    if (item.type === 'recording') {
      this.evidence.push(item.id);
      g.saves.setMission(g.mission.id, { evidence: [...new Set([...g.saves.mission(g.mission.id).evidence, ...this.evidence])] });
      g.ui.radio(item.id === 'tunnel-evidence' ? 'TRANSFER LEDGER: subjects remember volunteering only after induction. Maintenance staff were ordered to erase the original consent forms.' : 'RESEARCH LOG: Helios does not demand obedience. It implants the memory of choosing it. Medical transfers remain conscious during induction.', 11);
    }
    if (item.type === 'platform-exit') { this.stage = 4; this.pendingCheckpoint = true; g.ui.radio('VALE: Decontamination secured. The next service tunnel leads toward the signal.', 8); }
    if (item.type === 'radio') g.ui.radio('VALE: Radio damaged. Maya’s last packet is cached: follow service access to Platform Zero.', 8);
    if (item.type === 'hatch') g.ui.showToast(`Access released. ${g.input.bindingLabel('crouch')} to crouch beneath the beam.`, 5);
    if (item.type === 'breaker') g.ui.showToast('Traction power isolated. The amber rail strip is safe.');
    if (item.type === 'soldier') {
      g.ui.radio('TRANSIT SOLDIER: They transferred patients through Platform Zero. My patrol is conditioned. Take the case. Stay clear of the security shutter.', 10);
      this.pendingCheckpoint = true;
    }
    if (item.type === 'weapon') {
      this.recoverGun('kestrel', { ammo: 30, reserve: 120 }); this.pendingCheckpoint = true;
    }
    if (item.type === 'bandage') {
      g.player.health = Math.min(100, g.player.health + 35);
      this.equipment = this.equipment.filter(id => id !== 'bandage');
      g.ui.showToast('Field bandage applied.');
    }
    g.level.syncSurvival(this.flags);
    refreshUndergroundNavigation(g);
  }

  completeUnderground() {
    const g = this.game, report = undergroundReport(this), record = g.saves.mission(g.mission.id);
    g.saves.setMission(g.mission.id, { score: Math.max(record.score, report.score), optional: { research: report.optional.research, maintenanceLedger: report.optional.maintenanceLedger, powerIsolated: report.optional.powerIsolated, subjectsSpared: report.optional.subjectsSpared } });
    g.finish(true);
    g.ui.root.querySelector('[data-hud="resultEyebrow"]').textContent = 'THE UNDERGROUND SIGNAL / COMPLETE';
    g.ui.root.querySelector('[data-hud="resultTitle"]').textContent = 'SIGNAL SILENCED';
    g.ui.root.querySelector('[data-hud="resultCopy"]').textContent = `Difficulty: ${report.difficulty} · Score: ${report.score} · Evidence: ${report.evidence.length} · Memories: ${report.optional.memories}/5. Survivors: ${report.survivor}. Subjects: ${report.subjects.released} released, ${report.subjects.stunned} stunned, ${report.subjects.killed} killed. Relay: ${report.relay}. Optional: research ${report.optional.research ? 'yes' : 'no'}, ledger ${report.optional.maintenanceLedger ? 'yes' : 'no'}, power ${report.optional.powerIsolated ? 'isolated' : 'live'}. Next: Siege of Iron Harbor.`;
  }

  offerRelay() {
    const g = this.game;
    if (!this.flags['kade-defeated']) { g.ui.showToast('Kade still controls the relay.'); return; }
    const outcome = relayOutcome(g.saves.mission(g.mission.id).choices);
    if (outcome) { this.stage = 11; g.ui.radio(`RELAY OUTCOME RETAINED: ${outcome.label}. Iron Harbor data remains committed.`, 8); return; }
    this.decision.open('THE FINAL RELAY', 'One outcome will be retained for Iron Harbor. Review the consequence, then confirm.', RELAY_OPTIONS, id => this.commitRelayDecision(id));
  }

  commitRelayDecision(id) {
    const g = this.game, record = g.saves.mission(g.mission.id);
    const choices = commitRelay(record.choices, id);
    if (!choices || !this.flags['kade-defeated']) return false;
    g.saves.setMission(g.mission.id, { choices, score: record.score + 500 });
    Object.assign(this.flags, choices); this.stage = 11; this.pendingCheckpoint = true;
    g.level.syncSurvival(this.flags);
    g.ui.radio(`RELAY COMMITTED: ${relayOutcome(choices).label}. The subjects are disconnected. Iron Harbor carryover recorded.`, 10);
    return true;
  }

  offerGear() {
    const g = this.game;
    const options = Object.entries(GEAR).map(([id, def]) => ({ id, label: `${def.label} · ${this.gear.charges[id] || 0} left · ${Math.ceil(this.gear.cooldowns[id] || 0)}s cooldown`, confirm: `${def.label}: range ${def.range}m, duration ${def.duration}s. Requires a valid local target.` }));
    this.decision.open('TACTICAL GEAR', `Battery ${Math.ceil(this.battery)}%. G / GEAR opens this menu. Flashlight retains a dim emergency light at zero charge. Optional supplies are in the shelter.`, options, id => { if (!this.gear.use(id)) g.ui.showToast('No charge, cooldown active, or no valid target in range.'); });
  }

  offerSurvivors() {
    const g = this.game;
    if (this.stage < 5 || g.player.position.z > -143 || g.enemies.some(enemy => enemy.health > 0 && enemy.alerted && enemy.position.distanceTo(g.player.position) < 18)) {
      g.ui.showToast('Speak from the safe shelter after breaking contact.'); return;
    }
    const committed = SURVIVOR_CHOICES.find(id => g.saves.mission(g.mission.id).choices[id]);
    if (committed) { g.ui.radio('VOSS: We remember your decision. The Orpheus access is to the south.', 7); return; }
    const options = [
      { id: 'survivors-surface', label: 'Mark the surface escape for the survivors', confirm: 'Voss will lead Tomas and Nia toward the surface using your route marks.' },
      { id: 'survivors-continue', label: 'Continue toward Orpheus; survivors hold shelter', confirm: 'The group will hold the shelter while Vale follows the source.' },
      { id: 'survivors-handoff', label: 'Give a primary weapon to defend the shelter', confirm: 'Choose a carried primary next. Your pistol and blade remain available.' },
    ];
    this.decision.open('THE SURVIVORS', 'Voss is a former transit medic. Tomas remembers signing consent forms twice. Nia remembers a sun that never rose. They ask whether you will help them leave, keep moving, or leave a weapon.', options, id => {
      if (id !== 'survivors-handoff') { this.commitSurvivors(id); return; }
      const primaries = g.weapons.equipped.map(index => g.weapons.states[index]).filter(state => !['Pistol', 'Melee'].includes(state.definition.category));
      if (!primaries.length) { g.ui.showToast('No primary available to hand over. Your pistol and blade stay with you.'); return; }
      this.decision.open('WEAPON HANDOFF', 'Choose one primary. Confirming removes it from carried equipment once.', primaries.map(state => ({ id: state.definition.id, label: state.definition.name, confirm: `Give ${state.definition.name} to Voss.` })), weaponId => this.commitSurvivors(id, weaponId));
    });
  }

  commitSurvivors(id, weaponId) {
    const g = this.game, choices = { ...g.saves.mission(g.mission.id).choices };
    const next = id === 'survivors-handoff' ? handoffWeapon(g.weapons.states, g.weapons.equipped, weaponId) : g.weapons.equipped;
    if (!next || !commitSurvivor(choices, id)) return;
    if (weaponId) choices[`given-${weaponId}`] = true;
    g.saves.setMission(g.mission.id, { choices });
    Object.assign(this.flags, choices);
    g.weapons.equipped = next; g.weapons.slot = 0; g.player.model.setWeapon(g.weapons.current.definition.kind);
    if (id === 'survivors-surface') for (const model of g.level.survivors) model.group.visible = false;
    this.pendingCheckpoint = true;
    g.ui.radio(id === 'survivors-surface' ? 'VOSS: We will follow your marks. Bring Maya back if you can.' : id === 'survivors-handoff' ? 'NIA: We choose to stay. Now we have a way to protect each other.' : 'TOMAS: End the signal. Give us one memory that is ours.', 9);
    if (this.safeToSave()) { this.saveCheckpoint(); this.pendingCheckpoint = false; }
  }

  get mapState() {
    const g = this.game, p = g.player.position;
    const areas = discoverAreas(g.level.mapAreas, p, this.knownAreas);
    return { floor: undergroundFloor(p), areas,
      connectors: g.level.connectors.filter(point => Math.abs(point.y - p.y) < 1.6 && Math.hypot(point.x - p.x, point.z - p.z) < 24),
      doors: [{ x: 0, y: 0, z: -20, name: this.flags['emergency-hatch'] ? 'HATCH OPEN' : 'HATCH CLOSED' },
        { x: 0, y: 0, z: -79, name: this.flags['platform-exit'] ? 'EXIT OPEN' : 'EXIT LOCKED' }].filter(point => Math.hypot(point.x - p.x, point.z - p.z) < 25),
      hazards: !this.flags['traction-breaker'] && p.z > -35 ? [{ x: 0, y: 0, z: -22.4, name: 'LIVE RAIL' }] : [] };
  }

  get activeBudget() { return this.stage < 3 || this.stage === 4 ? 4 : this.stage === 7 ? 7 : 10; }
  canActivate(unit) {
    if (Math.abs((unit.spawn.y || 0) - this.game.player.position.y) > 4) return false;
    if (!unit.spawn.section) return true;
    if (unit.spawn.section === 'containment') return this.stage >= 7 && this.game.player.position.z < -211;
    if (unit.spawn.section === 'echo') return this.stage >= 4 && this.game.player.position.z < -96 && this.game.player.position.x > 0;
    if (this.stage < 3 || this.game.player.position.z >= -30) return false;
    return hasLineOfSight({ x: unit.spawn.x, y: (unit.spawn.y || 0) + 1.6, z: unit.spawn.z }, this.game.player.eye, this.game.level.colliders)
      || Math.hypot(unit.spawn.x - this.game.player.position.x, unit.spawn.z - this.game.player.position.z) < 8;
  }

  finishKade() {
    if (this.flags['kade-defeated']) return;
    this.flags['kade-defeated'] = true; this.stage = 10; this.pendingCheckpoint = true;
    this.game.ui.radio('KADE / SHUTDOWN: You think the first memory belongs to you… [record incomplete]. MAYA: The relay is exposed. The choice must be yours.', 12);
  }

  get damageTargets() { return this.stage === 7 ? this.game.level.subjects : this.stage === 9 ? [this.game.level.kade] : []; }
  subjectTarget(range) { return this.game.level.subjects.find(subject => subject.outcome === 'conditioned' && subject.position.distanceTo(this.game.player.position) < range && hasLineOfSight(this.game.player.eye, subject.eye, this.game.level.colliders)); }
  stunSubject(subject) { subject.outcome = 'stunned'; subject.model.rig.rotation.x = .45; }

  snapshot() {
    this.recordCarriedWeapons();
    const flags = { ...this.flags };
    for (const subject of this.game.level.subjects) flags[`${subject.id}-${subject.outcome}`] = true;
    return { ...super.snapshot(), flags, version: 2, equipment: [...this.equipment, ...this.gear.encode()], battery: this.battery };
  }

  restore(snapshot) {
    const g = this.game;
    // Validate against the restored door state before mutating the mission.
    const boxes = g.level.colliders.filter(box => box !== g.level.hatchCollider && box !== g.level.platformDoorCollider && box !== g.level.containmentGateCollider);
    if (!snapshot.flags['emergency-hatch']) boxes.push(g.level.hatchCollider);
    if (!snapshot.flags['platform-exit']) boxes.push(g.level.platformDoorCollider);
    if (!nodesComplete(snapshot.flags)) boxes.push(g.level.containmentGateCollider);
    if (boxes.some(box => overlaps(snapshot.player, 0.3, 1.78, box))) throw new Error('Checkpoint intersects crash geometry.');
    g.level.syncSurvival(snapshot.flags);
    super.restore(snapshot);
    Object.assign(this.flags, g.saves.mission(g.mission.id).choices);
    g.level.syncSurvival(this.flags);
    this.equipment = snapshot.equipment.filter(id => !id.includes('/')); this.battery = snapshot.battery;
    this.gear.restore(snapshot.equipment);
    for (const subject of g.level.subjects) {
      subject.reset(); subject.outcome = ['killed','stunned','released'].find(outcome => this.flags[`${subject.id}-${outcome}`]) || 'conditioned';
      if (subject.outcome === 'killed') { subject.health = 0; subject.model.rig.rotation.x = 1.45; }
    }
    g.level.kade.reset();
    if (this.flags['kade-defeated']) { g.level.kade.health = 0; g.level.kade.finished = true; }
    this.prepareLoadout(true);
    for (const item of this.items) if (item.mesh) item.mesh.visible = !this.flags[item.id];
    this.quietTime = 0; this.pendingCheckpoint = false;
    refreshUndergroundNavigation(g);
  }

  safeToSave() {
    return this.flags['recovery-case'] && this.game.encounters.stageClear(1) && (this.stage < 3 || this.game.encounters.stageClear(3)) && (this.stage !== 7 || nodesComplete(this.flags) && this.game.encounters.stageClear(7)) && this.stage !== 9 && !insideTractionHazard(this.game.player.position, this.flags['traction-breaker']) && super.safeToSave();
  }

  update(dt) {
    const g = this.game, p = g.player;
    if (!p) return;
    g.level.runtimeSettings = g.settings.value; g.level.listenerPosition = p.position;
    this.gear.update(dt);
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) { this.ambientTimer = 6; g.audio.tone(this.stage >= 6 ? 92 : 58, 1.2, .018, 'sine', 44, Math.sin(g.time) * .5); }
    if (this.stage === 8 && this.flags['boss-unlocked'] && p.position.z < -279) {
      this.stage = 9;
      g.ui.radio('KADE: Your choices are a useful fiction. VALE: Then I will make another. Use marked arena controls; muzzle and sound identify the real Kade.', 9);
    }
    g.level.kade.update(dt, this);
    if (g.level.kade.finished && !this.flags['kade-defeated']) this.finishKade();
    for (const subject of g.level.subjects) subject.update(dt, this);
    this.turretTimer -= dt;
    if (this.stage === 7 && this.turretTimer <= 0 && !(this.gear.active.emp > 0)) {
      this.turretTimer = 2;
      if (this.flags['turret-redirect']) {
        const unit = g.encounters.active.find(entry => entry.spawn.section === 'containment' && entry.enemy.health > 0 && hasLineOfSight(g.level.turretMesh.position, entry.enemy.eye, g.level.colliders));
        if (unit) { unit.enemy.damage(35, g.level.turretMesh.position); g.effects.tracer(g.level.turretMesh.position, unit.enemy.eye); }
      } else if (!this.flags['node-security'] && p.position.z < -216 && hasLineOfSight(g.level.turretMesh.position, p.eye, g.level.colliders)) {
        g.ui.showToast('Security turret cue: break line of sight.'); p.takeDamage(6); g.effects.tracer(g.level.turretMesh.position, p.eye, true);
      }
    }
    if (this.stage === 7 && !this.flags['node-cooling'] && Math.abs(p.position.x) < 2.5 && Math.abs(p.position.z + 226) < 2.5 && this.hazardCooldown === 0) { p.takeDamage(8); this.hazardCooldown = 1.5; g.ui.damage(); }
    if (this.stage === 5 && p.position.z < -164) { this.stage = 6; this.pendingCheckpoint = true; g.map.routeTimer = 0; }
    if (g.input.consumeAction('gear')) { this.offerGear(); return; }
    this.quietTime = p.damageCooldown > 0 ? 0 : this.quietTime + dt;
    if (this.stage === 2 && p.position.z < -32 && g.encounters.stageClear(1)) { this.stage = 3; this.pendingCheckpoint = true; g.map.routeTimer = 0; }
    this.tagTime = Math.max(0, (this.tagTime || 0) - dt);
    const operator = g.encounters.units.find(unit => unit.id === 'platform-4');
    g.level.platformDrone.visible = this.stage >= 3 && Boolean(operator?.enemy.health > 0) && !this.flags['platform-camera'] && !(this.gear.active.emp > 0 || this.gear.active.jammer > 0);
    if (g.level.platformDrone.visible) {
      g.level.platformDrone.position.x = 5 + Math.sin(g.time * 0.6) * 2;
      if (p.position.z < -40 && Math.hypot(p.position.x - g.level.platformDrone.position.x, p.position.z + 60) < 12 && hasLineOfSight(g.level.platformDrone.position, p.eye, g.level.colliders)) operator.enemy.hear(p.position, 18);
    }
    g.level.platformTags.forEach((tag, i) => {
      const unit = g.encounters.units.find(entry => entry.id === `platform-${i}`);
      tag.visible = this.tagTime > 0 && unit?.active && unit.enemy.health > 0 && unit.enemy.position.distanceTo(p.position) < 18;
      if (unit) tag.position.set(unit.enemy.position.x, unit.enemy.position.y + 2.5, unit.enemy.position.z);
    });
    for (const unit of g.encounters.units) if (unit.spawn.section === 'platform') unit.enemy.visibilityScale = this.flags['platform-lights'] ? 0.6 : 1;
    if (g.input.consumeAction('flashlight')) this.light.visible = !this.light.visible;
    this.light.position.copy(p.eye); this.light.target.position.copy(p.eye).addScaledVector(g.camera.forward, 20);
    this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);
    if (this.stage >= 4 && p.position.z < -96 && !this.flags['echo-interference']) {
      this.flags['echo-interference'] = true;
      g.ui.radio('MAYA / SIGNAL BREAKUP: Blue door… no, keep the old signs. VALE: Signal is unreliable. Follow the physical route markings.', 7);
    }
    if (inEchoGas(p.position, g.time) && !this.equipment.includes('mask') && this.hazardCooldown === 0) {
      p.takeDamage(8); this.hazardCooldown = 1.5; g.ui.damage();
      g.ui.showToast('Vent discharge. Wait for teal lamps or use the clear right walkway.');
    }
    if (insideTractionHazard(p.position, this.flags['traction-breaker']) && this.hazardCooldown === 0) {
      p.takeDamage(14); g.ui.damage(); g.audio.hurt(); this.hazardCooldown = 1.2;
      g.ui.showToast('Live traction rail. Use the side walkway or isolate power.');
    }
    this.currentItem = null; let closest = 2.4;
    for (const item of this.items) {
      if (this.flags[item.id]) continue;
      const distance = Math.hypot(p.position.x - item.x, p.position.z - item.z, p.position.y - item.y);
      if (distance < 9 && !this.discovered.some(entry => entry.id === item.id)) this.discovered.push({ id: item.id, type: ['weapon', 'bandage', 'ammo-cache', 'field-gun'].includes(item.type) ? 'supply' : 'evidence', x: item.x, y: item.y, z: item.z });
      if (distance < closest && hasLineOfSight(p.eye, { x: item.x, y: item.y + 0.8, z: item.z }, g.level.colliders)) { closest = distance; this.currentItem = item; }
    }
    const key = g.input.touchMode ? 'TAP INTERACT' : `[ ${g.input.bindingLabel('interact')} ]`;
    this.prompt = this.currentItem ? `${key} ${this.currentItem.label}` : g.nearExit ? `${key} ${this.exitReady ? 'Regroup at service access' : 'Recovery and security clearance required'}` : '';
    if (g.input.consumeAction('interact')) this.interact();
    if (g.state !== 'playing') return;
    if (this.pendingCheckpoint && this.safeToSave()) { this.saveCheckpoint(); this.pendingCheckpoint = false; }
  }
}
