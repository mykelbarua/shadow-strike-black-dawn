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
    if (this.context) {
      if (paused) this.context.suspend().catch(() => {});
      else this.context.resume().catch(() => {});
    }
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
  }
  shot(pistol = false, distance = 0, pan = 0) {
    const volume = 1 / (1 + distance * 0.055);
    this.noise(pistol ? 0.16 : 0.2, 1.8 * volume, 650, pan);
    this.tone(pistol ? 170 : 130, 0.16, 0.27 * volume, 'triangle', 45, pan);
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
