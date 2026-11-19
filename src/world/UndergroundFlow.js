import { MissionFlow } from './MissionFlow.js';
import { MissionSequence, signalOpening } from './MissionSequence.js';

export class UndergroundFlow extends MissionFlow {
  constructor(game) {
    super(game);
    this.cues = [];
    this.openingKey = event => {
      if (event.code === 'Escape' && game.state === 'cinematic') {
        event.preventDefault(); game.pause();
      }
    };
    window.addEventListener('keydown', this.openingKey);
  }

  stopCues() {
    for (const cue of this.cues || []) this.game.audio.stopCue(cue);
    this.cues = [];
  }

  restart() {
    super.restart();
    this.sequence?.cancel(); this.stopCues();
    this.ready = false; this.openingPaused = false;
    this.game.level.setPostCrash(true);
  }

  beginOpening(withRecap) {
    const g = this.game;
    this.stopCues();
    g.level.setPostCrash(false);
    g.state = 'cinematic';
    g.input.active = false;
    g.player.model.group.visible = false;
    g.ui.setScreen('cinematic');
    this.openingPanel = g.ui.root.querySelector('[data-screen="cinematic"]');
    this.skipButton = this.openingPanel.querySelector('[data-action="skip-opening"]');
    this.continueButton = this.openingPanel.querySelector('[data-action="continue-opening"]');
    const speaker = this.openingPanel.querySelector('[data-sequence-speaker]');
    const line = this.openingPanel.querySelector('[data-sequence-line]');
    this.skipButton.hidden = false;
    this.continueButton.hidden = true;
    this.skipButton.focus();
    g.audio.setPaused(false);
    g.audio.start();
    this.sequence = new MissionSequence(signalOpening(withRecap), beat => {
      speaker.textContent = beat.speaker;
      line.textContent = beat.text;
      let cue;
      if (beat.cue === 'radio') cue = g.audio.noise(0.35, 0.23, 1200);
      if (beat.cue === 'rail') cue = g.audio.tone(68, 1.1, 0.14, 'triangle', 40);
      if (beat.cue === 'crash') cue = g.audio.noise(0.7, 0.6, 350);
      if (beat.cue === 'rain') cue = g.audio.noise(1.4, 0.22, 800);
      if (cue) this.cues.push(cue);
    }, (beat, progress, dt = 0) => {
      g.level.drawOpening(g.view.camera, beat.shot, progress, g.settings.value, dt);
    }, () => {
      this.stopCues();
      g.level.setPostCrash(true);
      g.player.position.set(g.level.spawn.x, g.level.spawn.y, g.level.spawn.z);
      this.ready = true;
      this.skipButton.hidden = true;
      this.continueButton.hidden = false;
      this.continueButton.focus();
      speaker.textContent = 'THE DERAILMENT';
      line.textContent = 'Vale regains consciousness in the damaged carriage.';
      g.level.drawOpening(g.view.camera, 'crash', 1, g.settings.value, 0);
      g.audio.setPaused(true);
    });
  }

  updateOpening(dt) {
    if (!document.hidden && !this.openingPaused) this.sequence?.update(dt);
  }
  pauseOpening() {
    if (this.game.state !== 'cinematic') return false;
    this.openingPaused = true;
    this.game.state = 'paused';
    this.game.audio.setPaused(true);
    this.game.ui.setScreen('paused');
    return true;
  }
  resumeOpening() {
    this.openingPaused = false;
    this.game.state = 'cinematic';
    this.game.ui.setScreen('cinematic');
    this.game.audio.setPaused(this.ready);
    (this.ready ? this.continueButton : this.skipButton).focus();
  }
  skipOpening() { if (this.game.state === 'cinematic') this.sequence?.skip(); }
  continueOpening() {
    if (!this.ready || this.game.state !== 'cinematic') return;
    this.ready = false;
    this.game.camera.reset();
    this.game.enterMission();
  }

  dispose() {
    this.sequence?.cancel(); this.stopCues();
    window.removeEventListener('keydown', this.openingKey);
    super.dispose();
  }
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
