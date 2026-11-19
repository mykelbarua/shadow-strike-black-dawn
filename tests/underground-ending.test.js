import test from 'node:test';
import assert from 'node:assert/strict';
import { undergroundReport } from '../src/world/UndergroundEnding.js';

test('mission report separates subject outcomes and derives optional objectives', () => {
  const flow = {
    evidence: ['fragment-1', 'platform-research'], flags: { 'traction-breaker': true },
    game: {
      elapsed: 123, difficulty: 'normal', mission: { id: 'underground-signal' }, encounters: { killCount: 2 },
      level: { subjects: [{ outcome: 'released' }, { outcome: 'stunned' }, { outcome: 'killed' }] },
      saves: { mission: () => ({ choices: { 'relay-copy-disable': true, 'survivors-surface': true } }) },
    },
  };
  const report = undergroundReport(flow);
  assert.equal(report.time, 123); assert.equal(report.subjects.killed, 1);
  assert.equal(report.optional.memories, 1); assert.equal(report.optional.subjectsSpared, false);
  assert.match(report.relay, /Copy/); assert.equal(report.score, 1950);
});
