import test from 'node:test';
import assert from 'node:assert/strict';
import { nextMission } from '../src/data/missions.js';
import { Game } from '../src/core/Game.js';

test('numbered mission registry connects Levels 1–2 and stops after playable Level 3', () => {
  assert.equal(nextMission('silent-landing').number, 2);
  assert.equal(nextMission('broken-district').number, 3);
  assert.equal(nextMission('underground-signal'), null);
  assert.equal(nextMission('unknown'), null);
});

test('proceed preserves difficulty and rejects defeat, missing next level and duplicate clicks', async () => {
  const calls = [];
  const game = { state: 'cleared', mission: { id: 'silent-landing' }, difficulty: 'veteran',
    startMission(id, difficulty, options) { this.state = 'loading'; calls.push({ id, difficulty, options }); } };
  await Promise.all([Game.prototype.proceedMission.call(game), Game.prototype.proceedMission.call(game)]);
  assert.deepEqual(calls, [{ id: 'broken-district', difficulty: 'veteran', options: { direct: true } }]);
  game.state = 'dead'; await Game.prototype.proceedMission.call(game);
  game.state = 'cleared'; game.mission.id = 'underground-signal'; await Game.prototype.proceedMission.call(game);
  assert.equal(calls.length, 1);
});

test('result replay restarts only a result state and keeps the current mission', () => {
  let count = 0;
  const game = { state: 'cleared', mission: { id: 'broken-district' }, start() { count++; this.state = 'playing'; } };
  Game.prototype.replayMission.call(game); Game.prototype.replayMission.call(game);
  assert.equal(count, 1); assert.equal(game.mission.id, 'broken-district');
  game.state = 'dead'; Game.prototype.replayMission.call(game); assert.equal(count, 2);
});
