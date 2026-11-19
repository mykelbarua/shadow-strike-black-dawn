export const ECHO_STAGE = { id: 'echo-tunnels', title: 'The Echo Tunnels', objective: 'Follow either signed tunnel to the shelter junction', x: 0, y: -3, z: -140 };
export const ECHO_ITEMS = [
  { id: 'route-blue', type: 'route', label: 'Choose Blue Door: short route, gas warning', x: 5, y: -3, z: -96 },
  { id: 'route-maintenance', type: 'route', label: 'Choose maintenance: longer route, clean air', x: -7, y: -3, z: -96 },
  { id: 'blue-cache', type: 'echo-supply', label: 'Recover Blue Door field supplies', x: 9, y: -3, z: -115 },
  { id: 'tunnel-evidence', type: 'recording', label: 'Read maintenance transfer ledger', x: -11, y: -3, z: -119 },
  { id: 'maintenance-cache', type: 'suppressed', label: 'Recover suppressed Hornet SM-7', x: -11, y: -3, z: -131 },
  { id: 'echo-junction', type: 'junction', label: 'Enter survivors’ shelter', x: 0, y: -3, z: -140 },
];
export const ECHO_ROSTER = [0, 1].map(i => ({ id: `echo-ambush-${i}`, archetype: i ? 'assault' : 'rifle', x: 6 + i * 2, y: -3, z: -113 - i * 7,
  stage: 4, section: 'echo', trigger: 12, route: [{ x: 6 + i * 2, y: -3, z: -113 - i * 7 }] }));
export function gasActive(time) { return time % 7 < 2.2; }
export function inEchoGas(p, time) { return p.y < -2 && p.x > 2 && p.x < 7.5 && p.z < -102 && p.z > -112 && gasActive(time); }
export function chooseTunnel(flags, id) {
  if (!['route-blue', 'route-maintenance'].includes(id) || flags['route-blue'] || flags['route-maintenance']) return false;
  flags[id] = true; return true;
}
export function buildEcho(level) {
  level.bounds.minZ = -146;
  level.walkSurfaces.push(
    { id: 'echo-ramp', minX: -3, maxX: 3, minZ: -93, maxZ: -79, ramp: { axis: 'z', start: -79, end: -93, from: 0, to: -3 }, layer: 'lower' },
    { id: 'echo-floor', minX: -14, maxX: 14, minZ: -146, maxZ: -93, y: -3, layer: 'lower' });
  const ramp = level.box(0, -1.75, -86, 6, .3, Math.hypot(14, 3), level.steel); ramp.rotation.x = -Math.atan(3 / 14);
  level.box(0, -3.3, -119.5, 28, .6, 53, level.dark);
  for (const x of [-14.5, 14.5]) level.box(x, -.5, -119, 1, 5, 54, level.concrete, true);
  level.box(-1, -.6, -114.5, 5, 4.8, 35, level.concrete, true);
  level.box(-7, -.6, -137, 9, 4.8, .4, level.concrete, true);
  const water = level.box(0, -2.97, -120, 27, .025, 46, level.teal); water.material = level.teal;
  level.label('BLUE DOOR → SHORT / GAS', 6, -.5, -95, 7, .5, '#e6b584');
  level.label('← MAINTENANCE / CLEAN AIR', -7, -.5, -95, 7, .5);
  level.label('GAS VENTS CYCLE / WAIT OR KEEP RIGHT', 7, -.5, -102, 8, .45, '#efc18b');
  level.label('SHELTER ← AT JUNCTION', 7, -.5, -131, 6, .5);
  level.label('MAINTENANCE ↓ SOUTH THEN EAST', -9, -.5, -126, 6, .45);
  level.label('SURVIVORS / SHELTER', 0, -.5, -142, 7, .55);
  level.echoGas = level.box(4.7, -2.75, -107, 5.4, .15, 10, level.lamp);
  for (const z of [-97,-108,-120,-133,-141]) {
    level.box(-12, -1.5, z, .2, 1.6, .2, level.cyan);
    level.box(12, -1.5, z, .2, 1.6, .2, level.lamp);
  }
  for (const item of ECHO_ITEMS) if (item.type !== 'junction' && item.type !== 'route') level.box(item.x, item.y + .4, item.z, .8, .8, .6, level.teal);
  level.mapAreas.push({ id: 'echo', name: 'ECHO TUNNELS', x: 0, y: -3, z: -113, radius: 28 });
  level.connectors.push({ name: 'DOWN / ECHO', x: 0, y: 0, z: -80 }, { name: 'UP / TRANSFER', x: 0, y: -3, z: -93 });
  level.mapRoutes.push([{ x: 0, y: 0, z: -79 }, { x: 0, y: -3, z: -93 }, { x: 9, y: -3, z: -98 }, { x: 9, y: -3, z: -136 }, { x: 0, y: -3, z: -140 }],
    [{ x: 0, y: -3, z: -93 }, { x: -11, y: -3, z: -98 }, { x: -11, y: -3, z: -133 }, { x: -4, y: -3, z: -133 }, { x: 0, y: -3, z: -140 }]);
}
