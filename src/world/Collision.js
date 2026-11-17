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

// Explicit surface metadata defines holes as well as overlapping floors.
export function walkSurfaceHeight(surface, x, z) {
  if (x < surface.minX || x > surface.maxX || z < surface.minZ || z > surface.maxZ) return -Infinity;
  if (!surface.ramp) return surface.y;
  const ramp = surface.ramp;
  const t = Math.max(0, Math.min(1, ((ramp.axis === 'x' ? x : z) - ramp.start) / (ramp.end - ramp.start || 1)));
  return ramp.from + (ramp.to - ramp.from) * t;
}

export function surfaceHeight(level, x, z, referenceY = 0) {
  if (!Array.isArray(level.walkSurfaces)) return 0;
  let floor = -Infinity;
  for (const surface of level.walkSurfaces) {
    const y = walkSurfaceHeight(surface, x, z);
    if (y <= referenceY + 0.45 + 1e-8 && y > floor) floor = y;
  }
  return floor;
}

export function ceilingHeight(position, radius, height, oldY, newY, boxes, level) {
  let ceiling = Infinity;
  for (const box of boxes) {
    if (position.x + radius <= box.minX || position.x - radius >= box.maxX || position.z + radius <= box.minZ || position.z - radius >= box.maxZ) continue;
    if (box.minY >= oldY + height - 0.01 && box.minY <= newY + height) ceiling = Math.min(ceiling, box.minY);
  }
  for (const surface of level?.walkSurfaces || []) {
    const y = walkSurfaceHeight(surface, position.x, position.z);
    if (y >= oldY + height - 0.01 && y <= newY + height) ceiling = Math.min(ceiling, y);
  }
  return ceiling;
}

export function moveCapsule(position, dx, dz, radius, height, boxes, bounds, level) {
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

export function floorHeight(position, radius, oldY, newY, boxes, level) {
  const explicit = Array.isArray(level?.walkSurfaces);
  let floor = explicit ? surfaceHeight(level, position.x, position.z, oldY - 0.45 + 1e-8) : 0;
  for (const box of boxes || []) {
    if (box.maxY > oldY + 0.08 || box.maxY < newY) continue;
    if (position.x + radius > box.minX && position.x - radius < box.maxX && position.z + radius > box.minZ && position.z - radius < box.maxZ) floor = Math.max(floor, box.maxY);
  }
  return floor;
}
