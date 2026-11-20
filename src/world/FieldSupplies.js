const ammunition = { pistol: 72, rifle: 120, smg: 96, shell: 24, marksman: 30, sniper: 15, lmg: 150 };
const cache = (id, x, y, z) => ({ id, type: 'ammo-cache', label: 'Collect ammunition for carried weapons', x, y, z, ammunition });

export const FIELD_SUPPLIES = {
  'silent-landing': [cache('coast-ammo-south', 0, 0, 18), cache('coast-ammo-north', 2, 0, -17)],
  'broken-district': [cache('district-ammo-gate', 0, 0, 57), cache('district-ammo-market', 0, 0, 5), cache('district-ammo-command', 7, 0, -46)],
  'underground-signal': [cache('c9-ammo-crash', -9, 0, -26), cache('c9-ammo-platform', 5, 0, -38),
    cache('c9-ammo-junction', 4, -3, -140), cache('c9-ammo-research', 5, -3, -194), cache('c9-ammo-kade', 5, -3, -277)],
};
export const FIELD_GUNS = [
  { id: 'recover-atlas', type: 'field-gun', weaponId: 'atlas', label: 'Recover Atlas BC-6 burst carbine', x: -6, y: 0, z: -39 },
  { id: 'recover-rapier', type: 'field-gun', weaponId: 'rapier', label: 'Recover Rapier MP-12 machine pistol', x: 5, y: -3, z: -155 },
  { id: 'recover-cyclone', type: 'field-gun', weaponId: 'cyclone', label: 'Recover Cyclone AS-8 automatic shotgun', x: 6, y: -3, z: -202 },
];

export function refillCache(weapons, amounts) {
  let rounds = 0;
  for (const [type, amount] of Object.entries(amounts)) rounds += weapons.resupply(type, amount);
  return rounds;
}

export function buildFieldSupplies(level, items) {
  for (const item of items) {
    item.mesh = level.box(item.x, item.y + .35, item.z, item.type === 'field-gun' ? 1.35 : 1, .7, .65, level.teal);
    level.label(item.type === 'field-gun' ? item.weaponId.toUpperCase() : 'AMMUNITION', item.x, item.y + 1.3, item.z + .4, 2.5, .35, '#dce0bc');
  }
}

export function recoveredLoadout(flags, choices = {}) {
  const ids = flags['recovery-case'] ? ['kestrel', 'vesper', 'talon'] : ['vesper', 'talon'];
  if (flags['maintenance-cache']) ids.splice(1, 0, 'hornet');
  // New saves carry explicit slots; old checkpoints still use their original flags.
  const carried = Object.keys(flags).filter(key => key.startsWith('carried-') && flags[key]).map(key => key.slice(8));
  const order = carried.length ? carried : ids;
  return order.filter(id => !choices[`given-${id}`]);
}
