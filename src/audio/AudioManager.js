// Original procedural audio. No media downloads, speech services, or autoplay.
export class AudioManager {
  constructor(settings) { this.settings = settings; this.available = true; this.active = false; this.nodes = new Set(); }
  async start() {
    try {
      if (!this.context) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) { this.available = false; return; }
        this.context = new Context();
        this.master = this.context.createGain();
        this.master.connect(this.context.destination);
        this.effects = this.context.createGain(); this.effects.connect(this.master);
        this.music = this.context.createGain(); this.music.connect(this.master);
        this.noiseBuffer = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
        const samples = this.noiseBuffer.getChannelData(0);
        let previous = 0;
        for (let i = 0; i < samples.length; i++) {
          previous = (previous + (Math.random() * 2 - 1) * 0.02) / 1.02;
          samples[i] = previous * 5;
        }
        this.rain = this.context.createBufferSource(); this.rain.buffer = this.noiseBuffer; this.rain.loop = true;
        const filter = this.context.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 650;
        this.rainGain = this.context.createGain(); this.rainGain.gain.value = 0.13;
        this.rain.connect(filter); filter.connect(this.rainGain); this.rainGain.connect(this.effects); this.rain.start();
        // District ambience: low wind bed under a lighter rain wash.
        this.wind = this.context.createBufferSource(); this.wind.buffer = this.noiseBuffer; this.wind.loop = true;
        const windFilter = this.context.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 300;
        this.windGain = this.context.createGain(); this.windGain.gain.value = 0;
        this.wind.connect(windFilter); windFilter.connect(this.windGain); this.windGain.connect(this.effects); this.wind.start();
        this.nodes.add(this.wind);
        for (const frequency of [55, 82.41, 110.2]) {
          const oscillator = this.context.createOscillator();
          const gain = this.context.createGain(); gain.gain.value = 0.025;
          oscillator.type = 'sine'; oscillator.frequency.value = frequency;
          oscillator.connect(gain); gain.connect(this.music); oscillator.start();
          this.nodes.add(oscillator);
        }
        this.applySettings(this.settings);
      }
      await this.context.resume(); this.active = true;
      this.setAmbience(this.ambience);
      if (this.paused) await this.context.suspend();
    } catch { this.available = false; }
  }
  applySettings(settings) {
    this.settings = settings;
    if (!this.context) return;
    this.master.gain.setTargetAtTime(settings.mute ? 0 : settings.master, this.context.currentTime, 0.04);
    this.effects.gain.value = settings.effects;
    this.music.gain.value = settings.music;
  }
  setPaused(paused) {
    this.paused = paused;
    if (this.context) {
      if (paused) this.context.suspend().catch(() => {});
      else this.context.resume().catch(() => {});
    }
  }
  // Region ambience: the harbor carries steady rain; the district trades it
  // for a low wind bed.
  setAmbience(profile = 'harbor') {
    this.ambience = profile;
    if (!this.context) return;
    const levels = profile === 'underground' ? { rain: 0, wind: .065 } : profile === 'district' ? { rain: 0.04, wind: 0.1 } : { rain: 0.13, wind: 0 };
    this.rainGain.gain.setTargetAtTime(levels.rain, this.context.currentTime, 0.3);
    if (this.windGain) this.windGain.gain.setTargetAtTime(levels.wind, this.context.currentTime, 0.3);
  }
  tone(frequency, duration, gain = 0.1, type = 'sine', endFrequency = frequency, pan = 0) {
    if (!this.context || this.context.state !== 'running' || this.nodes.size > 35) return;
    const ctx = this.context, time = ctx.currentTime;
    const source = ctx.createOscillator(); source.type = type;
    source.frequency.setValueAtTime(frequency, time);
    source.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), time + duration);
    const envelope = ctx.createGain(); envelope.gain.setValueAtTime(gain, time);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + duration);
    const panner = ctx.createStereoPanner(); panner.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(envelope); envelope.connect(panner); panner.connect(this.effects);
    source.start(); source.stop(time + duration);
    this.nodes.add(source);
    source.onended = () => { this.nodes.delete(source); source.disconnect(); envelope.disconnect(); panner.disconnect(); };
    return source;
  }
  noise(duration, gain, cutoff = 1800, pan = 0) {
    if (!this.context || this.context.state !== 'running' || this.nodes.size > 35) return;
    const ctx = this.context, time = ctx.currentTime;
    const source = ctx.createBufferSource(); source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = cutoff;
    const envelope = ctx.createGain(); envelope.gain.setValueAtTime(gain, time);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + duration);
    const panner = ctx.createStereoPanner(); panner.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(filter); filter.connect(envelope); envelope.connect(panner); panner.connect(this.effects);
    source.start(time, Math.random()); source.stop(time + duration);
    this.nodes.add(source);
    source.onended = () => { this.nodes.delete(source); source.disconnect(); filter.disconnect(); envelope.disconnect(); panner.disconnect(); };
    return source;
  }
  stopTransient() {
    for (const source of this.nodes) if (source.onended) this.stopCue(source);
  }
  stopCue(source) {
    if (!source) return;
    try { source.stop(); } catch { /* Already ended. */ }
    source.disconnect(); this.nodes.delete(source);
  }
  shot(profile = 'rifle', distance = 0, pan = 0) {
    if (typeof profile === 'boolean') profile = profile ? 'pistol' : 'rifle';
    const volume = 1 / (1 + distance * 0.055);
    const profiles = {
      rifle: { dur: 0.2, gain: 1.8, hp: 650, tone: [130, 0.16, 0.27, 'triangle', 45] },
      pistol: { dur: 0.16, gain: 1.6, hp: 750, tone: [170, 0.14, 0.24, 'triangle', 55] },
      smg: { dur: 0.13, gain: 1.4, hp: 800, tone: [200, 0.11, 0.2, 'triangle', 70] },
      shotgun: { dur: 0.3, gain: 2.2, hp: 420, tone: [90, 0.24, 0.3, 'triangle', 35] },
      marksman: { dur: 0.22, gain: 1.9, hp: 700, tone: [110, 0.18, 0.28, 'triangle', 40] },
      sniper: { dur: 0.34, gain: 2.3, hp: 500, tone: [75, 0.28, 0.3, 'triangle', 30] },
      lmg: { dur: 0.18, gain: 1.7, hp: 600, tone: [100, 0.15, 0.26, 'triangle', 40] },
      melee: { dur: 0.09, gain: 0.5, hp: 1200, tone: [300, 0.08, 0.08, 'sine', 140] },
      carbine: { dur: 0.15, gain: 1.5, hp: 760, tone: [155, 0.12, 0.22, 'triangle', 55] },
      autoshotgun: { dur: 0.25, gain: 2, hp: 460, tone: [100, 0.2, 0.28, 'triangle', 38] },
      machinepistol: { dur: 0.1, gain: 1.25, hp: 940, tone: [225, 0.08, 0.16, 'triangle', 80] },
    };
    const p = profiles[profile] || profiles.rifle;
    this.noise(p.dur, p.gain * volume, p.hp, pan);
    this.tone(p.tone[0], p.tone[1], p.tone[2] * volume, p.tone[3], p.tone[4], pan);
  }
  reload() { this.noise(0.12, 0.65, 2300); this.tone(360, 0.06, 0.06, 'square', 180); }
  step(sprint = false) { this.noise(0.065, sprint ? 0.3 : 0.18, 500); this.tone(70, 0.06, 0.04, 'triangle', 40); }
  impact() { this.noise(0.08, 0.35, 1800); }
  hit() { this.tone(740, 0.05, 0.055, 'sine', 480); }
  hurt() { this.noise(0.2, 0.5, 150); this.tone(55, 0.3, 0.16, 'sine', 25); }
  alert() { this.tone(440, 0.22, 0.035, 'triangle', 600); }
  empty() { this.tone(180, 0.025, 0.05, 'square', 90); }
  dispose() {
    this.rain?.stop();
    for (const node of this.nodes) { try { node.stop(); } catch { /* Already ended. */ } }
    this.nodes.clear(); this.context?.close();
  }
}
