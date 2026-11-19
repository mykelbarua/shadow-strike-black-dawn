export const SIGNAL_STAGE = { id: 'signal-chamber', title: 'The Signal Chamber', objective: 'Inspect the Orpheus relay and recover the VALE recording', x: 0, y: -3, z: -191 };
export const FRAGMENTS = [
  ['fragment-1', 'A hospital corridor. Someone says “welcome back,” but the face belongs to nobody Vale remembers.', -8, -172],
  ['fragment-2', 'A shoreline before the occupation. Maya asks whether a familiar place can be evidence.', 8, -176],
  ['fragment-3', 'A consent form bears two signatures, both apparently Vale’s. Neither date can be verified.', -8, -183],
  ['fragment-4', 'A training room repeats the same order. On the third repetition, the voice sounds like Vale.', 8, -189],
  ['fragment-5', 'A door marked HOME opens into the Orpheus observation booth. The memory ends before anyone enters.', -8, -196],
].map(([id, text, x, z]) => ({ id, type: 'fragment', label: `Recover memory ${id.slice(-1)} / 5`, text, x, y: -3, z }));
export const SIGNAL_ITEMS = [...FRAGMENTS,
  { id: 'vale-recording', type: 'vale-recording', label: 'Play VALE research recording', x: 0, y: -3, z: -191 },
  { id: 'relay-terminal', type: 'relay-terminal', label: 'Access the central relay controls', x: 0, y: -3, z: -201 },
];
export function collectFragment(evidence, id) {
  if (!FRAGMENTS.some(item => item.id === id) || evidence.includes(id)) return false;
  evidence.push(id); return true;
}
export function buildSignalChamber(level) {
  level.bounds.minZ = -211;
  level.walkSurfaces.push({ id: 'signal-chamber', minX: -14, maxX: 14, minZ: -211, maxZ: -164, y: -3, layer: 'lower' });
  level.box(0, -3.3, -188, 28, .6, 48, level.dark);
  for (const x of [-14.5,14.5]) level.box(x, -.3, -188, 1, 5.4, 48, level.concrete, true);
  for (const x of [-11,11]) {
    level.box(x, -.2, -185, .3, 5.6, 28, level.steel, true);
    for (const z of [-175,-183,-191]) level.box(x + (x < 0 ? -1.2 : 1.2), -1.8, z, 1.5, 2.4, 2, level.white);
  }
  level.label('ORPHEUS / SIGNAL RESEARCH', 0, .3, -167, 10, .65);
  level.label('OBSERVATION / MEMORY INDUCTION', 0, .2, -181, 10, .5);
  level.relayRings = [];
  for (let i = 0; i < 4; i++) level.relayRings.push(level.box(0, -1.8 + i * .9, -205, 3.5 + i * .35, .12, 3.5 + i * .35, level.cyan));
  level.box(0, -1, -205, 1.5, 4, 1.5, level.steel, true);
  for (const item of SIGNAL_ITEMS) {
    const mesh = level.box(item.x, -2.35, item.z, .75, 1.3, .6, item.type === 'fragment' ? level.teal : level.white);
    level.label(item.type === 'fragment' ? `MEMORY ${item.id.slice(-1)}` : item.id === 'vale-recording' ? 'VALE / RESTRICTED' : 'RELAY ACCESS', item.x, -1, item.z + .4, 3, .35);
    if (!level.signalTerminals) level.signalTerminals = [];
    level.signalTerminals.push({ id: item.id, mesh });
  }
  level.mapAreas.push({ id: 'signal', name: 'SIGNAL CHAMBER', x: 0, y: -3, z: -188, radius: 26 });
  level.mapRoutes.push([{ x: 0, y: -3, z: -160 }, { x: 0, y: -3, z: -191 }, { x: 5, y: -3, z: -201 }]);
}
