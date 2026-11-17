import { Level } from './Level.js';

export class BrokenDistrict extends Level {
  constructor(scene) {
    super(scene);
    this.spawn = { x: 0, y: 0, z: 65 };
    this.exit = { x: 0, y: 0, z: -75 };
    this.bounds = { minX: -30, maxX: 30, minZ: -80, maxZ: 72 };
    this.box(0, -0.3, -4, 62, 0.6, 156, this.concrete);
    this.box(0, 0.02, -4, 12, 0.02, 150, this.dark);
    this.label('ASTER WARD / EVACUATED', 0, 5.5, 58, 16, 1.2);
    this.box(-20, 4, 50, 15, 8, 18, this.sand, true);
    this.box(20, 4, 50, 15, 8, 18, this.concrete, true);
    this.barrier(-5, 52); this.barrier(7, 45);
    this.enemySpawns = [
      { id: 'district-entrance-1', x: -2, z: 42, route: [{ x: -2, z: 42 }, { x: -2, z: 35 }] },
      { id: 'district-entrance-2', x: 7, z: 32, route: [{ x: 7, z: 32 }, { x: 12, z: 32 }] },
    ];
    this.exitMarker = this.box(0, 0.06, -75, 4, 0.06, 3, this.cyan);
    this.exitMarker.visible = false;
  }
  update() {}
}
