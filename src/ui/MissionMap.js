import * as THREE from 'three';

export class MissionMap {
  constructor(game, root) {
    this.game = game; this.routeVisible = false; this.route = []; this.routeTimer = 0;
    this.panel = document.createElement('section'); this.panel.className = 'map-panel screen'; this.panel.hidden = true;
    this.panel.innerHTML = `<header><div><div class="eyebrow">TACTICAL NAVIGATION</div><h2>MISSION MAP</h2><p class="map-objective"></p></div><button data-map-close>Close map / M</button></header><canvas width="900" height="650" aria-label="Mission map with player, objectives, routes and obstacles"></canvas><div class="map-legend">▲ YOU &nbsp; ◆ OBJECTIVE &nbsp; ✓ COMPLETED &nbsp; ◉ EXTRACTION &nbsp; + DISCOVERED SUPPLY &nbsp; ▣ EVIDENCE<br>Solid blocks: inaccessible cover / buildings · Lines: accessible routes · Stairs / T: elevation connectors. Enemy positions are not revealed.</div><button data-map-route>Show Route Hint</button><ol class="map-stages"></ol>`;
    root.append(this.panel); this.canvas = this.panel.querySelector('canvas');
    this.panel.querySelector('[data-map-close]').addEventListener('click', () => this.close());
    this.panel.querySelector('[data-map-route]').addEventListener('click', () => { this.routeVisible = !this.routeVisible; this.routeTimer = 0; this.draw(); });
    this.mini = document.createElement('canvas'); this.mini.className = 'minimap'; this.mini.width = 180; this.mini.height = 150; this.mini.setAttribute('aria-label', 'Local mission minimap');
    root.querySelector('[data-screen="playing"]').append(this.mini);
    this.marker = document.createElement('div'); this.marker.className = 'objective-marker'; this.marker.setAttribute('aria-label', 'Objective direction');
    root.querySelector('[data-screen="playing"]').append(this.marker);
    this.projected = new THREE.Vector3(); this.clock = 0;
    this.keyHandler = event => { if (!this.panel.hidden && (event.code === 'Escape' || game.input.bindings.map.includes(event.code))) { event.preventDefault(); event.stopImmediatePropagation(); this.close(); } };
    window.addEventListener('keydown', this.keyHandler, true);
  }
  get target() {
    const g = this.game;
    if (!g.level) return null;
    if (g.mission.target) return g.mission.target;
    if (g.weapons.kills >= g.enemies.length) return { ...g.level.exit, label: 'Extraction' };
    const live = g.enemies.filter(enemy => enemy.health > 0);
    if (!live.length) return { ...g.level.exit, label: 'Extraction' };
    // Give a sector waypoint from mission intelligence, never expose individual guards.
    return { x: 0, y: 0, z: -5, label: 'Secure checkpoint sector' };
  }
  open() {
    if (this.game.state !== 'playing') return;
    this.game.pause(); this.game.state = 'map'; this.panel.hidden = false; this.draw();
    this.panel.querySelector('button').focus();
  }
  close() { if (this.panel.hidden) return; this.panel.hidden = true; this.game.resume(); }
  clear() { this.panel.hidden = true; this.route = []; this.routeVisible = false; this.routeTimer = 0; this.marker.hidden = true; this.mini.hidden = true; }
  update(dt) {
    const g = this.game;
    if (g.state === 'playing' && g.input.consumeAction('map')) this.open();
    if (g.state === 'playing' && g.input.consumeAction('route')) { this.routeVisible = !this.routeVisible; this.routeTimer = 0; }
    this.mini.hidden = g.state !== 'playing' || !g.settings.value.minimap;
    this.marker.hidden = g.state !== 'playing' || !g.settings.value.objectiveMarkers || !this.target;
    this.clock += dt; this.routeTimer -= dt;
    if (g.level && g.player && this.routeTimer <= 0) {
      this.routeTimer = 1;
      this.route = this.target ? g.navigation.findPath(g.player.position, this.target) : [];
    }
    if (!this.marker.hidden) {
      const point = this.routeVisible && this.route.length ? this.route[Math.min(4, this.route.length - 1)] : this.target;
      this.projected.set(point.x, (point.y || 0) + 1.7, point.z).project(g.view.camera);
      // The marker lives in a fixed strip under the compass so it can never
      // occlude the view ahead; only its horizontal slot and direction
      // arrow follow the objective.
      const behind = this.projected.z > 1;
      const aheadX = (this.projected.x * 0.5 + 0.5) * 100;
      const x = behind ? (aheadX < 50 ? 12 : 88) : Math.max(15, Math.min(85, aheadX));
      this.marker.style.left = `${x}%`; this.marker.style.top = '64px';
      const bearing = Math.atan2(this.target.x - g.player.position.x, this.target.z - g.player.position.z) - g.camera.yaw + Math.PI;
      const octant = ((Math.round(bearing / (Math.PI / 4)) % 8) + 8) % 8;
      const arrow = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][octant];
      this.marker.textContent = `${arrow} ${this.target.label || 'Objective'} · ${Math.round(Math.hypot(this.target.x - g.player.position.x, this.target.z - g.player.position.z))}m${this.routeVisible ? ' · follow route' : ' · M map'}`;
    }
    if (this.clock > 0.15 && g.level && g.player) { this.clock = 0; if (!this.mini.hidden) this.renderCanvas(this.mini); if (!this.panel.hidden) this.draw(); }
  }
  draw() {
    if (!this.game.level || !this.game.player) return;
    this.renderCanvas(this.canvas);
    const floor = this.game.flow?.mapState?.floor;
    this.panel.querySelector('.map-objective').textContent = `${this.game.mission.definition.title}${floor ? ` · ${floor}` : ''} · ${this.target?.label || 'Mission complete'}`;
    this.panel.querySelector('[data-map-route]').textContent = this.routeVisible ? 'Hide Route Hint' : 'Show Route Hint';
    this.panel.querySelector('.map-stages').innerHTML = (this.game.mission.stages || []).map((stage, index) => `<li>${index < this.game.mission.stage ? '✓' : index === this.game.mission.stage ? '◆' : '○'} ${stage.title}</li>`).join('');
  }
  renderCanvas(canvas) {
    const ctx = canvas.getContext('2d'), g = this.game, b = g.level.bounds, w = canvas.width, h = canvas.height;
    const scale = Math.min((w - 35) / (b.maxX - b.minX), (h - 35) / (b.maxZ - b.minZ));
    const ox = (w - (b.maxX - b.minX) * scale) / 2, oz = (h - (b.maxZ - b.minZ) * scale) / 2;
    const x = value => ox + (value - b.minX) * scale, z = value => oz + (value - b.minZ) * scale;
    ctx.fillStyle = '#0a202a'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#35525c'; ctx.strokeRect(ox, oz, (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    const local = g.flow?.mapState;
    if (local) {
      ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#c8dcd7'; ctx.fillText(local.floor, 8, 14);
    }
    const known = point => !local || local.areas.some(area => Math.hypot(point.x - area.x, point.z - area.z) < area.radius && Math.abs((point.y || 0) - g.player.position.y) < 1.6);
    ctx.fillStyle = '#49616a';
    for (const box of g.level.colliders) if (known({ x: (box.minX + box.maxX) / 2, y: g.player.position.y, z: (box.minZ + box.maxZ) / 2 }) && box.maxY > (g.player.position.y - 0.5) && box.minY < g.player.position.y + 2) ctx.fillRect(x(box.minX), z(box.minZ), (box.maxX - box.minX) * scale, (box.maxZ - box.minZ) * scale);
    const path = points => { if (!points?.length) return; ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(x(p.x), z(p.z)) : ctx.moveTo(x(p.x), z(p.z))); ctx.stroke(); };
    ctx.strokeStyle = '#77a6a5'; ctx.lineWidth = canvas === this.mini ? 1 : 2;
    for (const route of g.level.mapRoutes || g.mission.definition.map.routes) {
      if (!local) path(route);
      else for (let i = 1; i < route.length; i++) if (known(route[i - 1]) && known(route[i])) path([route[i - 1], route[i]]);
    }
    if (this.routeVisible) { ctx.strokeStyle = '#f0d294'; ctx.setLineDash([5, 4]); path([{ ...g.player.position }, ...this.route.filter(known)]); ctx.setLineDash([]); }
    ctx.font = canvas === this.mini ? '7px monospace' : '12px monospace'; ctx.fillStyle = '#b6cecf';
    for (const area of local?.areas || g.mission.definition.map.areas) ctx.fillText(area.name, x(area.x) + 3, z(area.z) - 4);
    if (local) for (const point of [...local.connectors, ...local.doors, ...local.hazards]) if (known(point)) { ctx.fillStyle = local.hazards.includes(point) ? '#efb77f' : '#a6cbd0'; ctx.fillText(point.name, x(point.x) + 3, z(point.z) - 4); }
    const mark = (p, symbol, color) => { ctx.fillStyle = color; ctx.fillText(symbol, x(p.x) - 4, z(p.z) + 4); };
    if (known(g.level.exit)) mark(g.level.exit, '◉', '#8cd5b0');
    if (this.target) mark(this.target, '◆', '#f1cc86');
    for (const item of g.mission.discovered || []) if (known(item)) mark(item, item.type === 'evidence' ? '▣' : '+', '#9dcde0');
    ctx.save(); ctx.translate(x(g.player.position.x), z(g.player.position.z)); ctx.rotate(-g.camera.yaw); ctx.fillStyle = '#f5f5db'; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(-5, 5); ctx.lineTo(5, 5); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  dispose() { window.removeEventListener('keydown', this.keyHandler, true); this.panel.remove(); this.mini.remove(); this.marker.remove(); }
}
