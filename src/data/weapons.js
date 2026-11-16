export const WEAPONS = Object.freeze([
  Object.freeze({
    id: 'kestrel', name: 'Kestrel AR-4', short: 'AR-4', category: 'Assault rifle',
    damage: 30, fireRate: 8.5, magazineSize: 30, reserve: 150,
    reloadDuration: 2.1, emptyReloadDuration: 2.6, range: 50,
    recoil: 0.016, spread: 0.028, aimSpread: 0.0018,
    hitscan: true, penetration: 0, movementPenalty: 0.05,
    soundRadius: 29, fireModes: ['AUTO', 'SEMI', 'BURST'],
  }),
  Object.freeze({
    id: 'vesper', name: 'Vesper P-9', short: 'P-9', category: 'Pistol',
    damage: 38, fireRate: 4.2, magazineSize: 12, reserve: 60,
    reloadDuration: 1.45, emptyReloadDuration: 1.8, range: 28,
    recoil: 0.025, spread: 0.023, aimSpread: 0.0025,
    hitscan: true, penetration: 0, movementPenalty: 0,
    soundRadius: 23, fireModes: ['SEMI'],
  }),
]);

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
    if (this.reloading || this.ammo >= this.definition.magazineSize || this.reserve <= 0) return false;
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
    if (this.reloading || this.cooldown > 0 || this.ammo <= 0) return false;
    this.ammo--; this.cooldown = 1 / this.definition.fireRate;
    return true;
  }
}
