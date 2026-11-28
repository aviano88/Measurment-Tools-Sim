import {
  BoxGeometry,
  CanvasTexture,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

/**
 * ESD / anti-slip rubber mat on the bench (SPEC §6.3), muted blue-green with a speckle texture.
 * Top surface at y = 0; 1 unit = 1 mm.
 */
export function createWorkbench(width = 900, depth = 600): Mesh {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.fillStyle = '#4f7470';
  ctx.fillRect(0, 0, size, size);
  // Decorative speckle; Math.random is fine here (not part of any question).
  for (let i = 0; i < 900; i++) {
    const shade = 60 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgba(${shade},${shade + 30},${shade + 25},0.35)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(width / 120, depth / 120);

  const mesh = new Mesh(
    new BoxGeometry(width, 12, depth),
    new MeshStandardMaterial({ map: texture, roughness: 0.92, metalness: 0 }),
  );
  mesh.position.y = -6;
  mesh.receiveShadow = true;
  mesh.name = 'workbench';
  return mesh;
}
