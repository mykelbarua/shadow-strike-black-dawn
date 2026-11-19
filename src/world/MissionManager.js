import { missionById } from '../data/missions.js';
import { Level } from './Level.js';

export const MISSION_LOADERS = Object.freeze({
  'silent-landing': async () => Level,
  'broken-district': async () => (await import('./BrokenDistrict.js')).BrokenDistrict,
  'underground-signal': async () => (await import('./UndergroundSignal.js')).UndergroundSignal
});

export class MissionManager {
  constructor(game, saves) { this.game = game; this.saves = saves; this.token = 0; this.id = 'silent-landing'; }
  get definition() { return missionById(this.id); }
  async load(id, difficulty = 'normal') {
    const definition = missionById(id);
    if (!definition) { this.game.showMissions(); this.game.ui.showToast('Unknown mission. Select an available operation.', 5); return false; }
    const token = ++this.token, game = this.game;
    game.state = 'loading'; game.input.active = false; game.input.unlock();
    game.ui.setScreen('loading');
    await new Promise(resolve => setTimeout(resolve, 30));
    if (token !== this.token) return false;
    try {
      game.unloadMission();
      const Constructor = await MISSION_LOADERS[id]();
      if (token !== this.token) return false;
      game.level = new Constructor(game.view.scene);
      this.id = id; game.difficulty = difficulty;
      game.installMission();
      this.saves.setMission(id, { difficulty });
      return true;
    } catch (error) {
      if (token !== this.token) return false;
      game.showMissions();
      game.ui.showToast(`Mission could not load: ${error.message}`, 8);
      return false;
    }
  }
  cancel() { this.token++; }
  setFlow(flow) { this.flow = flow; }
  get stage() { return this.flow?.stage || 0; }
  set stage(value) { if (this.flow) this.flow.stage = value; }
  get stages() { return this.flow?.stages || []; }
  get discovered() { return this.flow?.discovered || []; }
  get target() { return this.flow?.target || this.definition.exit; }
  get objective() { return this.flow?.objective || this.definition.objective; }
  get briefing() { return this.definition.briefing; }
  get hasRecap() {
    const progress = this.saves.value.missions;
    if (this.id === 'underground-signal') return !progress['broken-district'].completed;
    return this.id === 'broken-district' && !progress['silent-landing'].completed;
  }
  beginBriefing(callback) { this.beginCallback = callback; }
  finishBriefing(action) {
    if (this.game.state !== 'briefing') return;
    const callback = this.beginCallback;
    this.beginCallback = null;
    callback?.(action);
  }
  update(dt) { this.flow?.update(dt); }
  dispose() { this.flow?.dispose(); this.flow = null; }
  restoreCheckpoint() { if (!this.flow) return false; const snapshot = this.saves.value.missions[this.id].checkpoint; if (!snapshot) return false; this.flow.restore(snapshot); return true; }
}
