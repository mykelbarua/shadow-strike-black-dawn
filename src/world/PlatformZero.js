export const PLATFORM_STAGE = { id: 'platform-zero', title: 'Platform Zero', objective: 'Reach the decontamination exit through Platform Zero', x: 0, y: 0, z: -77 };
export const PLATFORM_ITEMS = [
  { id: 'platform-camera', type: 'camera', label: 'Disable transfer cameras and tag local patrols', x: -7, y: 0, z: -36 },
  { id: 'platform-lights', type: 'lights', label: 'Switch transfer hall emergency lighting', x: 7, y: 0, z: -37 },
  { id: 'platform-research', type: 'recording', label: 'Play medical transfer research recording', x: -7, y: 0, z: -67 },
  { id: 'platform-exit', type: 'platform-exit', label: 'Open secured decontamination exit', x: 0, y: 0, z: -77 },
];
export const PLATFORM_ROSTER = [
  ['rifle', -4, -44], ['rifle', 4, -47], ['assault', -2, -53], ['shield', 3, -57],
  ['operator', 6, -62], ['rifle', -6, -61], ['sniper', 9, -56, 3], ['assault', 1, -70],
].map(([archetype, x, z, y = 0], i) => ({ id: `platform-${i}`, archetype, x, y, z, stage: 3, trigger: 22,
  section: 'platform', route: [{ x, y, z }, { x: x + (x > 0 ? -1 : 1), y, z: z + 2 }] }));

export function buildPlatform(level) {
  level.bounds.minZ = -83;
  level.walkSurfaces.push(
    { id: 'platform-hall', minX: -14, maxX: 14, minZ: -83, maxZ: -30, y: 0, layer: 'transfer' },
    { id: 'maintenance-up', minX: 8, maxX: 11, minZ: -48, maxZ: -36, ramp: { axis: 'z', start: -36, end: -48, from: 0, to: 3 }, layer: 'maintenance' },
    { id: 'maintenance-deck', minX: 8, maxX: 11, minZ: -64, maxZ: -48, y: 3, layer: 'maintenance' },
    { id: 'maintenance-down', minX: 8, maxX: 11, minZ: -76, maxZ: -64, ramp: { axis: 'z', start: -64, end: -76, from: 3, to: 0 }, layer: 'maintenance' });
  level.box(0, -0.25, -56, 28, 0.5, 54, level.dark);
  for (const x of [-14.5, 14.5]) level.box(x, 2.8, -56, 1, 5.6, 54, level.concrete, true);
  for (const z of [-39, -50, -62, -74]) {
    level.box(0, 5.1, z, 28, 0.3, 0.4, level.steel);
    level.box(0, 4.85, z, 6, 0.12, 0.2, level.cyan);
  }
  // West ventilation lane is enclosed and has deliberate crouch clearance.
  level.box(-10, 2.8, -55, 0.35, 5.6, 32, level.concrete, true);
  for (const z of [-43, -57, -68]) level.box(-12, 2, z, 3.7, 1.4, 0.4, level.steel, true);
  level.label('VENTILATION / CROUCH', -11, 2.7, -35, 4.8, 0.45);
  level.box(9.5, 2.85, -56, 3, 0.3, 16, level.steel);
  for (const [z, angle] of [[-42, Math.atan(3 / 12)], [-70, -Math.atan(3 / 12)]]) {
    const ramp = level.box(9.5, 1.35, z, 3, 0.25, Math.hypot(12, 3), level.steel);
    ramp.rotation.x = angle;
  }
  level.label('MAINTENANCE / ELEVATED', 9, 2.7, -34, 5, 0.45);
  for (const [x, z] of [[-5,-43],[3,-49],[-4,-57],[4,-65]]) level.barrier(x, z, 3);
  for (const z of [-47,-53,-59]) {
    level.box(-7, 0.7, z, 2.3, 1.4, 1, level.white, true);
    level.label('MEDICAL TRANSFER', -7, 2.1, z + 0.6, 3.4, 0.35);
  }
  level.label('PLATFORM ZERO / ORPHEUS TRANSFER', 0, 3.6, -33, 10, 0.6, '#b5d1cd');
  level.label('DECONTAMINATION / EXIT', 0, 3, -76, 7, 0.5);
  level.platformDoor = level.box(0, 1.4, -79, 6, 2.8, 0.3, level.teal, true);
  level.platformDoorCollider = level.colliders.at(-1);
  level.platformCamera = level.box(-7, 1, -36, 0.6, 2, 0.6, level.teal);
  level.platformLights = level.box(7, 1, -37, 0.6, 2, 0.6, level.rust);
  level.box(-7, 0.8, -67, 1, 1.6, 0.6, level.white);
  level.platformDrone = level.box(5, 3.5, -60, 0.8, 0.2, 0.8, level.rust);
  level.platformTags = [];
  for (const unit of PLATFORM_ROSTER) {
    const tag = level.box(unit.x, unit.y + 2.5, unit.z, 0.25, 0.25, 0.25, level.cyan);
    tag.visible = false; level.platformTags.push(tag);
  }
  level.mapRoutes = [
    [{ x: 0, y: 0, z: -29 }, { x: -12, y: 0, z: -36 }, { x: -12, y: 0, z: -73 }, { x: 0, y: 0, z: -77 }],
    [{ x: 9.5, y: 0, z: -36 }, { x: 9.5, y: 3, z: -48 }, { x: 9.5, y: 3, z: -64 }, { x: 9.5, y: 0, z: -76 }, { x: 0, y: 0, z: -77 }],
    [{ x: 0, y: 0, z: -29 }, { x: 0, y: 0, z: -77 }],
  ];
}

export function syncPlatform(level, flags) {
  const open = Boolean(flags['platform-exit']);
  level.platformDoor.visible = !open;
  level.colliders = level.colliders.filter(box => box !== level.platformDoorCollider);
  if (!open) level.colliders.push(level.platformDoorCollider);
  level.platformCamera.material = flags['platform-camera'] ? level.dark : level.teal;
  level.platformLights.material = flags['platform-lights'] ? level.lamp : level.rust;
}
