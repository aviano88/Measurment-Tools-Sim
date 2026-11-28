import { Box3, type Object3D, Vector3 } from 'three';
import type { Stage } from '../scene/stage';
import type { ToolInstance } from '../tools/types';

const PULSE_HZ = 1.2;

/**
 * Highlights (SPEC §8.1): pulsing tint on the named targets, markers made visible, and an HTML
 * label floating at each target (projected every frame while shown).
 */
export function createHighlighter(
  stage: Stage,
  tool: ToolInstance,
  label: (key: string) => string,
  reduceMotion: boolean,
) {
  let stop: (() => void) | null = null;
  let markers: Object3D[] = [];
  let labels: { element: HTMLElement; object: Object3D }[] = [];
  const box = new Box3();
  const point = new Vector3();

  function clear(): void {
    stop?.();
    stop = null;
    for (const marker of markers) marker.visible = false;
    markers = [];
    for (const { element } of labels) element.remove();
    labels = [];
    stage.interaction.setHighlight([]);
    stage.materials.setHoverPulse(0.5);
  }

  function show(keys: string[], withLabels: boolean): void {
    clear();
    const targets = tool.getHighlightTargets();
    const objects = keys.map((key) => targets[key]).filter((o): o is Object3D => Boolean(o));
    markers = objects.filter((o) => o.userData.marker);
    for (const marker of markers) marker.visible = true;
    stage.interaction.setHighlight(objects.filter((o) => !o.userData.marker));
    if (withLabels) {
      labels = keys.flatMap((key, i) => {
        const object = targets[key];
        if (!object) return [];
        const element = document.createElement('div');
        element.className = 'scene-label';
        element.textContent = label(key);
        // Alternate above/below the target so neighbouring labels overlap less.
        element.style.transform = i % 2 ? 'translate(-50%, 40%)' : 'translate(-50%, -140%)';
        stage.overlay.append(element);
        return [{ element, object }];
      });
    }
    let time = 0;
    stop = stage.onFrame((dt) => {
      time += dt;
      const camera = stage.cameraRig.camera;
      const rect = stage.canvas.getBoundingClientRect();
      for (const { element, object } of labels) {
        box.setFromObject(object).getCenter(point).project(camera);
        element.hidden = point.z > 1;
        element.style.left = `${((point.x + 1) / 2) * rect.width}px`;
        element.style.top = `${((1 - point.y) / 2) * rect.height}px`;
      }
      if (reduceMotion) return false;
      stage.materials.setHoverPulse((Math.sin(time * Math.PI * 2 * PULSE_HZ) + 1) / 2);
      return true;
    });
  }

  return { show, clear };
}

export type Highlighter = ReturnType<typeof createHighlighter>;
