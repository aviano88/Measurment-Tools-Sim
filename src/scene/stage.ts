import { Box3, Mesh, MeshStandardMaterial, type Object3D, Scene, Vector3 } from 'three';
import { createCameraRig } from './camera-rig';
import { disposeObject } from './dispose';
import { createBlobShadow, createEnvironment } from './environment';
import { createGlyphAtlas } from './glyph-atlas';
import { createInteraction, type Part } from './interaction';
import { createLoupe, type LoupeTarget } from './loupe';
import { createMaterialLibrary } from './materials';
import type { QualitySettings } from './quality';
import { createRenderer } from './renderer';
import { createSound, type SoundSettings } from './sound';
import { createWorkbench } from './workbench';

export interface StageOptions {
  /** Receives the canvas and overlay; its size drives the renderer. */
  container: HTMLElement;
  quality: QualitySettings;
  reduceMotion: boolean;
  sound: SoundSettings;
  translate(key: string): string;
  debug: boolean;
  onContextLost(): void;
  onContextRestored(): void;
  onSelect?(part: Part | null): void;
}

/** What the stage drives each frame. */
export interface Mountable {
  update(dtSeconds: number): boolean;
  getLoupeTarget(): LoupeTarget | null;
  dispose(): void;
}

const isInfra = (object: Object3D) => object.userData.infra === true;

/**
 * The 3D runtime shared by all tools (SPEC §6): renderer, lighting, bench, shared resources,
 * camera, interaction, loupe, sound, and an on-demand render loop (SPEC §6.9).
 */
export function createStage(options: StageOptions) {
  const { container, quality } = options;
  const canvas = document.createElement('canvas');
  canvas.className = 'scene-canvas';
  canvas.tabIndex = 0;
  const overlay = document.createElement('div');
  overlay.className = 'scene-overlay';
  container.append(canvas, overlay);

  const renderer = createRenderer(canvas, quality);
  const scene = new Scene();
  const environment = createEnvironment(renderer, scene, quality);
  const bench = createWorkbench();
  bench.userData.infra = true;
  scene.add(bench);
  const materials = createMaterialLibrary();
  const glyphs = createGlyphAtlas(renderer.capabilities.getMaxAnisotropy());
  const cameraRig = createCameraRig(canvas, options.reduceMotion);
  const sound = createSound(options.sound);
  const loupe = createLoupe(renderer, quality.loupeSize);
  const interaction = createInteraction({
    canvas,
    camera: cameraRig.camera,
    controls: cameraRig.controls,
    overlay,
    materials,
    translate: options.translate,
    onChange: requestRender,
    onSelect: options.onSelect,
  });
  cameraRig.controls.addEventListener('change', requestRender);

  let mounted: Mountable | null = null;
  /** Per-frame hooks (highlight labels, pulsing); return true to keep animating. */
  const frameListeners = new Set<(dt: number) => boolean>();
  let blob: Mesh | null = null;
  let frameRequested = false;
  let disposed = false;
  let last = 0;
  let width = 1;
  let height = 1;
  let sampling: {
    frames: number;
    start: number;
    resolve(fps: number): void;
    seconds: number;
  } | null = null;

  const debug = options.debug ? document.createElement('pre') : null;
  if (debug) {
    debug.className = 'scene-debug';
    overlay.append(debug);
  }
  let fpsFrames = 0;
  let fpsStart = 0;
  let fps = 0;

  function requestRender(): void {
    if (frameRequested || disposed) return;
    frameRequested = true;
    requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    frameRequested = false;
    if (disposed) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    const cameraMoving = cameraRig.update(dt);
    let toolAnimating = mounted?.update(dt) ?? false;
    for (const listener of frameListeners) toolAnimating = listener(dt) || toolAnimating;
    renderer.render(scene, cameraRig.camera);
    if (loupe.state.enabled) {
      loupe.state.target = mounted?.getLoupeTarget() ?? null;
      loupe.render(scene, cameraRig.camera, width, height);
    }

    fpsFrames++;
    if (now - fpsStart >= 1000) {
      fps = (fpsFrames * 1000) / (now - fpsStart);
      fpsFrames = 0;
      fpsStart = now;
    }
    if (debug) {
      const { render, memory } = renderer.info;
      debug.textContent = `fps ${fps.toFixed(0)}  calls ${render.calls}  tris ${render.triangles}\ngeometries ${memory.geometries}  textures ${memory.textures}`;
    }
    if (sampling) {
      sampling.frames++;
      const elapsed = (now - sampling.start) / 1000;
      if (elapsed >= sampling.seconds) {
        sampling.resolve(sampling.frames / elapsed);
        sampling = null;
      }
    }
    if (cameraMoving || toolAnimating || sampling) requestRender();
    else last = 0; // the next frame after idling starts with a fresh dt
  }

  const resizeObserver = new ResizeObserver(() => {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height);
    cameraRig.resize(width, height);
    requestRender();
  });
  resizeObserver.observe(container);

  const onPointerMove = (event: PointerEvent) => {
    if (!loupe.state.enabled || loupe.state.placement !== 'pointer') return;
    const rect = canvas.getBoundingClientRect();
    loupe.state.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    requestRender();
  };
  canvas.addEventListener('pointermove', onPointerMove);

  const onLost = (event: Event) => {
    event.preventDefault();
    options.onContextLost();
  };
  const onRestored = () => options.onContextRestored();
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  /** Fit the shadow (or blob shadow) to the tool and let solid tool meshes cast shadows. */
  function fitToTool(): void {
    const bounds = new Box3();
    for (const child of scene.children) {
      if (isInfra(child)) continue;
      bounds.expandByObject(child);
      child.traverse((object) => {
        if (object instanceof Mesh && object.material instanceof MeshStandardMaterial) {
          object.castShadow = !object.material.transparent;
          object.receiveShadow = true;
        }
      });
    }
    if (bounds.isEmpty()) return;
    environment.fitShadow(bounds);
    if (quality.shadowMapSize === 0) {
      if (blob) disposeObject(blob);
      const size = bounds.getSize(new Vector3());
      blob = createBlobShadow(size.x * 1.3, size.z * 1.3);
      blob.position.x = (bounds.min.x + bounds.max.x) / 2;
      blob.position.z = (bounds.min.z + bounds.max.z) / 2;
      blob.userData.infra = true;
      scene.add(blob);
    }
  }

  function unmount(): void {
    mounted?.dispose();
    mounted = null;
    interaction.clear();
    for (const child of [...scene.children]) {
      if (!isInfra(child)) disposeObject(child); // anything the tool forgot to remove
    }
    requestRender();
  }

  return {
    canvas,
    overlay,
    scene,
    renderer,
    materials,
    glyphs,
    cameraRig,
    interaction,
    loupe,
    sound,
    quality,
    requestRender,
    /** Call after the tool was created (it adds itself to the scene); unmount the old one first. */
    mount(tool: Mountable): void {
      if (mounted) throw new Error('Unmount the current tool before mounting another');
      mounted = tool;
      fitToTool();
      requestRender();
    },
    unmount,
    onFrame(listener: (dt: number) => boolean): () => void {
      frameListeners.add(listener);
      requestRender();
      return () => {
        frameListeners.delete(listener);
        requestRender();
      };
    },
    /** Renders continuously for `seconds` and resolves with the frame rate (SPEC §6.10). */
    sampleFps(seconds: number): Promise<number> {
      return new Promise((resolve) => {
        sampling = { frames: 0, start: performance.now(), resolve, seconds };
        requestRender();
      });
    },
    dispose(): void {
      unmount();
      disposed = true;
      resizeObserver.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      interaction.dispose();
      cameraRig.dispose();
      loupe.dispose();
      environment.dispose();
      if (blob) disposeObject(blob);
      disposeObject(bench);
      glyphs.dispose();
      materials.dispose();
      sound.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // free the GPU context now instead of at garbage collection
      canvas.remove();
      overlay.remove();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
