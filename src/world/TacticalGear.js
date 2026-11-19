import { hasLineOfSight } from './Collision.js';

export const GEAR = Object.freeze({
  thermal: { label: 'Thermal scan', capacity: 3, cooldown: 12, duration: 5, range: 18 },
  emp: { label: 'EMP pulse', capacity: 2, cooldown: 14, duration: 10, range: 18 },
  jammer: { label: 'Signal jammer', capacity: 2, cooldown: 20, duration: 12, range: 20 },
  stun: { label: 'Stun device', capacity: 3, cooldown: 8, duration: 8, range: 7 },
  sensor: { label: 'Motion sensor', capacity: 2, cooldown: 15, duration: 10, range: 14 },
  flare: { label: 'Emergency flare', capacity: 2, cooldown: 10, duration: 18, range: 0 },
  charge: { label: 'Service access charge', capacity: 1, cooldown: 0, duration: 0, range: 3 },
});
export class TacticalGear {
  constructor(flow) { this.flow = flow; this.charges = {}; this.cooldowns = {}; this.active = {}; }
  stock() {
    for (const [id, definition] of Object.entries(GEAR)) this.charges[id] = definition.capacity;
    if (!this.flow.equipment.includes('mask')) this.flow.equipment.push('mask');
  }
  encode() {
    return Object.keys(GEAR).flatMap(id => [`gear/${id}/${this.charges[id] || 0}`, `cooldown/${id}/${Math.ceil(this.cooldowns[id] || 0)}`]);
  }
  restore(tokens) {
    this.charges = {}; this.cooldowns = {}; this.active = {};
    for (const token of tokens) {
      const [kind, id, raw] = token.split('/'), value = Number(raw);
      if (!GEAR[id] || !Number.isInteger(value) || value < 0) continue;
      if (kind === 'gear' && value <= GEAR[id].capacity) this.charges[id] = value;
      if (kind === 'cooldown' && value <= GEAR[id].cooldown) this.cooldowns[id] = value;
    }
  }
  target(id) {
    const g = this.flow.game;
    if (id === 'charge') return Math.hypot(g.player.position.x - 5, g.player.position.z + 158) < 3 && !this.flow.flags['service-charge-used'];
    if (id === 'emp') return g.level.platformDrone.visible && g.level.platformDrone.position.distanceTo(g.player.position) <= GEAR.emp.range || g.flow.turrets?.some(t => t.active && t.mesh.position.distanceTo(g.player.position) < GEAR.emp.range);
    if (id !== 'stun') return true;
    return this.flow.subjectTarget?.(7) || g.enemies.find(enemy => enemy.health > 0 && enemy.position.distanceTo(g.player.position) < 7 && hasLineOfSight(g.player.eye, enemy.eye, g.level.colliders));
  }
  use(id) {
    const def = GEAR[id], g = this.flow.game;
    if (!def || !(this.charges[id] > 0) || this.cooldowns[id] > 0 || !this.target(id)) return false;
    this.charges[id]--; this.cooldowns[id] = def.cooldown; this.active[id] = def.duration;
    if (id === 'thermal' || id === 'sensor') {
      this.flow.tagTime = def.duration;
      const contacts = g.enemies.filter(enemy => enemy.health > 0 && enemy.position.distanceTo(g.player.position) < def.range && (id === 'thermal' || enemy.speed > .1));
      g.ui.radio(`${def.label.toUpperCase()}: ${contacts.length} local ${id === 'thermal' ? 'heat' : 'moving'} signatures within ${def.range}m. Scan lasts ${def.duration}s.`, def.duration);
    }
    if (id === 'stun') {
      const target = this.target(id);
      if (target?.subject) this.flow.stunSubject(target);
      else if (target) { target.stunRemaining = def.duration; target.alerted = false; target.detection = 0; }
    }
    if (id === 'charge') { this.flow.flags['service-charge-used'] = true; g.level.optionalAccess.visible = false; g.weapons.resupply('rifle', 20); }
    if (id === 'flare') { this.flarePosition = g.player.position.clone(); }
    g.ui.showToast(`${def.label} deployed. ${this.charges[id]} remaining.`);
    return true;
  }
  update(dt) {
    const f = this.flow, g = f.game;
    for (const id of Object.keys(GEAR)) { this.cooldowns[id] = Math.max(0, (this.cooldowns[id] || 0) - dt); this.active[id] = Math.max(0, (this.active[id] || 0) - dt); }
    if (f.light.visible) f.battery = Math.max(0, f.battery - dt * .45);
    f.light.intensity = f.battery > 0 ? 65 : 9; f.light.distance = f.battery > 0 ? 30 : 8;
    g.level.flareLight.visible = this.active.flare > 0;
    if (g.level.flareLight.visible && this.flarePosition) g.level.flareLight.position.copy(this.flarePosition).add({ x: 0, y: 1, z: 0 });
  }
}
