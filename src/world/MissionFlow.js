import * as THREE from 'three';
import { hasLineOfSight, overlaps } from './Collision.js';
import { FIELD_SUPPLIES, refillCache } from './FieldSupplies.js';

export const DISTRICT_STAGES = [
  { title: 'District Entrance', objective: 'Pass the evacuation checkpoint', x: 0, y: 0, z: 43, radio: 'ROOK / RECORDED: Arin, if you hear this, I am already inside. Aster Ward was evacuated in six hours. Nobody tested the water.' },
  { title: 'Residential Search', objective: 'Search either residence for Rook’s contact', x: -18, y: 0, z: 34, radio: 'VALE: The apartments were left mid-meal. This was an order, not a warning.' },
  { title: 'Ambush', objective: 'Break through the cordon at Mercer junction', x: 0, y: 0, z: 19, radio: 'DOMINION RADIO: Lock the junction. The courier must not reach the market.' },
  { title: 'Market Crossing', objective: 'Cross the market using cover or the east roof', x: 0, y: 0, z: -11, radio: 'VALE: Rooftop glints. Keep off the center line. Pharmacy stocks may still be usable.' },
  { title: 'Underground Access', objective: 'Follow the utility ramp below street level', x: 21.5, y: -3, z: -33, radio: 'ROOK / RECORDED: The service trunk connects to their command relay. Follow the blue lamps. Bring a light.' },
  { title: 'Field Command Post', objective: 'Recover the Helios experiment manifest', x: 0, y: 0, z: -59, radio: 'VALE: General Soren signed the evacuation order. Dominion is using the empty district as a laboratory.' },
  { title: 'Extraction', objective: 'Reach the north extraction beacon', x: 0, y: 0, z: -75, radio: 'ROOK / WEAK SIGNAL: Vale? The manifest names a transfer tunnel. Follow the underground signal. I cannot stay on this channel.' },
];
const ITEMS = [
  { id: 'contact-west', type: 'contact', label: 'Search Mercer contact ledger', x: -18, y: 0, z: 34 },
  { id: 'contact-east', type: 'contact', label: 'Search apartment contact terminal', x: 18, y: 0, z: 34 },
  { id: 'evac-order', type: 'evidence', label: 'Read evacuation order', x: -21, y: 0, z: 29, text: 'EVACUATION DIRECTIVE: buses arrived before the contamination report. The incident date was backfilled.' },
  { id: 'market-recording', type: 'evidence', label: 'Recover evacuation recording', x: 17, y: 0, z: 0, text: 'CIVIL RECORDING: They took the clinic files first. They told us to leave our radios.' },
  { id: 'helios-manifest', type: 'intel', label: 'Recover Helios manifest', x: 0, y: 0, z: -59, text: 'HELIOS TRIAL LOG: district cleared under command authority. Core resonance tests moved to the subterranean transfer network.' },
  { id: 'relay-alarm', type: 'alarm', label: 'Disable Dominion alarm relay', x: -8, y: 0, z: -47 },
  { id: 'residential-supply', type: 'supply', label: 'Search residential emergency supplies', x: -7, y: 0, z: 31, ammoType: 'rifle', ammoAmount: 45 },
  { id: 'market-supply', type: 'supply', label: 'Search market medical/ammo cache', x: 12, y: 0, z: 11, ammoType: 'shell', ammoAmount: 8 },
  { id: 'command-supply', type: 'supply', label: 'Search command approach supplies', x: 4, y: 0, z: -43, ammoType: 'marksman', ammoAmount: 12 },
];

export class MissionFlow {
  constructor(game) {
    this.game = game; this.light = null; this.items = []; this.reset();
  }
  reset() {
    this.stage = 0; this.flags = {}; this.evidence = []; this.pickups = []; this.discovered = []; this.alarm = false;
    this.pendingCheckpoint = false; this.quietTime = 0; this.prompt = ''; this.currentItem = null;
    this.stages = this.game.mission.id === 'broken-district' ? DISTRICT_STAGES : [];
    this.game.mission.stage = 0;
    this.items = [...(this.stages.length ? ITEMS : []), ...(this.game.mission.id === 'underground-signal' ? [] : FIELD_SUPPLIES[this.game.mission.id] || [])].map(item => ({ ...item }));
    this.addProps();
  }
  restart() {
    this.stage = 0; this.flags = {}; this.evidence = []; this.pickups = []; this.discovered = []; this.alarm = false;
    this.pendingCheckpoint = false; this.quietTime = 0; this.prompt = ''; this.currentItem = null;
    this.game.mission.stage = 0;
    for (const item of this.items) if (item.mesh) item.mesh.visible = true;
    if (this.light) this.light.visible = false;
  }
  addProps() {
    const g = this.game; if (!g.level) return;
    for (const item of this.items) {
      const material = ['supply', 'ammo-cache'].includes(item.type) ? g.level.teal : item.type === 'alarm' ? g.level.rust : g.level.sand;
      item.mesh = g.level.box(item.x, item.y + 0.65, item.z, 0.65, 1.3, 0.55, material);
      g.level.label(item.type.toUpperCase(), item.x, item.y + 1.55, item.z + 0.3, 1.8, 0.32);
    }
    this.light = new THREE.SpotLight('#d6e8cf', 65, 30, 0.48, 0.6, 1.3); this.light.visible = false;
    g.view.scene.add(this.light, this.light.target);
  }
  get target() {
    const g = this.game;
    if (!this.stages.length) return g.encounters.killCount >= g.encounters.rosterSize ? { ...g.level.exit, label: 'Extract at Gate 03' } : { x: 0, y: 0, z: -5, label: 'Secure coastal sector' };
    return { ...this.stages[Math.min(this.stage, 6)], label: this.stages[Math.min(this.stage, 6)].objective };
  }
  get objective() { return this.target.label; }
  get exitReady() {
    const { encounters } = this.game;
    return this.stages.length ? this.stage >= 6 : encounters.killCount === encounters.rosterSize;
  }
  advance() {
    if (this.stage >= 6) return;
    this.flags[`stage-${this.stage}`] = true; this.stage++; this.game.mission.stage = this.stage;
    this.pendingCheckpoint = true; this.game.map.routeTimer = 0;
    this.game.ui.radio(this.stages[this.stage].radio, 9);
  }
  update(dt) {
    const g = this.game, p = g.player;
    if (!p) return;
    this.quietTime = p.damageCooldown > 0 ? 0 : this.quietTime + dt;
    if (g.input.consumeAction('flashlight')) this.light.visible = !this.light.visible;
    this.light.position.copy(p.eye); this.light.target.position.copy(p.eye).addScaledVector(g.camera.forward, 20);
    this.currentItem = null; let closest = 2.6;
    for (const item of this.items) {
      if (this.pickups.includes(item.id) || this.evidence.includes(item.id) || this.flags[item.id]) continue;
      const distance = Math.hypot(p.position.x - item.x, p.position.z - item.z, p.position.y - (item.y || 0));
      if (distance < 12 && !this.discovered.some(entry => entry.id === item.id)) this.discovered.push({ id: item.id, type: ['supply', 'ammo-cache'].includes(item.type) ? 'supply' : 'evidence', x: item.x, z: item.z });
      if (distance < closest && hasLineOfSight({ x: p.position.x, y: p.position.y + 1, z: p.position.z }, { x: item.x, y: item.y + 1, z: item.z }, g.level.colliders)) { closest = distance; this.currentItem = item; }
    }
    this.prompt = this.currentItem ? `${g.input.touchMode ? 'TAP INTERACT' : `[ ${g.input.bindingLabel('interact')} ]`} ${this.currentItem.label}` : '';
    if (this.stages.length) {
      const near = target => Math.hypot(p.position.x - target.x, p.position.z - target.z) < 7 && Math.abs(p.position.y - target.y) < 1.5;
      if (this.stage === 0 && p.position.z < 47) this.advance();
      if ((this.stage === 2 || this.stage === 3) && p.position.z < (this.stage === 2 ? 20 : -12) && g.encounters.stageClear(this.stage)) this.advance();
      if (this.stage === 4 && near(this.stages[4]) && p.position.y < -2) this.advance();
      if (this.stage === 6 && g.nearExit) this.prompt = `${g.input.touchMode ? 'TAP EXTRACT' : `[ ${g.input.bindingLabel('interact')} ]`} Extract with evidence`;
    } else if (g.encounters.killCount >= g.encounters.rosterSize && g.nearExit) this.prompt = `${g.input.touchMode ? 'TAP EXTRACT' : `[ ${g.input.bindingLabel('interact')} ]`} Secure Gate 03`;
    if (g.input.consumeAction('interact')) this.interact();
    if (this.pendingCheckpoint && this.safeToSave()) { this.saveCheckpoint(); this.pendingCheckpoint = false; }
  }
  interact() {
    const g = this.game;
    if ((this.stage === 6 || !this.stages.length && g.encounters.killCount >= g.encounters.rosterSize) && g.nearExit) { g.completeSequence(); return; }
    const item = this.currentItem; if (!item) return;
    if (item.type === 'contact') {
      if (this.stage !== 1) { g.ui.showToast('Contact ledger: search this when the residential objective is active.'); return; }
      this.flags[item.id] = true; this.flags.contact = true; this.advance(); g.ui.radio('ROOK / DEAD DROP: The evacuation was staged. Their field relay has the authorization chain.', 8);
    } else if (item.type === 'evidence' || item.type === 'intel') {
      if (item.type === 'intel' && this.stage < 5) { g.ui.showToast('Reach the command-post objective before taking the encrypted manifest.'); return; }
      this.evidence.push(item.id); g.saves.setMission(g.mission.id, { evidence: [...new Set([...g.saves.value.missions[g.mission.id].evidence, ...this.evidence])] });
      g.ui.radio(item.text, 11); if (item.type === 'intel' && this.stage === 5) this.advance();
    } else if (item.type === 'alarm') {
      this.flags[item.id] = true; this.flags.alarmDisabled = true; this.alarm = false;
      if (g.encounters) g.encounters.alarmDisabled = true;
      g.ui.showToast('Alarm relay disabled. No further squad calls through this post.');
    }
    else if (item.type === 'supply' || item.type === 'ammo-cache') {
      const absorbed = item.ammunition ? refillCache(g.weapons, item.ammunition) : g.weapons.resupply(item.ammoType, item.ammoAmount * 2);
      const healing = item.type === 'supply' && g.player.health < 100;
      if (!absorbed && !healing) { g.ui.showToast('Carried ammunition is full or unmatched. Cache left for later.'); return; }
      this.pickups.push(item.id); if (healing) pHeal(g.player);
      g.ui.showToast(`Cache: ${absorbed} rounds recovered${healing ? ' · vitals restored' : ''}.`, 3.5);
    }
    if (item.mesh) item.mesh.visible = false;
  }
  safeToSave() { const g = this.game; return g.player.grounded && g.player.health > 0 && this.quietTime > 3 && !g.enemies.some(enemy => enemy.health > 0 && enemy.position.distanceTo(g.player.position) < 13 && enemy.alerted); }
  snapshot() {
    const g = this.game, p = g.player.position;
    return { version: 1, missionId: g.mission.id, stage: this.stage, elapsed: g.elapsed,
      player: { x: p.x, y: p.y, z: p.z, health: g.player.health, armor: g.player.armor, stamina: g.player.stamina },
      weapons: g.weapons.states.map(state => ({ id: state.definition.id, ammo: state.ammo, reserve: state.reserve, modeIndex: state.modeIndex })),
      enemies: g.encounters?.snapshot() || g.enemies.map((enemy, index) => ({ id: enemy.spawn.id || `guard-${index}`, x: enemy.position.x, y: enemy.position.y, z: enemy.position.z, health: enemy.health, state: enemy.state, group: String(enemy.spawn.group || 0), active: true })),
      flags: { ...this.flags }, evidence: [...this.evidence], pickups: [...this.pickups], alarm: this.alarm };
  }
  saveCheckpoint() { this.game.saves.setCheckpoint(this.game.mission.id, this.snapshot()); this.game.ui.showToast('Checkpoint saved safely.'); }
  restore(snapshot) {
    const g = this.game, b = g.level.bounds, p = snapshot.player;
    if (snapshot.missionId !== g.mission.id || p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ || p.y < -10 || p.y > 15 || g.level.colliders.some(box => overlaps(p, .3, 1.7, box))) throw new Error('Checkpoint position is invalid for this mission.');
    this.stage = snapshot.stage; this.flags = { ...snapshot.flags }; this.evidence = [...snapshot.evidence]; this.pickups = [...snapshot.pickups]; this.alarm = snapshot.alarm;
    g.mission.stage = this.stage; g.elapsed = snapshot.elapsed;
    g.player.position.set(p.x, p.y, p.z); g.player.velocity.set(0, 0, 0); g.player.health = Math.min(100, p.health); g.player.armor = Math.min(100, p.armor); g.player.stamina = Math.min(100, p.stamina);
    for (const state of g.weapons.states) {
      const saved = snapshot.weapons.find(item => item.id === state.definition.id); if (!saved) continue;
      state.ammo = Math.min(state.definition.magazineSize, saved.ammo); state.reserve = Math.min(state.definition.reserveLimit || state.definition.reserve * 2, saved.reserve); state.modeIndex = Math.min(state.definition.fireModes.length - 1, saved.modeIndex); state.reloadTime = 0;
    }
    if (g.encounters) g.encounters.restore(snapshot.enemies);
    else for (const [index, enemy] of g.enemies.entries()) {
      const saved = snapshot.enemies.find(item => item.id === (enemy.spawn.id || `guard-${index}`)); if (!saved) continue;
      enemy.position.set(saved.x, saved.y, saved.z); enemy.health = Math.min(100, saved.health); enemy.state = enemy.health > 0 ? 'patrol' : 'disabled'; enemy.updateBox();
    }
    g.weapons.kills = snapshot.enemies.filter(enemy => enemy.health <= 0).length;
    for (const item of this.items) if (item.mesh) item.mesh.visible = !this.pickups.includes(item.id) && !this.evidence.includes(item.id) && !this.flags[item.id];
  }
  dispose() { this.light?.removeFromParent(); this.light?.target.removeFromParent(); this.light?.dispose(); this.light = null; }
}
function pHeal(player) { player.health = Math.min(100, player.health + 35); }
