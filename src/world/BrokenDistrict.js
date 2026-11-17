import * as THREE from 'three';
import { Level } from './Level.js';

export class BrokenDistrict extends Level {
  constructor(scene) {
    super(scene);
    // Late-afternoon dusk: warm low sun, denser warm haze, gentler exposure.
    this.atmosphere = {
      sky: '#223140', fog: { color: '#43444c', density: 0.0085 },
      sun: { color: '#d9a86c', intensity: 2.4, position: [-42, 26, -58], target: [0, 0, -20] },
      hemisphere: 1.9, exposure: 1.18,
    };
    this.spawn = { x: 0, y: 0, z: 65 };
    this.exit = { x: 0, y: 0, z: -75 };
    this.bounds = { minX: -30, maxX: 30, minZ: -80, maxZ: 72 };
    this.walkSurfaces = [
      { id: 'street-west', minX: -30, maxX: 18.2, minZ: -80, maxZ: 72, y: 0, layer: 'street' },
      { id: 'street-east', minX: 24.8, maxX: 30, minZ: -80, maxZ: 72, y: 0, layer: 'street' },
      { id: 'street-north', minX: 18.2, maxX: 24.8, minZ: -80, maxZ: -50, y: 0, layer: 'street' },
      { id: 'street-south', minX: 18.2, maxX: 24.8, minZ: -14, maxZ: 72, y: 0, layer: 'street' },
      { id: 'tunnel-entry', minX: 18.2, maxX: 24.8, minZ: -26, maxZ: -14, ramp: { axis: 'z', start: -26, end: -14, from: -3, to: 0 }, layer: 'tunnel' },
      { id: 'tunnel', minX: 18.2, maxX: 24.8, minZ: -38, maxZ: -26, y: -3, layer: 'tunnel' },
      { id: 'tunnel-exit', minX: 18.2, maxX: 24.8, minZ: -50, maxZ: -38, ramp: { axis: 'z', start: -50, end: -38, from: 0, to: -3 }, layer: 'tunnel' },
      { id: 'roof-west', minX: -26, maxX: -10, minZ: 24, maxZ: 42, y: 4, layer: 'rooftop' },
      { id: 'roof-ramp', minX: -27, maxX: -23, minZ: 42, maxZ: 58, ramp: { axis: 'z', start: 42, end: 58, from: 4, to: 0 }, layer: 'stairs' },
      { id: 'roof-east', minX: 10, maxX: 25, minZ: -12, maxZ: 6, y: 4, layer: 'rooftop' },
      { id: 'market-ramp', minX: 23, maxX: 27, minZ: 6, maxZ: 22, ramp: { axis: 'z', start: 6, end: 22, from: 4, to: 0 }, layer: 'stairs' },
    ];
    this.mapRoutes = [
      [{ x: 0, z: 65 }, { x: 0, z: 46 }, { x: -13, z: 46 }, { x: -18, z: 40 }, { x: -18, z: 26 }, { x: 0, z: 18 }, { x: 0, z: -8 }, { x: 18, z: -17 }, { x: 18, z: -39 }, { x: 0, z: -50 }, { x: 0, z: -75 }],
      [{ x: -27, z: 58 }, { x: -25, z: 42, y: 4 }, { x: -18, z: 28, y: 4 }],
      [{ x: 25, z: 22 }, { x: 25, z: 6, y: 4 }, { x: 16, z: -8, y: 4 }],
      [{ x: -12, z: 17 }, { x: -27, z: 4 }, { x: -27, z: -18 }, { x: -10, z: -30 }, { x: -10, z: -52 }],
    ];
    this.box(-6, -0.3, -4, 48, 0.6, 156, this.concrete);
    this.box(27.5, -0.3, -4, 5, 0.6, 156, this.concrete);
    this.box(21.5, -0.3, 29, 7, 0.6, 86, this.concrete);
    this.box(21.5, -0.3, -65, 7, 0.6, 30, this.concrete);
    this.box(0, 0.015, -4, 12, 0.025, 150, this.dark);
    this.buildDistrict(); this.buildDistrictBackdrop();
    // 30 authored Dominion units across seven stages: 12 rifle, 5 assault,
    // 4 snipers, 3 shield, 3 operators, 2 heavies, 1 commander. Staged
    // activation keeps at most 10 in full simulation.
    this.enemySpawns = [
      { id: 'df-e1', archetype: 'rifle', stage: 0, group: 0, x: -2, z: 43, route: [{ x: -2, z: 43 }, { x: -2, z: 35 }] },
      { id: 'df-e2', archetype: 'rifle', stage: 0, group: 0, x: 7, z: 34, route: [{ x: 7, z: 34 }, { x: 10, z: 34 }] },
      { id: 'df-r1', archetype: 'rifle', stage: 1, group: 1, x: -8, z: 30, route: [{ x: -8, z: 30 }, { x: -8, z: 24 }] },
      { id: 'df-r2', archetype: 'rifle', stage: 1, group: 1, x: 0, z: 30, route: [{ x: 0, z: 30 }, { x: 4, z: 30 }] },
      { id: 'df-r3', archetype: 'rifle', stage: 1, group: 1, x: 10, z: 28, route: [{ x: 10, z: 28 }, { x: 10, z: 34 }] },
      { id: 'df-o1', archetype: 'operator', stage: 1, group: 1, x: -7, z: 38, route: [{ x: -7, z: 38 }, { x: -9, z: 33 }] },
      { id: 'df-a1', archetype: 'rifle', stage: 2, group: 2, x: -6, z: 14, route: [{ x: -6, z: 14 }, { x: -6, z: 12 }] },
      { id: 'df-a2', archetype: 'rifle', stage: 2, group: 2, x: 6, z: 16, route: [{ x: 6, z: 16 }, { x: 6, z: 13 }] },
      { id: 'df-a3', archetype: 'rifle', stage: 2, group: 2, x: 2, z: 10, route: [{ x: 2, z: 10 }, { x: -1, z: 10 }] },
      { id: 'df-s1', archetype: 'assault', stage: 2, group: 2, x: -3, z: 17, route: [{ x: -3, z: 17 }, { x: -5, z: 15 }] },
      { id: 'df-s2', archetype: 'assault', stage: 2, group: 2, x: 5, z: 12, route: [{ x: 5, z: 12 }, { x: 7, z: 14 }] },
      { id: 'df-m1', archetype: 'rifle', stage: 3, group: 3, x: 0, z: -2, route: [{ x: 0, z: -2 }, { x: -2, z: -6 }] },
      { id: 'df-m2', archetype: 'rifle', stage: 3, group: 3, x: -8, z: -12, route: [{ x: -8, z: -12 }, { x: -8, z: -8 }] },
      { id: 'df-n1', archetype: 'sniper', stage: 3, group: 3, x: 16, y: 4, z: 4, route: [{ x: 16, y: 4, z: 4 }] },
      { id: 'df-n2', archetype: 'sniper', stage: 3, group: 3, x: -22, z: -6, route: [{ x: -22, z: -6 }] },
      { id: 'df-d1', archetype: 'shield', stage: 3, group: 3, x: 3, z: -9, route: [{ x: 3, z: -9 }, { x: 3, z: -5 }] },
      { id: 'df-u1', archetype: 'assault', stage: 4, group: 4, x: 21.5, y: -3, z: -24, route: [{ x: 21.5, y: -3, z: -24 }, { x: 21.5, y: -3, z: -28 }] },
      { id: 'df-u2', archetype: 'assault', stage: 4, group: 4, x: 21.5, y: -3, z: -30, route: [{ x: 21.5, y: -3, z: -30 }, { x: 21.5, y: -3, z: -35 }] },
      { id: 'df-u3', archetype: 'assault', stage: 4, group: 4, x: 21.5, y: -3, z: -36, route: [{ x: 21.5, y: -3, z: -36 }, { x: 21.5, y: -3, z: -30 }] },
      { id: 'df-o2', archetype: 'operator', stage: 4, group: 4, x: 21.5, y: -3, z: -22, route: [{ x: 21.5, y: -3, z: -22 }, { x: 21.5, y: -3, z: -25 }] },
      { id: 'df-c1', archetype: 'rifle', stage: 5, group: 5, x: -6, z: -50, route: [{ x: -6, z: -50 }, { x: -6, z: -45 }] },
      { id: 'df-c2', archetype: 'rifle', stage: 5, group: 5, x: 6, z: -55, route: [{ x: 6, z: -55 }, { x: 6, z: -50 }] },
      { id: 'df-n3', archetype: 'sniper', stage: 5, group: 5, x: -22, z: -52, route: [{ x: -22, z: -52 }] },
      { id: 'df-n4', archetype: 'sniper', stage: 5, group: 5, x: 25, z: -44, route: [{ x: 25, z: -44 }] },
      { id: 'df-d2', archetype: 'shield', stage: 5, group: 5, x: -4, z: -60, route: [{ x: -4, z: -60 }, { x: -4, z: -56 }] },
      { id: 'df-d3', archetype: 'shield', stage: 5, group: 5, x: 10, z: -62, route: [{ x: 10, z: -62 }, { x: 10, z: -57 }] },
      { id: 'df-h1', archetype: 'heavy', stage: 5, group: 5, x: 0, z: -62, route: [{ x: 0, z: -62 }, { x: 0, z: -58 }] },
      { id: 'df-o3', archetype: 'operator', stage: 5, group: 5, x: -10, z: -46, route: [{ x: -10, z: -46 }, { x: -8, z: -50 }] },
      { id: 'df-h2', archetype: 'heavy', stage: 6, group: 6, x: -3, z: -70, route: [{ x: -3, z: -70 }, { x: -3, z: -74 }] },
      { id: 'df-k1', archetype: 'commander', stage: 6, group: 6, x: 4, z: -72, route: [{ x: 4, z: -72 }, { x: 4, z: -74 }] },
    ];
    this.exitMarker = this.box(0, 0.06, -75, 4, 0.06, 3, this.cyan); this.exitMarker.visible = false;
  }
  building(x, z, w, d, h, color, name, interior = false) {
    if (interior) {
      this.box(x, h / 2, z - d / 2, w, h, 0.4, color, true);
      this.box(x - w / 2, h / 2, z, 0.4, h, d, color, true);
      this.box(x + w / 2, h / 2, z, 0.4, h, d, color, true);
      const segment = (w - 3) / 2;
      this.box(x - (w + 3) / 4, h / 2, z + d / 2, segment, h, 0.4, color, true);
      this.box(x + (w + 3) / 4, h / 2, z + d / 2, segment, h, 0.4, color, true);
      this.box(x, h - 0.2, z, w, 0.4, d, this.dark, true);
      this.box(x, 0.05, z, w, 0.1, d, this.sand);
      this.box(x - w * 0.25, 0.5, z - 2, 2.8, 1, 1, this.dark, true);
      this.box(x + w * 0.25, 0.75, z - d / 2 + 1.5, 2, 1.5, 0.6, this.teal, true);
    } else this.box(x, h / 2, z, w, h, d, color, true);
    const windows = [], frames = [];
    for (let y = 2; y < h - 1; y += 2.7) for (let dx = -w / 2 + 1.5; dx < w / 2; dx += 2.8) {
      windows.push([x + dx, y, z + d / 2 + 0.23, 1.2, 1.3, 0.03]);
      frames.push([x + dx, y - 0.73, z + d / 2 + 0.26, 1.45, 0.12, 0.2]);
    }
    this.instances(this.black, windows); this.instances(this.steel, frames);
    this.label(name, x, 3, z + d / 2 + 0.28, Math.min(w - 1, 7), 0.7, '#d5c7a5');
    this.box(x, h + 0.15, z, w + 0.4, 0.3, d + 0.4, this.dark);
  }
  ramp(x, z0, z1, width, height) {
    const steps = 24, dz = (z1 - z0) / steps;
    for (let i = 0; i < steps; i++) {
      const h = height * (1 - (i + 0.5) / steps);
      this.box(x, h - 0.12, z0 + (i + 0.5) * dz, width, 0.2, Math.abs(dz) + 0.02, this.steel);
    }
    this.label('STAIRS / ROOF ↑', x, 1.6, z1 + 0.2, 4, 0.65);
  }
  buildDistrict() {
    this.label('ASTER WARD / EVACUATED', 0, 5.5, 58, 16, 1.2);
    this.box(-10, 2.7, 58, 0.6, 5.4, 0.6, this.steel, true); this.box(10, 2.7, 58, 0.6, 5.4, 0.6, this.steel, true);
    this.box(0, 6.1, 58, 21, 0.35, 0.5, this.steel);
    this.barrier(-5, 53); this.barrier(7, 46);
    this.building(-18, 33, 16, 18, 4, this.sand, 'MERCER HOUSE / 12', true);
    this.building(18, 33, 15, 18, 7.5, this.concrete, 'ROOK CONTACT / 14', true);
    this.ramp(-25, 42, 58, 4, 4);
    this.building(-19, 5, 12, 14, 10, this.teal, 'ASTER PHARMACY');
    this.building(17.5, -3, 15, 18, 4, this.sand, 'KITE EXCHANGE', true);
    this.ramp(25, 6, 22, 4, 4);
    this.building(-21, -25, 10, 16, 12, this.concrete, 'EVAC RECORDS');
    this.building(-20, -57, 13, 22, 8, this.dark, 'DF FIELD COMMAND');
    this.building(20, -57, 13, 22, 8, this.dark, 'HELIOLOG / ARCHIVE');
    this.label('MARKET SQUARE ↓', 0, 3.5, 14, 8, 0.75);
    const stalls = [[-6, 4], [5, 1], [-7, -6], [6, -10]];
    for (const [x, z] of stalls) {
      this.box(x, 0.55, z, 3.6, 1.1, 2, this.sand, true);
      for (const dx of [-1.8, 1.8]) this.box(x + dx, 1.9, z, 0.08, 3.8, 0.08, this.steel);
      this.box(x, 3.3, z, 4.3, 0.14, 3, this.teal);
    }
    this.barrier(-4, 23, 4); this.barrier(5, 17, 4);
    this.barrier(1, -20, 4); this.barrier(-8, -38, 4); this.barrier(6, -51, 4); this.barrier(-3, -63, 4);
    // Below-street service bay, with two open ramp entrances.
    this.box(18, -1.5, -32, 0.4, 3, 36, this.concrete, true);
    this.box(25, -1.5, -32, 0.4, 3, 36, this.concrete, true);
    this.box(21.5, 0.2, -32, 7.4, 0.3, 12, this.dark, true);
    this.box(21.5, -3.12, -32, 7, 0.24, 12, this.black);
    for (let i = 0; i < 24; i++) {
      const f = (i + 0.5) / 24;
      this.box(21.5, -3 + f * 3 - 0.1, -26 + f * 12, 6.5, 0.2, 0.52, this.steel);
      this.box(21.5, -f * 3 - 0.1, -50 + f * 12, 6.5, 0.2, 0.52, this.steel);
    }
    this.label('UTILITY / MAINTENANCE ↓', 21.5, 2.1, -13.8, 6.5, 0.7);
    for (let z = -28; z > -38; z -= 5) this.box(21.5, -0.2, z, 2, 0.12, 0.2, this.cyan);
    this.label('COMMAND POST ↓', 0, 4.2, -43, 10, 0.9, '#e1b58a');
    this.label('EXTRACTION / NORTH', 0, 4.5, -74, 12, 0.9, '#9bd2bd');
    const boundaries = [];
    for (const x of [-30, 30]) boundaries.push([x, 2, -4, 0.5, 4, 156]);
    this.instances(this.concrete, boundaries);
    this.colliders.push({ minX: -31, maxX: -29.8, minY: -10, maxY: 25, minZ: -81, maxZ: 73, material: 'concrete' }, { minX: 29.8, maxX: 31, minY: -10, maxY: 25, minZ: -81, maxZ: 73, material: 'concrete' });
    const debris = [];
    for (let i = 0; i < 100; i++) {
      const x = -28 + (i * 13.7 % 56), z = -75 + (i * 17.3 % 140);
      if (Math.abs(x) < 3) continue;
      debris.push([x, 0.08, z, 0.1 + i % 4 * 0.12, 0.15, 0.2 + i % 3 * 0.14, i]);
    }
    this.instances(this.steel, debris);
  }
  buildDistrictBackdrop() {
    const skyline = [];
    for (let i = 0; i < 30; i++) skyline.push([-65 + i * 4.6, 7 + i % 6 * 2, -100 - i % 4 * 5, 4, 14 + i % 6 * 4, 6]);
    this.instances(this.dark, skyline);
    this.sun = this.box(-70, 40, -105, 6, 6, 1, this.lamp);
    this.buildAtmosphere();
  }
  // District atmosphere: emergency beacons, sweeping searchlights, flickering
  // interior lights, smoke columns over distant fires, drifting dust.
  buildAtmosphere() {
    this.beacons = [];
    for (const [x, z] of [[-6, 22], [8, -30]]) {
      this.box(x, 4.6, z, 0.24, 0.5, 0.24, this.steel);
      const lens = this.box(x, 4.9, z, 0.3, 0.24, 0.3, this.rust);
      const light = new THREE.PointLight('#ff5a3c', 0, 18, 2);
      light.position.set(x, 5, z); this.group.add(light);
      this.beacons.push({ lens, light });
    }
    this.searchlights = [];
    for (const [x, z] of [[-26, -40], [26, 10]]) {
      const light = new THREE.SpotLight('#cfe3f2', 260, 90, 0.16, 0.55, 1.6);
      light.position.set(x, 26, z);
      light.target.position.set(x + 6, 0, z + 10);
      this.group.add(light, light.target);
      this.searchlights.push({ light, target: light.target, seed: Math.random() * 10 });
    }
    this.flickers = [];
    for (const [x, y, z, color] of [[-18, 3.4, 26, '#ffd9a0'], [0, 2.8, -59, '#cfe8d8'], [21.5, -0.6, -26, '#9fd8e8']]) {
      const light = new THREE.PointLight(color, 14, 12, 2);
      light.position.set(x, y, z); this.group.add(light);
      this.flickers.push({ light, seed: Math.random() * 10 });
    }
    const smokeMaterial = new THREE.MeshBasicMaterial({ color: '#565b60', transparent: true, opacity: 0.16, depthWrite: false });
    this.materials.push(smokeMaterial);
    this.smokeGeometry = this.geometry(new THREE.PlaneGeometry(7, 7));
    this.smoke = [];
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(this.smokeGeometry, smokeMaterial);
      mesh.position.set(-58 + i * 9 % 50 + 8, 10 + i * 3, -95 - i % 5 * 6);
      mesh.rotation.y = i * 0.7;
      this.group.add(mesh);
      this.smoke.push({ mesh, speed: 0.5 + i % 3 * 0.25 });
    }
    const dustMaterial = new THREE.MeshBasicMaterial({ color: '#8d9aa5', transparent: true, opacity: 0.12, depthWrite: false });
    this.materials.push(dustMaterial);
    this.dust = [];
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(this.smokeGeometry, dustMaterial);
      mesh.scale.setScalar(0.12);
      mesh.position.set((i * 7.3 % 52) - 26, 1 + i % 5, (i * 11.7 % 130) - 75);
      this.group.add(mesh);
      this.dust.push({ mesh, drift: 0.4 + i % 4 * 0.2 });
    }
  }
  update(dt, time, quality) {
    const active = quality !== 'low';
    for (const [index, beacon] of this.beacons.entries()) {
      const pulse = (Math.sin(time * 2.4 + index * 2.1) > 0.2 ? 1 : 0) * (active ? 1 : 0);
      beacon.light.intensity = pulse * 22;
      beacon.lens.material = pulse ? this.rust : this.dark;
    }
    for (const beam of this.searchlights) {
      if (!active) { beam.light.intensity = 0; continue; }
      beam.light.intensity = 260;
      const sway = time * 0.14 + beam.seed;
      beam.target.position.set(beam.light.position.x + Math.sin(sway) * 16, 0, beam.light.position.z + Math.cos(sway * 0.7) * 16);
    }
    for (const flicker of this.flickers) {
      flicker.light.visible = active;
      if (active) flicker.light.intensity = 9 + Math.max(0, Math.sin(time * 13 + flicker.seed)) * 7 * (Math.random() > 0.06 ? 1 : 0.2);
    }
    for (const column of this.smoke) {
      column.mesh.visible = active;
      column.mesh.position.y += column.speed * dt;
      column.mesh.material.opacity = 0.16;
      column.mesh.rotation.y += dt * 0.2;
      if (column.mesh.position.y > 30) column.mesh.position.y = 8;
    }
    for (const mote of this.dust) {
      mote.mesh.visible = active;
      mote.mesh.position.x += Math.sin(time * 0.5 + mote.drift) * dt * 0.3;
      mote.mesh.position.y -= mote.drift * dt * 0.5;
      if (mote.mesh.position.y < 0.2) mote.mesh.position.y = 4 + mote.drift * 2;
    }
  }
}
