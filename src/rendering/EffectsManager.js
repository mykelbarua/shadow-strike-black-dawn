import * as THREE from 'three';

export class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.cursor = 0;
    this.active = 0;
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.material = new THREE.MeshBasicMaterial({ color: '#ffd4a0', toneMapped: false });
    this.sparkMaterial = new THREE.MeshBasicMaterial({ color: '#ffdcaa', toneMapped: false });
    this.pool = Array.from({ length: 56 }, (_, index) => {
      const mesh = new THREE.Mesh(this.geometry, index % 3 ? this.material : this.sparkMaterial);
      mesh.visible = false; mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, life: 0, vx: 0, vy: 0, vz: 0, kind: 0 };
    });
    this.midpoint = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.axis = new THREE.Vector3(0, 0, 1);
  }
  next() {
    const item = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    item.mesh.visible = true;
    item.vx = item.vy = item.vz = 0;
    return item;
  }
  tracer(from, to, enemy = false) {
    const item = this.next(); item.kind = 0; item.life = enemy ? 0.09 : 0.055;
    this.direction.subVectors(to, from);
    const length = this.direction.length();
    item.mesh.position.copy(from).lerp(to, 0.5);
    item.mesh.scale.set(enemy ? 0.013 : 0.018, 0.018, length);
    item.mesh.quaternion.setFromUnitVectors(this.axis, this.direction.normalize());
  }
  impact(point, metal = false) {
    for (let i = 0; i < (metal ? 5 : 3); i++) {
      const item = this.next(); item.kind = 1; item.life = 0.15 + Math.random() * 0.2;
      item.mesh.position.copy(point); item.mesh.scale.setScalar(0.035 + Math.random() * 0.03);
      item.vx = (Math.random() - 0.5) * 3; item.vy = 1 + Math.random() * 2; item.vz = (Math.random() - 0.5) * 3;
    }
  }
  flash(point) {
    const item = this.next(); item.kind = 2; item.life = 0.045;
    item.mesh.position.copy(point); item.mesh.scale.set(0.16, 0.12, 0.18);
    item.mesh.rotation.set(Math.random(), Math.random(), Math.random());
  }
  shell(point, right) {
    const item = this.next(); item.kind = 1; item.life = 0.65;
    item.mesh.position.copy(point); item.mesh.scale.set(0.025, 0.025, 0.07);
    item.vx = right.x * 1.5; item.vy = 1.7; item.vz = right.z * 1.5;
  }
  update(dt) {
    this.active = 0;
    for (const item of this.pool) {
      if (item.life <= 0) continue;
      item.life -= dt;
      if (item.life <= 0) { item.mesh.visible = false; continue; }
      this.active++;
      if (item.kind === 1) {
        item.vy -= 9 * dt;
        item.mesh.position.x += item.vx * dt;
        item.mesh.position.y += item.vy * dt;
        item.mesh.position.z += item.vz * dt;
        item.mesh.rotation.x += dt * 8;
        if (item.mesh.position.y < 0.03) { item.mesh.position.y = 0.03; item.vy = 0; item.vx *= 0.8; item.vz *= 0.8; }
      }
    }
  }
  reset() { for (const item of this.pool) { item.life = 0; item.mesh.visible = false; } this.active = 0; }
  dispose() {
    for (const item of this.pool) item.mesh.removeFromParent();
    this.geometry.dispose(); this.material.dispose(); this.sparkMaterial.dispose();
  }
}
