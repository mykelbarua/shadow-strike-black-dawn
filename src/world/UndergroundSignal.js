import { Level } from './Level.js';
import { UndergroundFlow } from './UndergroundFlow.js';
import * as THREE from 'three';
import { CharacterModel } from '../rendering/CharacterModel.js';
import { buildPlatform, syncPlatform, PLATFORM_ROSTER } from './PlatformZero.js';
import { buildMapBoards } from './UndergroundNavigation.js';
import { buildEcho, ECHO_ROSTER, gasActive } from './EchoTunnels.js';
import { buildShelter } from './SurvivorShelter.js';
import { buildSignalChamber } from './SignalChamber.js';
import { buildContainment, syncContainment, BREACH_ROSTER } from './ContainmentBreach.js';
import { buildFalseMaya } from './FalseMaya.js';
import { buildKadeArena } from './WardenKade.js';
import { buildFinalRelay, syncFinalRelay } from './FinalRelay.js';
import { buildEnding } from './UndergroundEnding.js';
import { buildUndergroundEffects, updateUndergroundEffects } from './UndergroundAtmosphere.js';

const SHOTS = {
  street: { position: [7, 7, 34], target: [0, 5, 24], move: [-1.4, 0, -1.6] },
  stairs: { position: [0, 5.2, 23], target: [0, 1.8, 10], move: [0, -1, -3] },
  station: { position: [1.5, 1.8, 10], target: [4, 1.4, 3], move: [0.5, 0, -1] },
  board: { position: [7, 1.8, 1], target: [4, 1.4, 1], move: [-1.6, 0, 0] },
  ride: { position: [4, 2, 2], target: [4, 1.4, -4], move: [0, 0, -0.4] },
  crash: { position: [-4.5, 2.8, -13], target: [0, 1, -16], move: [0, 0, -0.8] },
};

export class UndergroundSignal extends Level {
  constructor(scene) {
    super(scene);
    this.atmosphere = {
      sky: '#07101a', fog: { color: '#162832', density: 0.024 },
      sun: { color: '#8ca9bc', intensity: 0.55, position: [-12, 18, 8], target: [0, 0, -12] },
      hemisphere: 1.1, exposure: 0.9,
    };
    this.spawn = { x: 0, y: 0, z: -14 };
    this.exit = { x: 0, y: 0, z: -29 };
    this.bounds = { minX: -16, maxX: 16, minZ: -30, maxZ: 38 };
    this.walkSurfaces = [
      { id: 'platform', minX: -12, maxX: 12, minZ: -30, maxZ: 12, y: 0, layer: 'platform' },
      { id: 'stairs', minX: -3, maxX: 3, minZ: 12, maxZ: 28, ramp: { axis: 'z', start: 12, end: 28, from: 0, to: 4 }, layer: 'entrance' },
      { id: 'street', minX: -15, maxX: 15, minZ: 28, maxZ: 38, y: 4, layer: 'street' },
    ];
    this.enemySpawns = [
      { id: 'crash-security-a', archetype: 'rifle', stage: 1, trigger: 11, x: 6, y: 0, z: -25, route: [{ x: 6, z: -25 }, { x: 5, z: -28 }] },
      { id: 'crash-security-b', archetype: 'assault', stage: 1, trigger: 9, x: 7, y: 0, z: -28, route: [{ x: 7, z: -28 }, { x: 8, z: -24 }] },
    ];
    this.buildStation();
    this.buildTrain();
    this.buildSurvival();
    buildPlatform(this);
    buildMapBoards(this);
    buildEcho(this);
    buildShelter(this);
    buildSignalChamber(this);
    buildContainment(this);
    buildFalseMaya(this);
    buildKadeArena(this);
    buildFinalRelay(this);
    buildEnding(this);
    this.optionalAccess = this.box(5, -1.5, -158, 1.5, 3, .2, this.rust);
    this.label('OPTIONAL SUPPLY / ACCESS CHARGE', 5, .2, -157.8, 6, .4);
    this.flareLight = new THREE.PointLight('#ffb66c', 90, 18); this.flareLight.visible = false; this.group.add(this.flareLight);
    this.enemySpawns.push(...PLATFORM_ROSTER, ...ECHO_ROSTER, ...BREACH_ROSTER);
    this.buildWeather();
    this.rain.position.set(0, 4, 28);
    this.rain.scale.set(0.42, 0.7, 0.22);
    this.rain.visible = false;
    buildUndergroundEffects(this);
  }

  createFlow(game) { return new UndergroundFlow(game); }

  buildStation() {
    this.box(0, -0.3, -9, 24, 0.6, 42, this.dark);
    this.box(0, 3.7, 33, 30, 0.6, 10, this.dark);
    this.box(-13, 2.5, -9, 2, 5, 42, this.concrete, true);
    this.box(13, 2.5, -9, 2, 5, 42, this.concrete, true);
    for (const x of [-3.3, 3.3]) this.box(x, 2, 20, 0.6, 6, 16, this.concrete, true);
    for (let i = 0; i < 16; i++) this.box(0, i * 0.25 - 0.22, 12.5 + i, 6, 0.44, 1.03, this.steel);
    this.box(0, 4.03, 30.8, 5.5, 0.02, 3.7, this.teal);
    for (const x of [-10, 10]) this.box(x, 6, 30, 8, 4, 10, this.black);
    this.box(0, 7.2, 27, 9, 0.24, 0.5, this.rust);
    this.sign = this.label('METRO LINE C-9', 0, 6.85, 27.3, 7.3, 0.66, '#eadcb3');
    this.label('LINE C-9 CLOSED BY ORDER OF', 0, 5.95, 27.3, 7.3, 0.5, '#eed8ad');
    this.label('VARDONA CIVIL AUTHORITY', 0, 5.42, 27.3, 7.3, 0.5, '#eed8ad');
    this.label('THE TRAINS NEVER STOPPED', 0, 4.74, 27.3, 6.9, 0.4, '#f5aa79', '#36212b');
    this.label('PLATFORM ZERO / SERVICE ACCESS', 0, 2.8, -25.6, 9, 0.7, '#9dc7cb');
    this.stationLamps = [];
    for (const z of [8, 0, -8, -16, -24]) {
      this.box(-8, 2.7, z, 0.45, 5.4, 0.45, this.steel);
      this.box(8, 2.7, z, 0.45, 5.4, 0.45, this.steel);
      this.box(0, 5.3, z, 17, 0.22, 0.38, this.steel);
      this.stationLamps.push(this.box(0, 4.95, z, 4.8, 0.12, 0.22, this.cyan));
    }
    this.instances(this.steel, [-1, 1].map(side => [4 + side, 0.06, -4, 0.1, 0.11, 27]));
    this.instances(this.dark, Array.from({ length: 18 }, (_, i) => [4, 0.015, 9 - i * 1.5, 2.6, 0.05, 0.21]));
    this.instances(this.yellow, [[6.1, 0.035, -1, 0.12, 0.05, 23], [1.8, 0.035, -1, 0.12, 0.05, 23]]);
    this.exitMarker = this.box(0, 0.06, -26, 3, 0.06, 1.6, this.cyan);
    this.exitMarker.visible = false;
  }

  buildTrain() {
    const wreckSolids = [];
    const box = (parent, x, y, z, w, h, d, mat, solid = false) => {
      const mesh = this.box(x, y, z, w, h, d, mat);
      parent.add(mesh);
      if (solid) wreckSolids.push(mesh);
      return mesh;
    };
    const carriage = (wrecked = false) => {
      const group = new THREE.Group(); this.group.add(group);
      box(group, 0, -0.13, 0, 3.6, 0.24, 12, this.steel);
      box(group, 0, 2.8, 0, 3.6, 0.24, 12, this.dark, wrecked);
      for (const side of [-1, 1]) {
        for (const z of [-4.6, 3.7]) box(group, side * 1.7, 1.3, z, 0.22, 2.5, 3, this.teal, wrecked);
        for (const z of [-2.6, 1.9]) box(group, side * 1.57, 0.46, z, 0.42, 0.42, 0.78, this.rust);
        box(group, side * 1.7, 2.45, 0, 0.22, 0.4, 12, this.steel);
      }
      for (const [x, z] of [[-1, 2],[1, -1.4],[-1.2, -3.3]]) box(group, x, 0.22, z, 0.5, 0.44, 0.7, this.sand);
      box(group, 0.95, 0.28, -3, 0.8, 0.56, 0.65, this.teal);
      box(group, -0.8, 0.013, -1.3, 0.35, 0.026, 0.55, this.rust);
      box(group, 1.45, 0.69, 1.9, 0.11, 0.05, 0.15, this.black);
      box(group, 0, 2.55, -1.5, 0.25, 0.09, 6.8, wrecked ? this.rust : this.cyan);
      return group;
    };
    this.train = carriage(); this.train.position.set(4, 0.08, 0);
    this.trainDoor = box(this.train, 1.69, 1.17, 0.4, 0.18, 2.34, 1.65, this.steel);
    this.trainLamp = box(this.train, 0, 2.5, 0, 0.19, 0.1, 9, this.cyan);
    this.silhouette = new THREE.Group(); this.train.add(this.silhouette); this.silhouette.position.set(0, 0, -5.3);
    box(this.silhouette, 0, 1.22, 0, 0.46, 0.76, 0.25, this.black);
    box(this.silhouette, 0, 1.75, 0, 0.25, 0.27, 0.22, this.black);
    box(this.silhouette, 0, 0.48, 0, 0.32, 0.88, 0.25, this.black);
    this.silhouette.visible = false;
    this.manifest = this.label('PASSENGER: ARIN VALE / ORPHEUS', 4.4, 1.42, 3, 2.4, 0.52, '#eadcb3');
    this.wreck = carriage(true); this.wreck.position.set(0, 0.12, -15); this.wreck.rotation.z = -0.16;
    this.wreck.visible = false;
    this.wreck.updateMatrixWorld(true);
    this.wreckColliders = wreckSolids.map(mesh => {
      const bounds = new THREE.Box3().setFromObject(mesh);
      return { minX: bounds.min.x, maxX: bounds.max.x, minY: bounds.min.y, maxY: bounds.max.y,
        minZ: bounds.min.z, maxZ: bounds.max.z, material: 'metal' };
    });
    this.crashed = false;
  }

  setPostCrash(crashed) {
    this.colliders = this.colliders.filter(box => !this.wreckColliders.includes(box));
    if (crashed) this.colliders.push(...this.wreckColliders);
    this.wreck.position.set(0, 0.12, -15); this.wreck.rotation.z = -0.16;
    this.train.position.set(4, 0.08, 0); this.train.rotation.z = 0;
    this.crashed = crashed;
    this.train.visible = !crashed;
    this.wreck.visible = crashed;
    this.manifest.visible = !crashed;
    this.rain.visible = false;
    this.silhouette.visible = false;
    this.train.position.z = 0;
    this.trainDoor.position.z = 0.4;
    this.trainLamp.material = this.cyan;
    for (const lamp of this.stationLamps) lamp.material = crashed ? this.lamp : this.cyan;
  }

  drawOpening(camera, shot, progress, settings, dt) {
    const frame = SHOTS[shot];
    const motion = settings.reducedMotion ? 0 : progress;
    const emergency = shot === 'ride' || shot === 'crash';
    const impact = shot === 'crash' && progress < 0.72 && !settings.reducedMotion;
    this.train.visible = shot !== 'crash' || impact;
    this.wreck.visible = shot === 'crash' && !impact;
    if (impact) {
      const t = Math.min(1, progress / 0.72), ease = 1 - (1 - t) ** 2;
      this.train.position.x = 4 * (1 - ease);
      this.train.position.z = -13 - 2 * ease;
      this.train.rotation.z = -0.16 * ease;
    } else { this.train.position.x = 4; this.train.rotation.z = 0; }
    this.manifest.visible = shot === 'station';
    this.silhouette.visible = shot === 'ride' && progress > 0.35;
    this.trainDoor.position.z = shot === 'board' ? 0.4 + 1.65 * progress : shot === 'ride' ? 2.05 : 0.4;
    if (!impact) this.train.position.z = shot === 'ride' ? -13 * motion : 0;
    this.trainLamp.material = emergency ? this.rust : this.cyan;
    for (const lamp of this.stationLamps) lamp.material = emergency ? this.lamp : this.cyan;
    this.rain.visible = shot === 'street' && !settings.reducedMotion;
    const offset = shot === 'ride' ? this.train.position.z : 0;
    camera.position.set(frame.position[0] + frame.move[0] * motion, frame.position[1] + frame.move[1] * motion, frame.position[2] + frame.move[2] * motion + offset);
    camera.lookAt(frame.target[0], frame.target[1], frame.target[2] + offset);
    if (this.rain.visible) this.updateRain(dt, settings.quality);
    this.sign.rotation.z = shot === 'street' && !settings.reducedMotion ? Math.sin(progress * 10) * 0.018 : 0;
  }

  updateRain(dt, quality) {
    const count = quality === 'low' ? 260 : quality === 'high' ? 1300 : 700;
    this.rain.geometry.setDrawRange(0, count * 2);
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      const y = this.rainPositions[o + 1] - dt * 19;
      this.rainPositions[o + 1] = y < 0 ? 28 : y;
      this.rainPositions[o + 4] = this.rainPositions[o + 1] + 0.65;
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
  }

  buildSurvival() {
    this.box(0, 1.9, -20, 3.1, 1.1, 0.55, this.rust, true);
    for (const x of [-1.9, 1.9]) this.box(x, 1, -20, 0.5, 2, 0.65, this.steel, true);
    this.hatch = this.box(0, 0.7, -20.2, 3.1, 1.4, 0.2, this.steel, true);
    this.hatchCollider = this.colliders[this.colliders.length - 1];
    this.label('EMERGENCY / RELEASE THEN CROUCH', 0, 2.9, -19.65, 5.3, 0.42, '#eadcb3');
    this.hazardStrip = this.box(0, 0.055, -22.4, 6.4, 0.08, 1.8, this.lamp);
    this.box(-5, 0.9, -19.5, 0.8, 1.8, 0.6, this.teal);
    this.label('TRACTION POWER / ISOLATE', -5, 2.1, -19.1, 4, 0.4, '#eadcb3');
    this.label('LIVE RAIL / USE SIDE WALKWAY', 0, 2.6, -21.3, 6, 0.45, '#f1b478');
    this.label('SERVICE ACCESS / 04', 0, 2.8, -28.7, 5.5, 0.5, '#9dc7cb');
    this.recoveryCase = this.box(-5, 0.35, -27, 1.5, 0.7, 0.8, this.teal);
    this.label('AR-4 / FIELD RECOVERY', -5, 1.3, -26.5, 3, 0.35);
    this.box(2.8, 0.25, -14, 0.45, 0.5, 0.3, this.black);
    this.box(5, 0.3, -18.5, 0.45, 0.6, 0.45, this.white);
    this.soldier = new CharacterModel(); this.soldier.group.position.set(-6, 0, -24);
    this.soldier.rig.rotation.x = 1.15; this.soldier.group.rotation.y = 0.3;
    this.group.add(this.soldier.group);
    this.securityShutter = this.box(9, 1.3, -26, 0.2, 2.6, 4, this.rust);
    this.securityLamp = this.box(8.8, 2.6, -26, 0.2, 0.16, 0.4, this.cyan);
  }

  syncSurvival(flags) {
    const open = Boolean(flags['emergency-hatch']);
    this.hatch.visible = !open;
    this.colliders = this.colliders.filter(box => box !== this.hatchCollider);
    if (!open) this.colliders.push(this.hatchCollider);
    this.hazardStrip.material = flags['traction-breaker'] ? this.teal : this.lamp;
    this.recoveryCase.visible = !flags['recovery-case'];
    this.securityShutter.position.y = flags['security-event'] ? 4 : 1.3;
    this.securityLamp.material = flags['security-event'] ? this.lamp : this.cyan;
    syncPlatform(this, flags); syncContainment(this, flags); syncFinalRelay(this, flags);
    this.optionalAccess.visible = !flags['service-charge-used'];
    for (const model of this.survivors) model.group.visible = !flags['survivors-surface'];
  }

  update(dt, time, quality) {
    updateUndergroundEffects(this, dt, time, quality, this.runtimeSettings || {}, this.listenerPosition);
    this.echoGas.material = gasActive(time) ? this.lamp : this.teal;
    for (const ring of this.relayRings) { ring.visible = quality !== 'low' || ring === this.relayRings[0]; if (!this.runtimeSettings?.reducedMotion) ring.rotation.y += dt * .15; }
    if (this.crashed && this.hazardStrip.material === this.lamp) this.hazardStrip.visible = quality === 'low' || Math.sin(time * 3) > -0.65;
    else this.hazardStrip.visible = true;
  }

  dispose() { this.soldier?.dispose(); for (const model of this.survivors || []) model.dispose(); for (const subject of this.subjects || []) subject.dispose(); this.projection?.dispose(); this.kade?.dispose(); super.dispose(); }
}
