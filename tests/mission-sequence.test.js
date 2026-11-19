import test from 'node:test';
import assert from 'node:assert/strict';
import { MissionSequence, signalOpening, C9_RECAP } from '../src/world/MissionSequence.js';

test('the standalone recap lasts 38 seconds and precedes the train opening', () => {
  assert.equal(C9_RECAP.reduce((seconds, beat) => seconds + beat.duration, 0), 38);
  assert.equal(signalOpening(true)[3].cue, 'radio');
  assert.equal(signalOpening(false)[0].cue, 'rain');
});

test('natural completion and skipping each hand off exactly once', () => {
  for (const skip of [false, true]) {
    const shown = [];
    let handoffs = 0;
    const sequence = new MissionSequence(signalOpening(false), beat => shown.push(beat.shot), () => {}, () => handoffs++);
    if (skip) sequence.skip(); else sequence.update(30);
    sequence.skip(); sequence.update(30);
    assert.equal(handoffs, 1);
    assert.equal(sequence.active, false);
    assert.equal(shown.at(-1), skip ? 'street' : 'crash');
  }
});

test('cancelled openings cannot hand off after leaving the mission', () => {
  let handoffs = 0;
  const sequence = new MissionSequence(signalOpening(true), () => {}, () => {}, () => handoffs++);
  sequence.cancel(); sequence.update(200); sequence.skip();
  assert.equal(handoffs, 0);
});
