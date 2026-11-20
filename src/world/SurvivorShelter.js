import { CharacterModel } from '../rendering/CharacterModel.js';

export const SURVIVOR_STAGE = { id: 'survivors', title: 'The Survivors', objective: 'Speak to Voss, Tomas and Nia in the shelter', x: 0, y: -3, z: -151 };
export const SURVIVOR_ITEMS = [
  { id: 'voss', type: 'survivors', label: 'Speak to Voss, Tomas and Nia', x: 0, y: -3, z: -150 },
  { id: 'shelter-continue', type: 'shelter-exit', label: 'Continue toward the Orpheus signal', x: 0, y: -3, z: -160 },
];
export const SURVIVOR_CHOICES = ['survivors-surface', 'survivors-continue', 'survivors-handoff'];
export function commitSurvivor(choices, id) {
  if (!SURVIVOR_CHOICES.includes(id) || SURVIVOR_CHOICES.some(choice => choices[choice])) return false;
  choices[id] = true; return true;
}
export function handoffWeapon(states, equipped, weaponId) {
  const index = states.findIndex(state => state.definition.id === weaponId);
  if (!equipped.includes(index) || ['Pistol', 'Melee'].includes(states[index]?.definition.category)) return null;
  return equipped.filter(entry => entry !== index);
}
export function buildShelter(level) {
  level.bounds.minZ = -165;
  level.walkSurfaces.push({ id: 'shelter', minX: -12, maxX: 12, minZ: -165, maxZ: -143, y: -3, layer: 'lower' });
  level.box(0, -3.3, -154, 24, .6, 22, level.dark);
  for (const x of [-12.5,12.5]) level.box(x, -.7, -154, 1, 4.6, 22, level.concrete, true);
  level.label('SHELTER / SAFE FIELD STATION', 0, .1, -145, 9, .5);
  level.label('ORPHEUS → SOUTH / SURFACE ← WEST', 0, -.2, -158, 10, .5);
  level.survivors = [-3,0,3].map((x, i) => {
    const model = new CharacterModel(); model.group.position.set(x, -3, -152); model.setWeapon('melee');
    level.group.add(model.group); level.label(['VOSS','TOMAS','NIA'][i], x, -.8, -151.5, 2, .35);
    return model;
  });
  level.box(6, -2.4, -151, 2, 1.2, 2, level.white);
  level.mapAreas.push({ id: 'shelter', name: 'SURVIVORS SHELTER', x: 0, y: -3, z: -153, radius: 15 });
}
