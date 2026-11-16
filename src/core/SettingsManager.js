export const SETTINGS_KEY = 'shadow-strike.settings.v1';
export const DEFAULT_SETTINGS = Object.freeze({
  quality: 'medium', sensitivity: 1, fov: 68,
  master: 0.65, music: 0.35, effects: 0.75,
  mute: false, invertY: false, reducedMotion: false, showFps: false,
});

export function sanitizeSettings(value) {
  const source = value && typeof value === 'object' ? value : {};
  const result = { ...DEFAULT_SETTINGS };
  for (const key of ['mute', 'invertY', 'reducedMotion', 'showFps']) {
    if (typeof source[key] === 'boolean') result[key] = source[key];
  }
  if (['low', 'medium', 'high'].includes(source.quality)) result.quality = source.quality;
  for (const [key, min, max] of [['sensitivity', 0.2, 3], ['fov', 50, 90], ['master', 0, 1], ['music', 0, 1], ['effects', 0, 1]]) {
    if (typeof source[key] === 'number' && Number.isFinite(source[key])) result[key] = Math.min(max, Math.max(min, source[key]));
  }
  return result;
}

export class SettingsManager {
  constructor() {
    this.storageAvailable = true;
    try { this.value = sanitizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY))); }
    catch { this.value = { ...DEFAULT_SETTINGS }; }
  }
  update(patch) {
    this.value = sanitizeSettings({ ...this.value, ...patch });
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.value)); }
    catch { this.storageAvailable = false; }
    return this.value;
  }
}
