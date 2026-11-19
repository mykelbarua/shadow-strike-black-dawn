import { MissionFlow } from './MissionFlow.js';

export class UndergroundFlow extends MissionFlow {
  get exitReady() { return true; }

  get target() {
    return { ...this.game.level.exit, label: 'Reach the C-9 service access' };
  }

  interact() {
    if (!this.game.nearExit) return;
    this.game.showMissions();
    this.game.ui.showToast('C-9 entrance preview complete.');
  }

  update(dt) {
    const { game } = this;
    super.update(dt);
    if (game.state !== 'playing') return;
    const key = game.input.touchMode ? 'TAP INTERACT' : `[ ${game.input.bindingLabel('interact')} ]`;
    this.prompt = game.nearExit ? `${key} End entrance preview` : '';
  }
}
