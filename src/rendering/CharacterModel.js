import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The procedural rig is the replacement point for a future locally stored GLB.
export class CharacterModel {
  constructor(enemy = false) {
    this.group = new THREE.Group();
    this.rig = new THREE.Group();
    this.group.add(this.rig);
    this.materials = [];
    this.geometries = [];
    const material = (color, roughness = 0.78, metalness = 0.05) => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      this.materials.push(mat);
      return mat;
    };
    const fabric = material(enemy ? '#5c5c50' : '#314d53');
    const armor = material(enemy ? '#393d38' : '#1e3035');
    const dark = material('#121e23');
    const straps = material('#858170');
    const skin = material('#a58c72');
    const visor = material(enemy ? '#aa7052' : '#5597a6', 0.18, 0.5);
    const weaponMat = material('#243038', 0.3, 0.65);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const sphere = new THREE.SphereGeometry(1, 10, 8);
    this.geometries.push(box, sphere);
    const part = (parent, x, y, z, sx, sy, sz, mat, round = false) => {
      const mesh = new THREE.Mesh(round ? sphere : box, mat);
      mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    this.body = new THREE.Group();
    this.body.position.y = 0.9;
    this.rig.add(this.body);
    part(this.body, 0, 0.34, 0, 0.47, 0.59, 0.3, fabric);
    part(this.body, 0, 0.38, -0.16, 0.43, 0.4, 0.1, armor);
    part(this.body, 0, 0.34, 0.2, 0.32, 0.43, 0.17, armor);
    for (const x of [-0.14, 0, 0.14]) part(this.body, x, 0.2, -0.23, 0.1, 0.17, 0.08, straps);
    part(this.body, 0, -0.03, 0, 0.42, 0.12, 0.31, dark);
    part(this.body, -0.2, 0.48, -0.18, 0.06, 0.32, 0.03, straps);
    part(this.body, 0.2, 0.48, -0.18, 0.06, 0.32, 0.03, straps);
    part(this.body, 0, 0.78, -0.01, 0.15, 0.19, 0.15, skin, true);
    part(this.body, 0, 0.87, 0, 0.205, 0.15, 0.205, armor, true);
    part(this.body, 0, 0.8, -0.151, 0.29, 0.085, 0.045, visor);
    part(this.body, 0, 0.7, -0.1, 0.26, 0.13, 0.14, dark);
    part(this.body, -0.21, 0.8, 0, 0.06, 0.14, 0.12, dark);
    part(this.body, -0.21, 0.7, -0.1, 0.025, 0.025, 0.2, dark);
    this.legs = [-1, 1].map(side => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.145, 0.91, 0);
      this.rig.add(leg);
      part(leg, 0, -0.22, 0, 0.21, 0.43, 0.24, fabric);
      part(leg, 0, -0.43, -0.1, 0.2, 0.17, 0.12, armor);
      part(leg, 0, -0.61, 0.02, 0.18, 0.35, 0.2, fabric);
      part(leg, 0, -0.82, -0.065, 0.23, 0.17, 0.34, dark);
      return leg;
    });
    this.arms = [-1, 1].map(side => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.31, 0.55, 0);
      this.body.add(arm);
      const upper = part(arm, 0, -0.13, -0.07, 0.18, 0.31, 0.19, fabric);
      upper.rotation.x = -0.4;
      const fore = part(arm, side * -0.045, -0.21, -0.27, 0.16, 0.17, 0.38, fabric);
      fore.rotation.y = side * 0.16;
      part(arm, side * -0.07, -0.19, -0.47, 0.14, 0.14, 0.17, dark);
      part(arm, 0, -0.02, 0, 0.2, 0.16, 0.22, armor);
      return arm;
    });
    this.weapon = new THREE.Group();
    this.weapon.position.set(0.22, 0.35, -0.43);
    this.body.add(this.weapon);
    part(this.weapon, 0, 0, -0.16, 0.09, 0.16, 0.52, weaponMat);
    this.barrel = part(this.weapon, 0, 0.025, -0.52, 0.045, 0.045, 0.3, dark);
    this.stock = part(this.weapon, 0, -0.01, 0.2, 0.09, 0.13, 0.23, dark);
    this.magazine = part(this.weapon, 0, -0.17, -0.12, 0.07, 0.22, 0.12, dark);
    this.sight = part(this.weapon, 0, 0.13, -0.1, 0.07, 0.075, 0.11, dark);
    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0.025, -0.7);
    this.weapon.add(this.muzzle);
    this.blade = part(this.weapon, 0, 0.02, -0.42, 0.045, 0.11, 0.5, weaponMat);
    this.blade.visible = false;
    this.guard = part(this.weapon, 0, 0.02, -0.16, 0.12, 0.05, 0.05, dark);
    this.guard.visible = false;
    // Merge rigid pieces per material while retaining the articulated groups.
    for (const parent of [this.body, ...this.legs, ...this.arms]) {
      const batches = new Map();
      for (const child of [...parent.children]) {
        if (!child.isMesh) continue;
        child.updateMatrix();
        const geometry = child.geometry.clone().applyMatrix4(child.matrix);
        if (!batches.has(child.material)) batches.set(child.material, []);
        batches.get(child.material).push(geometry);
        parent.remove(child);
      }
      for (const [material, geometries] of batches) {
        const geometry = mergeGeometries(geometries, false);
        geometries.forEach(value => value.dispose());
        this.geometries.push(geometry);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        parent.add(mesh);
      }
    }
    this.recoil = 0;
  }
  setWeapon(kind) {
    const configs = {
      rifle: { scale: 1, barrel: true, stock: true, sight: true, mag: 0.22, barrelZ: 0.3 },
      pistol: { scale: 0.75, barrel: false, stock: false, sight: false, mag: 0.1, barrelZ: 0.16 },
      smg: { scale: 0.8, barrel: true, stock: false, sight: true, mag: 0.2, barrelZ: 0.2 },
      shotgun: { scale: 1.02, barrel: true, stock: true, sight: false, mag: 0.14, barrelZ: 0.34 },
      marksman: { scale: 1.08, barrel: true, stock: true, sight: true, mag: 0.16, barrelZ: 0.42 },
      sniper: { scale: 1.12, barrel: true, stock: true, sight: true, mag: 0.12, barrelZ: 0.5 },
      lmg: { scale: 1.05, barrel: true, stock: true, sight: false, mag: 0.3, barrelZ: 0.3 },
      melee: { scale: 1, barrel: false, stock: false, sight: false, mag: 0, barrelZ: 0.16 },
      carbine: { scale: 0.92, barrel: true, stock: true, sight: true, mag: 0.26, barrelZ: 0.24 },
      autoshotgun: { scale: 1.06, barrel: true, stock: true, sight: true, mag: 0.32, barrelZ: 0.32 },
      machinepistol: { scale: 0.69, barrel: true, stock: false, sight: false, mag: 0.24, barrelZ: 0.14 },
    };
    const config = configs[kind] || configs.rifle;
    const melee = kind === 'melee';
    this.weapon.scale.setScalar(config.scale);
    this.barrel.visible = config.barrel;
    this.stock.visible = config.stock;
    this.sight.visible = config.sight;
    this.magazine.scale.y = config.mag;
    this.blade.visible = melee;
    this.guard.visible = melee;
    this.barrel.scale.z = config.barrelZ;
    this.muzzle.position.z = melee ? -0.7 : -0.52 - config.barrelZ / 2 - 0.03;
  }
  animate(dt, time, speed, crouched, aiming, reloading = false) {
    const stride = Math.sin(time * (speed > 4 ? 13 : 9));
    const amount = Math.min(0.6, speed * 0.1);
    this.legs[0].rotation.x = stride * amount;
    this.legs[1].rotation.x = -stride * amount;
    this.rig.position.y = crouched ? -0.48 : 0;
    this.body.rotation.x = crouched ? 0.2 : speed > 5 ? 0.14 : 0;
    this.body.position.y = 0.9 + Math.abs(stride) * amount * 0.035;
    this.recoil *= Math.exp(-20 * dt);
    this.weapon.position.z = -0.43 + this.recoil;
    this.weapon.rotation.x = reloading ? -0.6 : 0;
    this.arms[0].rotation.x = reloading ? -0.6 : aiming ? -0.06 : 0;
  }
  dispose() {
    this.group.removeFromParent();
    this.geometries.forEach(geometry => geometry.dispose());
    this.materials.forEach(material => material.dispose());
  }
}
