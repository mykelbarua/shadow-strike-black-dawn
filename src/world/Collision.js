// All gameplay queries share these AABBs: cameras, bullets, sight, and movement.
export function rayBox(origin, direction, box, maxDistance = Infinity, padding = 0) {
  let near = 0;
  let far = maxDistance;
  for (const [axis, lo, hi] of [['x', 'minX', 'maxX'], ['y', 'minY', 'maxY'], ['z', 'minZ', 'maxZ']]) {
    const low = box[lo] - padding;
    const high = box[hi] + padding;
    if (Math.abs(direction[axis]) < 1e-8) {
      if (origin[axis] < low || origin[axis] > high) return Infinity;
    } else {
      let a = (low - origin[axis]) / direction[axis];
      let b = (high - origin[axis]) / direction[axis];
      if (a > b) [a, b] = [b, a];
      near = Math.max(near, a);
      far = Math.min(far, b);
      if (near > far) return Infinity;
    }
  }
  return near <= maxDistance ? near : Infinity;
}

export function traceWorld(origin, direction, boxes, maxDistance = 100, padding = 0) {
  let distance = maxDistance;
  let obstacle = null;
  for (const box of boxes) {
    const hit = rayBox(origin, direction, box, distance, padding);
    if (hit < distance) { distance = hit; obstacle = box; }
  }
  return { distance, obstacle };
}

export function hasLineOfSight(a, b, boxes) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
  const distance = Math.hypot(x, y, z);
  if (distance < 0.001) return true;
  const direction = { x: x / distance, y: y / distance, z: z / distance };
  return !boxes.some(box => rayBox(a, direction, box, distance - 0.08) < distance - 0.08);
}

export function overlaps(position, radius, height, box) {
  if (position.y >= box.maxY - 0.01 || position.y + height <= box.minY + 0.01) return false;
  const x = Math.max(box.minX, Math.min(position.x, box.maxX));
  const z = Math.max(box.minZ, Math.min(position.z, box.maxZ));
  return (position.x - x) ** 2 + (position.z - z) ** 2 < radius * radius;
}

export function moveCapsule(position, dx, dz, radius, height, boxes, bounds) {
  // Axis separation permits sliding along cover without tunneling on slow frames.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius * 0.7)));
  for (let i = 0; i < steps; i++) {
    const oldX = position.x;
    position.x += dx / steps;
    if (boxes.some(box => overlaps(position, radius, height, box))) position.x = oldX;
    const oldZ = position.z;
    position.z += dz / steps;
    if (boxes.some(box => overlaps(position, radius, height, box))) position.z = oldZ;
  }
  if (bounds) {
    position.x = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, position.x));
    position.z = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, position.z));
  }
}

export function floorHeight(position, radius, oldY, newY, boxes) {
  let floor = 0;
  for (const box of boxes) {
    if (box.maxY > oldY + 0.08 || box.maxY < newY) continue;
    if (position.x + radius > box.minX && position.x - radius < box.maxX && position.z + radius > box.minZ && position.z - radius < box.maxZ) floor = Math.max(floor, box.maxY);
  }
  return floor;
}
