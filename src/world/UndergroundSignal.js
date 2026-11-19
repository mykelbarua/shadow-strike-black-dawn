import { Level } from './Level.js';
import { UndergroundFlow } from './UndergroundFlow.js';

// Compact Level 3 entrance used by the registration/lifecycle step. Later
// Level 3 steps replace this with the full C-9 / Orpheus environment while
// preserving the same mission-scoped level contract.
export class UndergroundSignal extends Level {
  constructor(scene) {
    super(scene);
    this.atmosphere = {
      sky: '#07101a', fog: { color: '#162832', density: 0.024 },
      sun: { color: '#8ca9bc', intensity: 0.55, position: [-12, 18, 8], target: [0, 0, -12] },
      hemisphere: 1.1, exposure: 0.9,
    };
    this.spawn = { x: 0, y: 0, z: 24 };
    this.exit = { x: 0, y: 0, z: -26 };
    this.bounds = { minX: -16, maxX: 16, minZ: -30, maxZ: 28 };
    this.walkSurfaces = [
      { id: 'platform', minX: -16, maxX: 16, minZ: -30, maxZ: 28, y: 0, layer: 'platform' },
    ];
    this.enemySpawns = [];
    this.buildUndergroundEntrance();
  }
  createFlow(game) { return new UndergroundFlow(game); }

  update() {}

  buildUndergroundEntrance() {
    this.box(0, -0.3, 0, 32, 0.6, 58, this.dark);
    this.box(0, 0.04, 17, 12, 0.04, 22, this.steel);
    this.box(-13, 2.5, -1, 2, 5, 58, this.concrete, true);
    this.box(13, 2.5, -1, 2, 5, 58, this.concrete, true);
    for (const z of [-24, -12, 0, 12, 24]) {
      this.box(-8, 3.5, z, 0.4, 7, 0.4, this.steel);
      this.box(8, 3.5, z, 0.4, 7, 0.4, this.steel);
      this.box(0, 6.8, z, 17, 0.4, 0.4, this.steel);
    }
    this.box(0, 4.8, 24, 12, 0.3, 0.5, this.rust);
    this.label('METRO LINE C-9', 0, 4.4, 23.65, 7, 0.8, '#e2c99b');
    this.label('PLATFORM ZERO / TEMPORARY ACCESS', 0, 2.8, -25.6, 9, 0.7, '#9dc7cb');
    for (const z of [18, 8, -2, -12]) this.box(0, 2.4, z, 0.22, 0.18, 5, this.cyan);
    this.exitMarker = this.box(0, 0.06, -26, 3, 0.06, 1.6, this.cyan);
    this.exitMarker.visible = false;
  }
}
