export const DIFFICULTIES = Object.freeze({
  story: { name: 'Story', incomingDamage: 0.65, enemySpread: 1.45, reserveScale: 1.5 },
  normal: { name: 'Normal', incomingDamage: 1, enemySpread: 1, reserveScale: 1 },
  veteran: { name: 'Veteran', incomingDamage: 1.35, enemySpread: 0.85, reserveScale: 0.8 },
});

export const MISSIONS = Object.freeze([
  { id: 'silent-landing', number: 1, title: 'Silent Landing', location: 'Warden Coast / Gate 03',
    description: 'Enter Vardona, break the coastal cordon, and follow Maya Rook’s trail toward the city.',
    duration: '5–10 min', recommended: 'Kestrel AR-4 + Vesper P-9', evidenceTotal: 0,
    briefing: 'Captain Arin Vale has landed on the Vardonan coast. Intelligence officer Maya Rook went missing investigating the Dominion Front and a stolen energy device, the Helios Core. Secure Gate 03 to reach the city.',
    objective: 'Break the Dominion cordon', exit: { x: 0, y: 0, z: -29 },
    map: { areas: [{ name: 'Landing pier', x: 0, z: 23 }, { name: 'Cargo lanes', x: -12, z: -5 }, { name: 'Gate 03', x: 0, z: -29 }], routes: [[{ x: 0, z: 23 }, { x: 0, z: 8 }, { x: -4, z: 0 }, { x: -4, z: -17 }, { x: 0, z: -29 }]] } },
  { id: 'broken-district', number: 2, title: 'Broken District', location: 'Aster Ward / Evacuation sector',
    description: 'Search the abandoned district for Maya’s contact and uncover why the evacuation was staged.',
    duration: '15–25 min target', recommended: 'Kestrel AR-4 + Vesper P-9', evidenceTotal: 3,
    briefing: 'Beyond the coastal defenses lies Aster Ward, now called the Broken District. The official evacuation blamed industrial contamination. Find Maya Rook’s dead drop and uncover what the Dominion Front is hiding.',
    objective: 'Enter the evacuation checkpoint', exit: { x: 0, y: 0, z: -75 },
    map: { areas: [{ name: 'Evacuation gate', x: 0, z: 65 }, { name: 'Residences / roof stairs', x: -16, z: 35 }, { name: 'Market / east roof', x: 0, z: -5 }, { name: 'T: utility ramp below street', x: 21.5, z: -25 }, { name: 'Command post', x: 0, z: -58 }], routes: [[{ x: 0, z: 65 }, { x: 0, z: 45 }, { x: -13, z: 35 }, { x: -13, z: 20 }, { x: 0, z: 10 }, { x: 18, z: -15 }, { x: 18, z: -38 }, { x: 0, z: -50 }, { x: 0, z: -75 }]] } },
]);
export const missionById = id => MISSIONS.find(mission => mission.id === id);
