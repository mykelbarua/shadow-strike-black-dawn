// All ballistics fields drive real behavior: headshot zones, falloff, movement
// accuracy, movement penalty, sound radius, and per-kind audio/model profiles.
export const WEAPONS = Object.freeze([
  Object.freeze({
    id: 'kestrel', name: 'Kestrel AR-4', short: 'AR-4', category: 'Assault rifle', kind: 'rifle', ammoType: 'rifle',
    damage: 30, headshot: 2.4, fireRate: 8.5, magazineSize: 30, reserve: 150, reserveLimit: 150,
    reloadDuration: 2.1, emptyReloadDuration: 2.6, range: 50, falloffSpan: 100, falloffFloor: 0.5,
    recoil: 0.016, spread: 0.028, aimSpread: 0.0018, moveSpread: 0.05, penetration: 0, movementPenalty: 0.05,
    soundRadius: 29, fireModes: ['AUTO', 'SEMI', 'BURST'],
  }),
  Object.freeze({
    id: 'vesper', name: 'Vesper P-9', short: 'P-9', category: 'Pistol', kind: 'pistol', ammoType: 'pistol',
    damage: 38, headshot: 2.2, fireRate: 4.2, magazineSize: 12, reserve: 60, reserveLimit: 60,
    reloadDuration: 1.45, emptyReloadDuration: 1.8, range: 28, falloffSpan: 60, falloffFloor: 0.5,
    recoil: 0.025, spread: 0.023, aimSpread: 0.0025, moveSpread: 0.04, penetration: 0, movementPenalty: 0,
    soundRadius: 23, fireModes: ['SEMI'],
  }),
  Object.freeze({
    id: 'hornet', name: 'Hornet SM-7', short: 'SM-7', category: 'Submachine gun', kind: 'smg', ammoType: 'smg',
    damage: 16, headshot: 2, fireRate: 13, magazineSize: 32, reserve: 160, reserveLimit: 160,
    reloadDuration: 1.9, emptyReloadDuration: 2.3, range: 18, falloffSpan: 30, falloffFloor: 0.35,
    recoil: 0.011, spread: 0.034, aimSpread: 0.004, moveSpread: 0.03, penetration: 0, movementPenalty: 0.03,
    soundRadius: 24, fireModes: ['AUTO', 'SEMI'],
  }),
  Object.freeze({
    id: 'breacher', name: 'Breacher SG-12', short: 'SG-12', category: 'Shotgun', kind: 'shotgun', ammoType: 'shell',
    damage: 11, headshot: 1.6, pellets: 8, fireRate: 1.1, magazineSize: 6, reserve: 36, reserveLimit: 36,
    reloadDuration: 2.8, emptyReloadDuration: 3.2, range: 11, falloffSpan: 9, falloffFloor: 0.15,
    recoil: 0.05, spread: 0.05, aimSpread: 0.032, moveSpread: 0.05, penetration: 0, movementPenalty: 0.09,
    soundRadius: 34, fireModes: ['SEMI'],
  }),
  Object.freeze({
    id: 'longbow', name: 'Longbow DM-8', short: 'DM-8', category: 'Marksman rifle', kind: 'marksman', ammoType: 'marksman',
    damage: 55, headshot: 2.6, fireRate: 1.7, magazineSize: 10, reserve: 50, reserveLimit: 50,
    reloadDuration: 2.5, emptyReloadDuration: 2.9, range: 60, falloffSpan: 160, falloffFloor: 0.6,
    recoil: 0.04, spread: 0.05, aimSpread: 0.0009, moveSpread: 0.09, penetration: 0, movementPenalty: 0.11,
    soundRadius: 33, fireModes: ['SEMI'],
  }),
  Object.freeze({
    id: 'vigil', name: 'Vigil SR-50', short: 'SR-50', category: 'Sniper rifle', kind: 'sniper', ammoType: 'sniper',
    damage: 95, headshot: 3, fireRate: 0.8, magazineSize: 5, reserve: 25, reserveLimit: 25,
    reloadDuration: 3.1, emptyReloadDuration: 3.5, range: 90, falloffSpan: 240, falloffFloor: 0.7,
    recoil: 0.06, spread: 0.07, aimSpread: 0.0004, moveSpread: 0.14, penetration: 0, movementPenalty: 0.14,
    soundRadius: 40, fireModes: ['SEMI'],
  }),
  Object.freeze({
    id: 'anvil', name: 'Anvil LMG-30', short: 'LMG-30', category: 'Light machine gun', kind: 'lmg', ammoType: 'lmg',
    damage: 26, headshot: 2, fireRate: 10, magazineSize: 75, reserve: 225, reserveLimit: 225,
    reloadDuration: 3.6, emptyReloadDuration: 4.1, range: 45, falloffSpan: 110, falloffFloor: 0.5,
    recoil: 0.02, spread: 0.04, aimSpread: 0.006, moveSpread: 0.06, penetration: 0, movementPenalty: 0.18,
    soundRadius: 32, fireModes: ['AUTO'],
  }),
  Object.freeze({
    id: 'warden', name: 'Warden .40', short: 'W.40', category: 'Pistol', kind: 'pistol', ammoType: 'pistol',
    damage: 45, headshot: 2.2, fireRate: 3.4, magazineSize: 9, reserve: 45, reserveLimit: 45,
    reloadDuration: 1.6, emptyReloadDuration: 1.9, range: 30, falloffSpan: 70, falloffFloor: 0.55,
    recoil: 0.03, spread: 0.02, aimSpread: 0.002, moveSpread: 0.04, penetration: 0, movementPenalty: 0,
    soundRadius: 26, fireModes: ['SEMI'],
  }),
  Object.freeze({
    id: 'talon', name: 'Talon CQC Blade', short: 'Blade', category: 'Melee', kind: 'melee', ammoType: 'none',
    damage: 70, headshot: 1.5, melee: true, reach: 2.3, fireRate: 1.4, magazineSize: 0, reserve: 0, reserveLimit: 0,
    reloadDuration: 0, emptyReloadDuration: 0, range: 2.3, falloffSpan: 1, falloffFloor: 1,
    recoil: 0.01, spread: 0, aimSpread: 0, moveSpread: 0, penetration: 0, movementPenalty: 0,
    soundRadius: 4, fireModes: ['MELEE'],
  }),
]);

export const AMMO_TYPES = Object.freeze(['pistol', 'smg', 'rifle', 'shell', 'marksman', 'sniper', 'lmg']);

export class WeaponState {
  constructor(definition) {
    this.definition = definition;
    this.reset();
  }
  reset() {
    this.ammo = this.definition.magazineSize;
    this.reserve = this.definition.reserve;
    this.modeIndex = 0; this.cooldown = 0;
    this.reloadTime = 0; this.reloadDuration = 0; this.burst = 0;
  }
  get mode() { return this.definition.fireModes[this.modeIndex]; }
  get reloading() { return this.reloadTime > 0; }
  get progress() { return this.reloading ? 1 - this.reloadTime / this.reloadDuration : -1; }
  cycleMode() { this.modeIndex = (this.modeIndex + 1) % this.definition.fireModes.length; this.burst = 0; }
  reload() {
    if (this.reloading || this.definition.melee || this.ammo >= this.definition.magazineSize || this.reserve <= 0) return false;
    this.reloadDuration = this.ammo === 0 ? this.definition.emptyReloadDuration : this.definition.reloadDuration;
    this.reloadTime = this.reloadDuration; this.burst = 0;
    return true;
  }
  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.reloadTime > 0) {
      this.reloadTime = Math.max(0, this.reloadTime - dt);
      if (!this.reloadTime) {
        const transfer = Math.min(this.definition.magazineSize - this.ammo, this.reserve);
        this.ammo += transfer; this.reserve -= transfer;
      }
    }
  }
  fire() {
    if (this.reloading || this.cooldown > 0) return false;
    if (!this.definition.melee) {
      if (this.ammo <= 0) return false;
      this.ammo--;
    }
    this.cooldown = 1 / this.definition.fireRate;
    return true;
  }
}
