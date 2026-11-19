import { DEFAULT_BINDINGS, sanitizeBindings } from '../input/bindings.js';

export const SETTINGS_KEY = 'shadow-strike.settings.v1';
export const DEFAULT_SETTINGS = Object.freeze({
  quality: 'medium', sensitivity: 1, touchSensitivity: 1, fov: 68, subtitleScale: 1, darkness: 1, cameraShake: 1,
  master: 0.65, music: 0.35, effects: 0.75,
  mute: false, invertY: false, reducedMotion: false, showFps: false, minimap: true, objectiveMarkers: true,
  bindings: DEFAULT_BINDINGS,
});

export function sanitizeSettings(value) {
  const source = value && typeof value === 'object' ? value : {};
  const result = { ...DEFAULT_SETTINGS, bindings: sanitizeBindings(source.bindings) };
  for (const key of ['mute', 'invertY', 'reducedMotion', 'showFps', 'minimap', 'objectiveMarkers']) {
    if (typeof source[key] === 'boolean') result[key] = source[key];
  }
  if (['low', 'medium', 'high'].includes(source.quality)) result.quality = source.quality;
  for (const [key, min, max] of [['darkness', 0.7, 1.6], ['cameraShake', 0, 1], ['subtitleScale', 0.8, 1.6], ['sensitivity', 0.2, 3], ['touchSensitivity', 0.2, 3], ['fov', 50, 90], ['master', 0, 1], ['music', 0, 1], ['effects', 0, 1]]) {
    if (typeof source[key] === 'number' && Number.isFinite(source[key])) result[key] = Math.min(max, Math.max(min, source[key]));
  }
  return result;
}

export class SettingsManager {
  constructor(touchDevice = false) {
    this.storageAvailable = true;
    let stored;
    try { stored = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch { stored = null; }
    this.value = sanitizeSettings(stored);
    if (touchDevice && !['low', 'medium', 'high'].includes(stored?.quality)) this.value.quality = 'low';
  }
  update(patch) {
    this.value = sanitizeSettings({ ...this.value, ...patch });
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.value)); }
    catch { this.storageAvailable = false; }
    return this.value;
  }
}
