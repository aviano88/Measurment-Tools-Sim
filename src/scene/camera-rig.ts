import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface CameraPreset {
  id: string;
  /** i18n key of the toolbar button. */
  labelKey: string;
  position: Vector3;
  target: Vector3;
}

export interface CameraLimits {
  minDistance: number;
  maxDistance: number;
  maxPolarAngle: number;
}

export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export const TWEEN_SECONDS = 0.6;

/**
 * Perspective camera (fov 32°, near 1 mm, far 20 m) with damped orbit controls and animated
 * presets (SPEC §6.6). Presets snap instantly when reduce-motion is on.
 */
export function createCameraRig(domElement: HTMLElement, reduceMotion: boolean) {
  const camera = new PerspectiveCamera(32, 1, 1, 20000);
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = !reduceMotion;
  controls.dampingFactor = 0.12;
  controls.screenSpacePanning = true;

  let tween: { from: [Vector3, Vector3]; to: [Vector3, Vector3]; elapsed: number } | null = null;

  const apply = (position: Vector3, target: Vector3) => {
    camera.position.copy(position);
    controls.target.copy(target);
    camera.lookAt(target);
  };

  return {
    camera,
    controls,
    setLimits(limits: CameraLimits): void {
      Object.assign(controls, limits);
    },
    /** Instant move, e.g. the initial view of a tool. */
    jumpTo(preset: CameraPreset): void {
      tween = null;
      apply(preset.position, preset.target);
      controls.update();
    },
    /** Presets can depend on tool state (e.g. the slider position), so pass a fresh one. */
    goTo(preset: CameraPreset): void {
      if (reduceMotion) {
        apply(preset.position, preset.target);
        tween = null;
        return;
      }
      tween = {
        from: [camera.position.clone(), controls.target.clone()],
        to: [preset.position.clone(), preset.target.clone()],
        elapsed: 0,
      };
    },
    /** Advances the tween and damping; true while the view is still moving. */
    update(dtSeconds: number): boolean {
      if (tween) {
        tween.elapsed += dtSeconds;
        const k = easeInOutCubic(Math.min(1, tween.elapsed / TWEEN_SECONDS));
        apply(
          camera.position.lerpVectors(tween.from[0], tween.to[0], k),
          controls.target.lerpVectors(tween.from[1], tween.to[1], k),
        );
        if (k >= 1) tween = null;
        return true;
      }
      return controls.update(dtSeconds);
    },
    resize(width: number, height: number): void {
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    },
    dispose(): void {
      controls.dispose();
    },
  };
}

export type CameraRig = ReturnType<typeof createCameraRig>;
