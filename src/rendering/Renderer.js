import * as THREE from 'three';

export class Renderer {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0d1c29');
    this.scene.fog = new THREE.FogExp2('#142936', 0.012);
    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.08, 220);
    this.scene.add(new THREE.HemisphereLight('#b4d5ed', '#293d40', 2.4));
    this.moon = new THREE.DirectionalLight('#bad8f2', 3.2);
    this.moon.position.set(-18, 35, 8);
    this.moon.castShadow = true;
    this.moon.shadow.camera.left = -35;
    this.moon.shadow.camera.right = 35;
    this.moon.shadow.camera.top = 38;
    this.moon.shadow.camera.bottom = -38;
    this.moon.shadow.camera.near = 1;
    this.moon.shadow.camera.far = 100;
    this.moon.shadow.normalBias = 0.035;
    this.moon.shadow.bias = -0.0002;
    this.moon.target.position.set(0, 0, -3);
    this.scene.add(this.moon, this.moon.target);
    this.settings = settings;
    this.applySettings(settings);
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
  }
  applySettings(settings) {
    this.settings = settings;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.quality === 'high' ? 1.6 : settings.quality === 'medium' ? 1.15 : 0.75));
    this.renderer.shadowMap.enabled = settings.quality !== 'low';
    const size = settings.quality === 'high' ? 2048 : 1024;
    if (this.moon.shadow.mapSize.x !== size) {
      this.moon.shadow.map?.dispose();
      this.moon.shadow.map = null;
      this.moon.shadow.mapSize.set(size, size);
    }
    this.camera.far = settings.quality === 'low' ? 130 : 220;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.atmosphere) this.applyAtmosphere(this.atmosphere);
  }
  // Missions declare their own sky, fog, and lighting; the harbor defaults
  // below keep the title scene unchanged.
  applyAtmosphere(config = {}) {
    this.atmosphere = config;
    const scene = this.scene;
    scene.background.set(config.sky ?? '#0d1c29');
    const fog = config.fog ?? {};
    scene.fog.color.set(fog.color ?? '#142936');
    scene.fog.density = fog.density ?? 0.012;
    this.moon.color.set(config.sun?.color ?? '#bad8f2');
    this.moon.intensity = config.sun?.intensity ?? 3.2;
    this.moon.position.set(...(config.sun?.position ?? [-18, 35, 8]));
    this.moon.target.position.set(...(config.sun?.target ?? [0, 0, -3]));
    const hemi = scene.children.find(child => child.isHemisphereLight);
    if (hemi && config.hemisphere) hemi.intensity = config.hemisphere;
    this.renderer.toneMappingExposure = (config.exposure ?? 1.3) * (this.settings.darkness ?? 1);
    this.renderer.shadowMap.needsUpdate = true;
  }
  resize() {
    const width = window.innerWidth, height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
  render() { this.renderer.render(this.scene, this.camera); }
  dispose() { window.removeEventListener('resize', this.resize); this.renderer.dispose(); }
}
