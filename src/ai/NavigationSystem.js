import { overlaps } from '../world/Collision.js';

export class NavigationSystem {
  constructor(level) { this.level = level; this.cell = 1.5; }
  findPath(start, target) {
    const b = this.level.bounds, cell = this.cell;
    const width = Math.floor((b.maxX - b.minX) / cell), depth = Math.floor((b.maxZ - b.minZ) / cell);
    const toId = (x, z) => z * width + x;
    const coord = value => ({ x: Math.max(0, Math.min(width - 1, Math.floor((value.x - b.minX) / cell))), z: Math.max(0, Math.min(depth - 1, Math.floor((value.z - b.minZ) / cell))) });
    const a = coord(start), goal = coord(target), startId = toId(a.x, a.z);
    const queue = [startId], previous = new Map([[startId, -1]]);
    let end = startId, best = Infinity;
    for (let cursor = 0; cursor < queue.length && cursor < 1700; cursor++) {
      const id = queue[cursor], x = id % width, z = Math.floor(id / width);
      const distance = Math.abs(x - goal.x) + Math.abs(z - goal.z);
      if (distance < best) { best = distance; end = id; }
      if (!distance) break;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz, next = toId(nx, nz);
        if (nx < 0 || nz < 0 || nx >= width || nz >= depth || previous.has(next)) continue;
        const point = { x: b.minX + (nx + 0.5) * cell, y: 0, z: b.minZ + (nz + 0.5) * cell };
        if (this.level.colliders.some(box => overlaps(point, 0.4, 1.8, box))) continue;
        previous.set(next, id); queue.push(next);
      }
    }
    const path = [];
    for (let id = end; id !== startId && id !== undefined && id !== -1; id = previous.get(id)) {
      path.push({ x: b.minX + (id % width + 0.5) * cell, z: b.minZ + (Math.floor(id / width) + 0.5) * cell });
    }
    return path.reverse();
  }
}
