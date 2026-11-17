import * as THREE from 'three';

export class Level {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.colliders = []; this.coverPoints = [];
    this.spawn = { x: 0, z: 23 }; this.exit = { x: 0, z: -29 };
    this.bounds = { minX: -23, maxX: 23, minZ: -32, maxZ: 30 };
    this.enemySpawns = [
      { id: 'guard-0', archetype: 'rifle', stage: 0, trigger: 999, x: 2, z: 7, route: [{ x: 2, z: 7 }, { x: -3, z: 3 }] },
      { id: 'guard-1', archetype: 'rifle', stage: 0, trigger: 999, x: -12, z: -3, route: [{ x: -12, z: -3 }, { x: -12, z: 5 }] },
      { id: 'guard-2', archetype: 'rifle', stage: 0, trigger: 999, x: 13, z: -7, route: [{ x: 13, z: -7 }, { x: 13, z: -1 }] },
      { id: 'guard-3', archetype: 'rifle', stage: 0, trigger: 999, x: -8, z: -17, route: [{ x: -8, z: -17 }, { x: -3, z: -17 }] },
      { id: 'guard-4', archetype: 'rifle', stage: 0, trigger: 999, x: 9, z: -23, route: [{ x: 9, z: -23 }, { x: 14, z: -23 }] },
      { id: 'guard-5', archetype: 'rifle', stage: 0, trigger: 999, x: 1, z: -27, route: [{ x: 1, z: -27 }, { x: -3, z: -25 }] },
    ];
    this.materials = []; this.geometries = []; this.textures = [];
    this.boxGeometry = this.geometry(new THREE.BoxGeometry(1, 1, 1));
    this.cylinderGeometry = this.geometry(new THREE.CylinderGeometry(1, 1, 1, 8));
    const mat = (color, roughness = 0.7, metalness = 0.1) => {
      const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      this.materials.push(material); return material;
    };
    this.concrete = mat('#506164', 0.58); this.dark = mat('#1f3037');
    this.steel = mat('#5a7277', 0.35, 0.65); this.rust = mat('#8b5941', 0.8);
    this.teal = mat('#315d64', 0.5, 0.4); this.sand = mat('#92836a');
    this.yellow = mat('#d8ad60', 0.65); this.white = mat('#bac5bf');
    this.black = mat('#18252d');
    this.lamp = new THREE.MeshBasicMaterial({ color: '#ffcf82', toneMapped: false }); this.materials.push(this.lamp);
    this.cyan = new THREE.MeshBasicMaterial({ color: '#6bc5c9', toneMapped: false }); this.materials.push(this.cyan);
    if (this.constructor === Level) { this.buildGround(); this.buildHarbor(); this.buildBackdrop(); this.buildWeather(); }
  }
  geometry(value) { this.geometries.push(value); return value; }
  box(x, y, z, w, h, d, material, solid = false) {
    const mesh = new THREE.Mesh(this.boxGeometry, material);
    mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
    mesh.castShadow = h > 0.6 && y < 10; mesh.receiveShadow = true;
    this.group.add(mesh);
    if (solid) this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2, material: material === this.concrete ? 'concrete' : 'metal' });
    return mesh;
  }
  instances(material, transforms) {
    const mesh = new THREE.InstancedMesh(this.boxGeometry, material, transforms.length);
    const dummy = new THREE.Object3D();
    transforms.forEach((t, i) => {
      dummy.position.set(t[0], t[1], t[2]); dummy.scale.set(t[3], t[4], t[5]);
      dummy.rotation.set(0, t[6] || 0, 0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.receiveShadow = true; this.group.add(mesh); return mesh;
  }
  label(text, x, y, z, w, h, color = '#b5ccc7', background = '#233940') {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
    const context = canvas.getContext('2d');
    context.fillStyle = background; context.fillRect(0, 0, 512, 128);
    context.strokeStyle = color; context.lineWidth = 3; context.strokeRect(8, 8, 496, 112);
    context.fillStyle = color; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = 'bold 46px monospace'; context.fillText(text, 256, 68, 475);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; this.textures.push(texture);
    const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, emissive: color, emissiveIntensity: 0.08 }); this.materials.push(material);
    const mesh = new THREE.Mesh(this.geometry(new THREE.PlaneGeometry(w, h)), material);
    mesh.position.set(x, y, z); this.group.add(mesh); return mesh;
  }
  buildGround() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#7e8987'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const c = 80 + Math.floor(Math.random() * 95); ctx.fillStyle = `rgba(${c},${c},${c},0.25)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 3 + 1, 1);
    }
    const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(16, 20); texture.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(texture);
    const material = new THREE.MeshStandardMaterial({ color: '#667c82', map: texture, roughness: 0.32, metalness: 0.3 }); this.materials.push(material);
    this.box(0, -0.3, -1, 49, 0.6, 66, material);
    this.box(0, 0.012, -1, 7.5, 0.018, 63, this.dark);
    const stripes = [], seams = [];
    for (let z = -29; z < 29; z += 6) stripes.push([-3.35, 0.03, z, 0.09, 0.02, 2.7], [3.35, 0.03, z, 0.09, 0.02, 2.7]);
    for (let z = -30; z < 30; z += 7) seams.push([0, 0.015, z, 46, 0.012, 0.025]);
    this.instances(this.yellow, stripes); this.instances(this.dark, seams);
    const puddleMaterial = new THREE.MeshStandardMaterial({ color: '#7599a5', roughness: 0.07, metalness: 0.65, transparent: true, opacity: 0.33 }); this.materials.push(puddleMaterial);
    const puddles = [];
    for (let i = 0; i < 18; i++) puddles.push([(Math.random() - 0.5) * 42, 0.035, Math.random() * 58 - 29, 1 + Math.random() * 3, 0.009, 0.5 + Math.random() * 2]);
    this.instances(puddleMaterial, puddles);
  }
  container(x, z, w, d, material, number, stacked = false) {
    const h = 3.1, y = stacked ? 4.66 : 1.56;
    this.box(x, y, z, w, h, d, material, true);
    const ribs = [], rails = [];
    for (let offset = -d / 2 + 0.2; offset < d / 2; offset += 0.45) {
      ribs.push([x - w / 2 - 0.035, y, z + offset, 0.08, 2.85, 0.08], [x + w / 2 + 0.035, y, z + offset, 0.08, 2.85, 0.08]);
    }
    for (const sy of [-1, 1]) rails.push([x, y + sy * 1.47, z, w + 0.12, 0.1, d + 0.08]);
    this.instances(material, ribs); this.instances(this.steel, rails);
    this.box(x, y, z + d / 2 + 0.04, 0.04, h, 0.04, this.steel);
    for (const side of [-1, 1]) this.box(x + side * w * 0.28, y, z + d / 2 + 0.055, 0.05, 2.5, 0.04, this.steel);
    this.label(number, x, y + 0.3, z + d / 2 + 0.09, Math.min(2.5, w - 0.2), 0.65);
  }
  barrier(x, z, w = 3.5) {
    this.box(x, 0.49, z, w, 0.98, 0.8, this.concrete, true);
    this.box(x, 0.99, z, w - 0.15, 0.1, 0.55, this.concrete);
    const stripes = [];
    for (let sx = -w / 2 + 0.25; sx < w / 2; sx += 0.55) stripes.push([x + sx, 0.7, z + 0.411, 0.27, 0.25, 0.015]);
    this.instances(this.yellow, stripes);
    this.coverPoints.push({ x, z: z + 1.25 }, { x, z: z - 1.25 });
  }
  floodlight(x, z, height = 7) {
    this.box(x, height / 2, z, 0.14, height, 0.14, this.steel);
    this.box(x, height, z, 1.5, 0.14, 0.18, this.steel);
    this.box(x - 0.5, height - 0.1, z + 0.07, 0.55, 0.3, 0.22, this.black);
    this.box(x - 0.5, height - 0.14, z + 0.2, 0.45, 0.18, 0.03, this.lamp);
    this.box(x + 0.5, height - 0.1, z + 0.07, 0.55, 0.3, 0.22, this.black);
    this.box(x + 0.5, height - 0.14, z + 0.2, 0.45, 0.18, 0.03, this.lamp);
    const poolMaterial = new THREE.MeshBasicMaterial({ color: '#e4b87a', transparent: true, opacity: 0.07, depthWrite: false }); this.materials.push(poolMaterial);
    const pool = new THREE.Mesh(this.geometry(new THREE.CircleGeometry(4.7, 24)), poolMaterial); pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.04, z + 1); this.group.add(pool);
  }
  buildHarbor() {
    this.container(-18, 11, 5, 10, this.teal, 'VD / 041');
    this.container(-18, -5, 5, 12, this.rust, 'D-12');
    this.container(-18, -5, 5, 12, this.teal, 'CARGO 07', true);
    this.container(18.5, 9, 5.5, 12, this.rust, 'DF / 028');
    this.container(18.5, -10, 5.5, 13, this.teal, 'IRON 04');
    this.container(-8, -9, 4.5, 7, this.teal, 'RESTRICTED');
    this.container(7.8, 1, 4.5, 7, this.sand, 'VRD / 61');
    this.barrier(-3.8, 15, 3.8); this.barrier(5, 12, 3.6);
    this.barrier(-8, 2, 4); this.barrier(7, -9, 4);
    this.barrier(-1, -13, 3.8); this.barrier(4.5, -21, 3);
    this.barrier(-12, -24, 4);
    // Checkpoint gate and roof leave the road clear at ground level.
    this.box(-20, 2, -28, 5, 4, 6, this.concrete, true);
    this.box(20, 2, -28, 5, 4, 6, this.concrete, true);
    this.box(0, 6, -30.5, 46, 1.4, 2.2, this.dark);
    this.label('WARDEN COAST / GATE 03', 0, 6.1, -29.35, 17, 1.1, '#ead4aa');
    for (const x of [-15, 15]) this.box(x, 3, -30.5, 0.7, 6, 1.2, this.concrete, true);
    this.label('03', -20, 2.7, -24.95, 2.2, 0.9, '#e7cf9a');
    this.box(-20, 1.7, -24.94, 3, 0.7, 0.03, this.cyan);
    this.label('DOMINION FRONT', 20, 2.7, -24.94, 3.8, 0.75, '#d9c5a1');
    const fence = [], posts = [];
    for (const x of [-23, 23]) {
      for (let z = -30; z <= 29; z += 4) posts.push([x, 1.5, z, 0.09, 3, 0.09]);
      for (let z = -30; z < 29; z += 0.65) fence.push([x, 1.3, z, 0.028, 2.5, 0.028]);
      for (const y of [0.25, 1.2, 2.5]) fence.push([x, y, 0, 0.035, 0.035, 60]);
    }
    this.instances(this.steel, fence); this.instances(this.dark, posts);
    const crates = [[-10, 13], [11, 16], [-13, -15], [17, -20], [-4, -22]];
    for (const [x, z] of crates) {
      this.box(x, 0.65, z, 1.6, 1.3, 1.6, this.sand, true);
      this.box(x, 0.65, z + 0.81, 1.65, 0.13, 0.04, this.dark);
      this.box(x, 0.65, z - 0.81, 1.65, 0.13, 0.04, this.dark);
    }
    const barrels = [];
    for (const [x, z] of [[-13, 12], [-14, 12], [12, -17], [13, -17]]) barrels.push([x, 0.55, z, 0.6, 1.1, 0.6]);
    this.instances(this.rust, barrels);
    for (const [x, z] of [[-10, 19], [12, 7], [-11, -19], [12, -28]]) this.floodlight(x, z);
    for (const [x, z] of [[-10, 19], [12, -15], [-10, -28]]) {
      const light = new THREE.PointLight('#ffd08b', 35, 16, 2); light.position.set(x, 5, z); this.group.add(light);
    }
    this.label('COASTAL TRANSIT AUTHORITY', -18, 3.9, 16.1, 5.4, 0.8);
    this.label('NO CIVILIAN ACCESS', 7.8, 2.4, 4.56, 3.9, 0.6, '#dbc59c');
    // Extraction marker becomes relevant only once the guard detail is eliminated.
    this.exitMarker = this.box(0, 0.055, -29, 3.2, 0.035, 2, this.cyan); this.exitMarker.visible = false;
  }
  buildBackdrop() {
    const seaMaterial = new THREE.MeshStandardMaterial({ color: '#244c5e', roughness: 0.23, metalness: 0.65 }); this.materials.push(seaMaterial);
    this.water = this.box(-61, -0.65, -5, 73, 0.08, 180, seaMaterial);
    const waveMaterial = new THREE.MeshBasicMaterial({ color: '#7babb5', transparent: true, opacity: 0.08 }); this.materials.push(waveMaterial);
    const waves = [];
    for (let i = 0; i < 35; i++) waves.push([-65 + Math.random() * 60, -0.57, -70 + Math.random() * 135, 5 + Math.random() * 8, 0.01, 0.08]);
    this.waves = this.instances(waveMaterial, waves);
    const city = [];
    for (let i = 0; i < 25; i++) {
      const h = 7 + Math.random() * 20;
      city.push([-55 + i * 5.5, h / 2 - 1, -66 - Math.random() * 20, 3 + Math.random() * 5, h, 5 + Math.random() * 4]);
    }
    this.instances(this.dark, city);
    for (const [x, z] of [[-36, -38], [34, -48]]) {
      this.box(x, 12, z, 1, 24, 1, this.steel);
      this.box(x + 7, 24, z, 26, 0.7, 0.8, this.steel);
      this.box(x + 2, 19, z, 0.1, 10, 0.1, this.steel);
      this.box(x + 2, 14, z, 1.4, 0.35, 0.8, this.yellow);
      this.box(x - 4, 23, z, 4, 2, 1.3, this.dark);
      this.box(x, 25, z, 0.18, 0.18, 0.18, this.lamp);
    }
    const moonMaterial = new THREE.MeshBasicMaterial({ color: '#b8cdd2', fog: false }); this.materials.push(moonMaterial);
    const moon = new THREE.Mesh(this.geometry(new THREE.SphereGeometry(2.3, 20, 12)), moonMaterial); moon.position.set(-58, 62, -115); this.group.add(moon);
  }
  buildWeather() {
    const count = 1300; this.rainCount = count;
    this.rainPositions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const offset = i * 6;
      const x = (Math.random() - 0.5) * 90, y = Math.random() * 28, z = (Math.random() - 0.5) * 90;
      this.rainPositions.set([x, y, z, x - 0.12, y + 0.65, z + 0.08], offset);
    }
    const geometry = this.geometry(new THREE.BufferGeometry()); geometry.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.LineBasicMaterial({ color: '#91b4c5', transparent: true, opacity: 0.16, depthWrite: false }); this.materials.push(material);
    this.rain = new THREE.LineSegments(geometry, material); this.rain.frustumCulled = false; this.group.add(this.rain);
  }
  update(dt, time, quality) {
    const count = quality === 'low' ? 260 : quality === 'high' ? 1300 : 700;
    this.rain.geometry.setDrawRange(0, count * 2);
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      this.rainPositions[o] -= dt * 2.5; this.rainPositions[o + 1] -= dt * 19;
      if (this.rainPositions[o + 1] < 0) { this.rainPositions[o + 1] = 28; this.rainPositions[o] += 3.7; }
      this.rainPositions[o + 3] = this.rainPositions[o] - 0.12;
      this.rainPositions[o + 4] = this.rainPositions[o + 1] + 0.65;
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
    this.waves.position.z = Math.sin(time * 0.3) * 0.8;
    this.water.position.y = -0.65 + Math.sin(time * 0.4) * 0.04;
    this.exitMarker.material.opacity = 0.8;
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
    this.geometries.forEach(value => value.dispose());
    this.materials.forEach(value => value.dispose());
    this.textures.forEach(value => value.dispose());
  }
}
