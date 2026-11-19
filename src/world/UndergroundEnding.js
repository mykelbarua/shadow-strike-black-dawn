import { relayOutcome } from './FinalRelay.js';

export const ENDING_STAGE = { id: 'elevator-ending', title: 'Toward Iron Harbor', objective: 'Board the service elevator to the surface', x: 0, y: -3, z: -358 };
export const ENDING_ITEM = { id: 'elevator-ending', type: 'ending', label: 'Board the surface elevator', x: 0, y: -3, z: -357 };
export const ENDING_BEATS = [
  { duration: 6, speaker: 'VALE / ELEVATOR', text: 'The relay is quiet. I still do not know which memories belong to me.' },
  { duration: 7, speaker: 'MAYA / LIVE', text: 'You chose what to do with it. Hold onto that. Soren is moving the remaining Helios hardware through Iron Harbor.' },
  { duration: 7, speaker: 'VALE / SURFACE', text: 'Then that is where we go next. IRON HARBOR — the sea wall is burning. Dominion transports are already moving.' },
  { duration: 5, speaker: 'NEXT OPERATION', text: 'SIEGE OF IRON HARBOR. The relay outcome and survivor decision have been retained. Level 4 gameplay is not included in this build.' },
];

export function undergroundReport(flow) {
  const g = flow.game, record = g.saves.mission(g.mission.id), choices = record.choices;
  const counts = { released: 0, stunned: 0, killed: 0, conditioned: 0 };
  for (const subject of g.level.subjects) counts[subject.outcome]++;
  const optional = { memories: flow.evidence.filter(id => id.startsWith('fragment-')).length,
    research: flow.evidence.includes('platform-research'), maintenanceLedger: flow.evidence.includes('tunnel-evidence'),
    powerIsolated: Boolean(flow.flags['traction-breaker']), subjectsSpared: counts.killed === 0 };
  const score = 1000 + g.encounters.killCount * 25 + flow.evidence.length * 100 + (counts.released + counts.stunned) * 100 + (relayOutcome(choices) ? 500 : 0);
  return { time: g.elapsed, difficulty: g.difficulty, score, evidence: [...flow.evidence],
    survivor: choices['survivors-surface'] ? 'Surface escape marked' : choices['survivors-handoff'] ? 'Weapon left with shelter' : choices['survivors-continue'] ? 'Shelter holds position' : 'No decision recorded',
    subjects: counts, relay: relayOutcome(choices)?.label || 'No outcome', optional };
}

export function buildEnding(level) {
  level.bounds.minZ = -369;
  level.walkSurfaces.push({ id: 'elevator', minX: -8, maxX: 8, minZ: -369, maxZ: -350, y: -3, layer: 'lower' });
  level.box(0, -3.3, -359, 16, .6, 20, level.steel);
  for (const x of [-8.5, 8.5]) level.box(x, -.5, -359, 1, 5, 20, level.concrete, true);
  level.label('SURFACE ELEVATOR / IRON HARBOR', 0, .2, -355, 10, .55);
  level.box(0, -1, -364, 7, 4, .3, level.teal);
  level.mapAreas.push({ id: 'elevator', name: 'SURFACE ELEVATOR', x: 0, y: -3, z: -358, radius: 12 });
}
