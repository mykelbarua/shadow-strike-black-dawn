import { NavigationSystem } from '../ai/NavigationSystem.js';

export const C9_AREAS = [
  { id: 'c9-street', name: 'C-9 STREET', x: 0, y: 4, z: 32, radius: 16 },
  { id: 'c9-crash', name: 'DERAILMENT / SERVICE', x: 0, y: 0, z: -18, radius: 20 },
  { id: 'platform-zero', name: 'PLATFORM ZERO', x: 0, y: 0, z: -53, radius: 28 },
  { id: 'maintenance', name: 'MAINTENANCE DECK', x: 9.5, y: 3, z: -56, radius: 16 },
];

export function undergroundFloor(position) {
  return position.z > 20 && position.y > 2 ? 'STREET / +4 m' : position.y > 1.5 ? 'MAINTENANCE / +3 m' : position.y < -1.5 ? 'LOWER TUNNELS / −3 m' : 'TRANSFER / 0 m';
}

export function discoverAreas(areas, position, known) {
  for (const area of areas) if (Math.abs(area.y - position.y) < 1.6 && Math.hypot(area.x - position.x, area.z - position.z) < area.radius) known.add(area.id);
  return areas.filter(area => known.has(area.id) && Math.abs(area.y - position.y) < 1.6);
}

export function refreshUndergroundNavigation(game) {
  const navigation = new NavigationSystem(game.level);
  game.navigation = navigation;
  for (const unit of game.encounters.units) { unit.enemy.navigation = navigation; unit.enemy.path = []; unit.enemy.pathTimer = 0; }
  game.map.routeTimer = 0; game.map.route = [];
}

export function buildMapBoards(level) {
  level.mapAreas = C9_AREAS.map(area => ({ ...area }));
  level.connectors = [{ name: 'C-9 STAIRS', x: 0, y: 0, z: 13 }, { name: 'UP / MAINTENANCE', x: 9.5, y: 0, z: -36 }, { name: 'DOWN / PLATFORM', x: 9.5, y: 3, z: -64 }];
  level.label('C-9 MAP / WEST VENT | EAST UP', -5, 2.4, -31.5, 7, 0.5);
  level.label('MAIN HALL → DECONTAMINATION', 0, 2.6, -59, 7, 0.45);
  level.label('WEST VENT → SOUTH EXIT', -12, 1, -70, 3.4, 0.4);
  level.label('MAINTENANCE ↓ EXIT', 9.5, 4.2, -63, 4.2, 0.4);
}
