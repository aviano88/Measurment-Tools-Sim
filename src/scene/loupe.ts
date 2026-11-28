import {
  CircleGeometry,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

/** Where the loupe looks: a point on the reading surface and the surface orientation. */
export interface LoupeTarget {
  position: Vector3;
  normal: Vector3;
  up: Vector3;
}

export type LoupePlacement = 'corner' | 'pointer';
export type LoupeView = 'perpendicular' | 'camera';

/**
 * Magnifier (SPEC §6.8): a second camera renders around the target into a render target, shown
 * as a circular overlay. It renders only together with the main view.
 */
export function createLoupe(renderer: WebGLRenderer, size: number) {
  const target = new WebGLRenderTarget(size, size, { samples: 4 });
  const camera = new PerspectiveCamera(10, 1, 0.5, 20000);
  const overlay = new Scene();
  const overlayCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const lens = new Mesh(new CircleGeometry(1, 64), new MeshBasicMaterial({ map: target.texture }));
  const rim = new Mesh(new RingGeometry(0.96, 1, 64), new MeshBasicMaterial({ color: '#1c1f24' }));
  lens.position.z = rim.position.z = -1;
  overlay.add(lens, rim);

  const state = {
    enabled: false,
    magnification: 4 as 4 | 8,
    placement: 'corner' as LoupePlacement,
    view: 'perpendicular' as LoupeView,
    target: null as LoupeTarget | null,
    pointer: { x: 0, y: 0 },
  };
  const offset = new Vector3();

  return {
    state,
    /** Draws the loupe over the frame that was just rendered (CSS pixel viewport). */
    render(scene: Scene, mainCamera: PerspectiveCamera, width: number, height: number): void {
      const focus = state.target;
      if (!state.enabled || !focus) return;
      const distance = mainCamera.position.distanceTo(focus.position);
      if (state.view === 'perpendicular') {
        offset.copy(focus.normal).normalize().multiplyScalar(distance);
        camera.up.copy(focus.up);
      } else {
        offset.subVectors(mainCamera.position, focus.position);
        camera.up.copy(mainCamera.up);
      }
      camera.position.copy(focus.position).add(offset);
      camera.lookAt(focus.position);
      camera.fov = mainCamera.fov / state.magnification;
      camera.updateProjectionMatrix();

      renderer.setRenderTarget(target);
      renderer.setClearColor('#e9ecef', 1);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);

      const diameter = Math.round(Math.min(260, 0.42 * Math.min(width, height)));
      const margin = 16;
      let x = width - diameter - margin;
      let y = height - diameter - margin; // viewport y is measured from the bottom
      if (state.placement === 'pointer') {
        x = Math.min(width - diameter, Math.max(0, state.pointer.x + 24));
        y = Math.min(height - diameter, Math.max(0, height - state.pointer.y - diameter - 24));
      }
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setScissorTest(true);
      renderer.setScissor(x, y, diameter, diameter);
      renderer.setViewport(x, y, diameter, diameter);
      renderer.render(overlay, overlayCamera);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, width, height);
      renderer.autoClear = autoClear;
    },
    dispose(): void {
      target.dispose();
      lens.geometry.dispose();
      rim.geometry.dispose();
      (lens.material as MeshBasicMaterial).dispose();
      (rim.material as MeshBasicMaterial).dispose();
    },
  };
}

export type Loupe = ReturnType<typeof createLoupe>;
