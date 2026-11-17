import { overlaps, walkSurfaceHeight } from '../world/Collision.js';

export class NavigationSystem {
  constructor(level) {
    this.level = level; this.cell = 1.5; this.nodes = []; this.cells = new Map();
    const b = level.bounds, cell = this.cell;
    this.width = Math.floor((b.maxX - b.minX) / cell); this.depth = Math.floor((b.maxZ - b.minZ) / cell);
    for (let iz = 0; iz < this.depth; iz++) for (let ix = 0; ix < this.width; ix++) {
      const x = b.minX + (ix + 0.5) * cell, z = b.minZ + (iz + 0.5) * cell;
      const heights = level.walkSurfaces ? level.walkSurfaces.map(surface => walkSurfaceHeight(surface, x, z)).filter(Number.isFinite) : [0];
      const values = [];
      for (const y of heights) {
        if (values.some(id => Math.abs(this.nodes[id].y - y) < 0.05)) continue;
        const point = { x, y, z };
        if (level.colliders.some(box => overlaps(point, 0.38, 1.78, box))) continue;
        const id = this.nodes.length; this.nodes.push({ ...point, ix, iz, id }); values.push(id);
      }
      this.cells.set(iz * this.width + ix, values);
    }
  }
  nearest(point) {
    let best = null, score = Infinity;
    for (const node of this.nodes) {
      const d = (node.x - point.x) ** 2 + (node.z - point.z) ** 2 + ((point.y || 0) - node.y) ** 2 * 9;
      if (d < score) { score = d; best = node; }
    }
    return best;
  }
  findPath(start, target) {
    const a = this.nearest(start), goal = this.nearest(target); if (!a || !goal) return [];
    const queue = [a.id], previous = new Map([[a.id, -1]]); let found = false;
    for (let cursor = 0; cursor < queue.length && cursor < 6500; cursor++) {
      const node = this.nodes[queue[cursor]];
      if (node.id === goal.id) { found = true; break; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ix = node.ix + dx, iz = node.iz + dz;
        if (ix < 0 || iz < 0 || ix >= this.width || iz >= this.depth) continue;
        for (const id of this.cells.get(iz * this.width + ix) || []) {
          if (previous.has(id) || Math.abs(this.nodes[id].y - node.y) > 0.6) continue;
          previous.set(id, node.id); queue.push(id);
        }
      }
    }
    if (!found) return [];
    const path = [];
    for (let id = goal.id; id !== a.id && id !== -1; id = previous.get(id)) { const node = this.nodes[id]; path.push({ x: node.x, y: node.y, z: node.z }); }
    if (!path.length) path.push({ x: goal.x, y: goal.y, z: goal.z });
    return path.reverse();
  }
}
