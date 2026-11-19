import * as THREE from 'three';
import { CharacterModel } from '../rendering/CharacterModel.js';
import { rayBox, hasLineOfSight, moveCapsule } from './Collision.js';

export const NODES = ['cooling', 'amplifier', 'security'];
export const BREACH_STAGE = { id: 'containment', title: 'Containment Breach', objective: 'Disable Cooling, Amplifier and Security in any order', x: 0, y: -3, z: -235 };
export const BREACH_ITEMS = NODES.map((id, i) => ({ id: `node-${id}`, type: 'node', node: id, label: `Disable ${id.toUpperCase()}`, x: [-8,8,0][i], y: -3, z: -222 - i * 10 }));
BREACH_ITEMS.push({ id: 'turret-redirect', type: 'redirect', label: 'Redirect disabled turret toward Dominion security only', x: 7, y: -3, z: -245 });
export const BREACH_ROSTER = ['rifle','assault','shield','operator'].map((archetype, i) => ({ id: `containment-${i}`, archetype, stage: 7, section: 'containment', trigger: 24,
  x: [-5,5,-4,4][i], y: -3, z: -222 - i * 6, route: [{ x: [-5,5,-4,4][i], y: -3, z: -222 - i * 6 }] }));
export function disableNode(flags, id) {
  if (!NODES.includes(id) || flags[`node-${id}`]) return false;
  flags[`node-${id}`] = true; return true;
}
export function nodesComplete(flags) { return NODES.every(id => flags[`node-${id}`]); }
export class ConditionedSubject {
  constructor(level, index) {
    this.id = `subject-${index}`; this.subject = true; this.level = level;
    this.model = new CharacterModel(); this.model.setWeapon('melee'); level.group.add(this.model.group);
    this.position = this.model.group.position; this.spawn = { x: [-7,0,7][index], z: -229 - index * 5 };
    this.eye = new THREE.Vector3(); this.box = {}; this.reset();
  }
  reset() { this.position.set(this.spawn.x, -3, this.spawn.z); this.health = 65; this.outcome = 'conditioned'; this.hitTimer = 0; this.model.rig.rotation.set(0,0,0); this.updateBox(); }
  updateBox() { Object.assign(this.box, { minX: this.position.x-.34, maxX: this.position.x+.34, minY: this.position.y, maxY: this.position.y+1.85, minZ: this.position.z-.34, maxZ: this.position.z+.34 }); this.eye.copy(this.position).add({ x:0,y:1.5,z:0 }); }
  intersect(origin, direction, distance) { return this.outcome !== 'killed' && this.health > 0 ? rayBox(origin, direction, this.box, distance) : Infinity; }
  damage(amount) {
    if (['killed','stunned','released'].includes(this.outcome)) return false;
    this.health = Math.max(0, this.health - amount);
    if (!this.health) { this.outcome = 'killed'; return true; } return false;
  }
  update(dt, flow) {
    const g = flow.game;
    if (this.outcome === 'killed') { this.model.rig.rotation.x = Math.min(1.45, this.model.rig.rotation.x + dt * 4); return; }
    if (this.outcome !== 'conditioned' || flow.stage !== 7) return;
    if (flow.flags['node-amplifier']) { this.outcome = 'released'; return; }
    const d = this.position.distanceTo(g.player.position);
    if (d < 13 && hasLineOfSight(this.eye, g.player.eye, g.level.colliders)) {
      const dx = g.player.position.x - this.position.x, dz = g.player.position.z - this.position.z, n = Math.hypot(dx,dz)||1;
      if (d > 1.5) moveCapsule(this.position, dx/n*dt*.8, dz/n*dt*.8, .3, 1.78, g.level.colliders, g.level.bounds);
      this.hitTimer -= dt;
      if (d < 1.6 && this.hitTimer <= 0) { g.player.takeDamage(5); this.hitTimer = 1.8; g.ui.damage(); }
      this.model.group.rotation.y = Math.atan2(-dx,-dz);
    }
    this.updateBox();
  }
  dispose() { this.model.dispose(); }
}
export function buildContainment(level) {
  level.bounds.minZ = -260;
  level.walkSurfaces.push({ id:'containment',minX:-14,maxX:14,minZ:-260,maxZ:-210,y:-3,layer:'lower' });
  level.box(0,-3.3,-235,28,.6,50,level.dark);
  for (const x of [-14.5,14.5]) level.box(x,-.3,-235,1,5.4,50,level.concrete,true);
  level.label('CONTAINMENT / THREE INDEPENDENT NODES',0,.2,-214,12,.6);
  level.nodeMeshes = {};
  for (const item of BREACH_ITEMS) {
    level.nodeMeshes[item.id] = level.box(item.x,-2,item.z,1,2,.7,level.teal);
    level.label(item.node?.toUpperCase() || 'TURRET CONTROL',item.x,-.5,item.z+.5,4,.4);
  }
  level.coolingVent = level.box(0,-2.9,-226,5,.1,5,level.lamp);
  level.label('HOT VENT / SIDE LANES CLEAR',0,-.2,-223,8,.45);
  level.containmentGate = level.box(0,-1.5,-255,7,3,.3,level.steel,true); level.containmentGateCollider = level.colliders.at(-1);
  for (const [x,z] of [[-4,-220],[4,-231],[-4,-242]]) level.box(x,-2.4,z,2,1.2,1,level.steel,true);
  level.turretMesh = level.box(9,.2,-240,.8,.5,1.2,level.rust);
  level.subjects = [0,1,2].map(index => new ConditionedSubject(level,index));
  level.mapAreas.push({ id:'containment',name:'CONTAINMENT',x:0,y:-3,z:-235,radius:27 });
}
export function syncContainment(level, flags) {
  for (const id of NODES) level.nodeMeshes[`node-${id}`].material = flags[`node-${id}`] ? level.dark : level.teal;
  level.coolingVent.visible = !flags['node-cooling'];
  const open = nodesComplete(flags); level.containmentGate.visible = !open;
  level.colliders = level.colliders.filter(box => box !== level.containmentGateCollider);
  if (!open) level.colliders.push(level.containmentGateCollider);
}
