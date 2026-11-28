import {
  type Box3,
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  type Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { QualitySettings } from './quality';

/**
 * Lighting (SPEC §6.2): RoomEnvironment reflections through PMREM, one shadow-casting key light
 * with a tight frustum around the active tool, and a soft hemisphere fill.
 */
export function createEnvironment(renderer: WebGLRenderer, scene: Scene, quality: QualitySettings) {
  const pmrem = new PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envMap;
  scene.environmentIntensity = 0.8;

  const fill = new HemisphereLight('#e4ecf7', '#b8a796', 0.6);
  const key = new DirectionalLight('#ffffff', 1.6);
  key.castShadow = quality.shadowMapSize > 0;
  if (key.castShadow) {
    key.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.5;
  }
  for (const light of [fill, key, key.target]) light.userData.infra = true;
  scene.add(fill, key, key.target);

  const center = new Vector3();
  const size = new Vector3();
  return {
    key,
    /** Fit the key light and its shadow camera around the tool (bounds in world mm). */
    fitShadow(bounds: Box3): void {
      bounds.getCenter(center);
      bounds.getSize(size);
      const radius = Math.max(size.x, size.y, size.z) * 0.75 + 20;
      key.target.position.copy(center);
      key.position
        .copy(center)
        .add(new Vector3(0.5, 1.2, 0.7).normalize().multiplyScalar(radius * 3));
      const camera = key.shadow.camera;
      camera.left = camera.bottom = -radius;
      camera.right = camera.top = radius;
      camera.near = radius;
      camera.far = radius * 5;
      camera.updateProjectionMatrix();
    },
    dispose(): void {
      envMap.dispose();
      key.shadow.map?.dispose();
      scene.remove(fill, key, key.target);
    },
  };
}

export type Environment = ReturnType<typeof createEnvironment>;

/** Baked blob shadow for low quality: a radial-gradient quad lying just above the bench. */
export function createBlobShadow(width: number, depth: number): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const gradient = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(0,0,0,0.35)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const material = new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.05;
  mesh.renderOrder = -1;
  return mesh;
}
