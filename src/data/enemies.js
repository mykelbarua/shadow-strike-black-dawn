// Archetype behavior data. Every field drives combat, perception, or damage
// rules in Enemy/EncounterManager — none are decorative.
export const ARCHETYPES = Object.freeze({
  rifle: Object.freeze({
    label: 'Rifleman', health: 100, speed: 1, damage: 13, fireInterval: [0.65, 1.15],
    spread: 1, range: 38, vision: 27, hearing: 1, grenades: false,
  }),
  assault: Object.freeze({
    label: 'Assault gunner', health: 80, speed: 1.35, damage: 9, fireInterval: [0.35, 0.6],
    spread: 1.3, range: 14, vision: 20, hearing: 1.2, preferred: 'close', grenades: true,
  }),
  sniper: Object.freeze({
    label: 'Marksman', health: 70, speed: 0.8, damage: 34, fireInterval: [2.2, 3.4],
    spread: 0.5, range: 75, vision: 36, hearing: 0.7, glint: 0.9,
  }),
  shield: Object.freeze({
    label: 'Shield trooper', health: 140, speed: 0.75, damage: 11, fireInterval: [0.9, 1.4],
    spread: 1.1, range: 26, vision: 24, hearing: 0.9, frontalBlock: 0.75,
  }),
  operator: Object.freeze({
    label: 'Technician', health: 90, speed: 1, damage: 7, fireInterval: [1.2, 1.8],
    spread: 1.2, range: 30, vision: 24, hearing: 1, engineer: true,
  }),
  heavy: Object.freeze({
    label: 'Heavy trooper', health: 260, speed: 0.6, damage: 18, fireInterval: [1, 1.5],
    spread: 0.9, range: 30, vision: 26, hearing: 0.8, armor: 0.45, weakPoint: 1.6,
  }),
  commander: Object.freeze({
    label: 'Field commander', health: 150, speed: 0.9, damage: 15, fireInterval: [0.7, 1.1],
    spread: 0.85, range: 34, vision: 30, hearing: 1, grenades: true, commandRadius: 22,
  }),
});

export const MAX_ACTIVE_ENEMIES = 10;
export const MAX_ACTIVE_GRENADES = 2;
export const GRENADE_COOLDOWN = 9;
