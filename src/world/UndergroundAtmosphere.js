import * as THREE from 'three';

export function buildUndergroundEffects(level) {
  const steam = new THREE.MeshBasicMaterial({ color: '#86a8ad', transparent: true, opacity: .08, depthWrite: false });
  level.materials.push(steam);
  const geo = level.geometry(new THREE.PlaneGeometry(1.5, 2.4));
  level.steam = [];
  for (let i = 0; i < 18; i++) {
    const mesh = new THREE.Mesh(geo, steam); mesh.position.set((i % 2 ? -1 : 1) * (7 + i % 3), -2 + i % 3 * .3, -95 - i * 11);
    level.group.add(mesh); level.steam.push({ mesh, base: mesh.position.y, phase: i * .7 });
  }
  level.emergencyLights = [];
  for (const z of [-20, -57, -107, -153, -188, -236, -268, -302, -338]) {
    const lamp = new THREE.PointLight('#72b6bd', 14, 13, 2); lamp.position.set(0, z > -80 ? 3.7 : .3, z); level.group.add(lamp); level.emergencyLights.push(lamp);
  }
  const wet = new THREE.MeshStandardMaterial({ color: '#437581', roughness: .12, metalness: .65, transparent: true, opacity: .26 }); level.materials.push(wet);
  level.wetPatches = [];
  for (const z of [-18, -43, -68, -103, -130, -178, -220, -290, -341]) level.wetPatches.push(level.box(4, z > -80 ? .025 : -2.975, z, 4, .015, 3, wet));
}
export function updateUndergroundEffects(level, dt, time, quality, settings, player) {
  const active = quality !== 'low';
  level.steam.forEach((entry, i) => {
    entry.mesh.visible = active && (!player || Math.abs(entry.mesh.position.z - player.z) < 40);
    if (entry.mesh.visible && !settings.reducedMotion) { entry.mesh.position.y = entry.base + Math.sin(time * .4 + entry.phase) * .25; entry.mesh.rotation.y += dt * .15; }
  });
  for (const light of level.emergencyLights) { light.visible = !player || Math.abs(light.position.z - player.z) < 30; light.intensity = quality === 'low' ? 7 : 14; }
  for (const patch of level.wetPatches) patch.visible = active;
}
