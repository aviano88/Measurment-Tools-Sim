import {
  type Camera,
  type Material,
  Mesh,
  type Object3D,
  Plane,
  type Ray,
  Raycaster,
  Vector2,
  Vector3,
} from 'three';
import type { MaterialLibrary } from './materials';

export type StepSize = 'fine' | 'coarse' | 'veryCoarse';

export interface DragHandler {
  start(ray: Ray, hit: Vector3): void;
  move(ray: Ray): void;
  end?(): void;
}

/** An interactive part of a tool (SPEC §6.7). */
export interface Part {
  id: string;
  /** i18n key for the tooltip and the parts list. */
  labelKey: string;
  /** Meshes under these objects respond to the pointer. */
  targets: Object3D[];
  drag?: DragHandler;
  click?(): void;
  /** Wheel, arrow keys and the −/+ buttons. */
  step?(direction: 1 | -1, size: StepSize): void;
}

/** Parameter s of the point O + s·D on a line closest to a ray; null if they are parallel. */
export function closestOnLine(ray: Ray, origin: Vector3, direction: Vector3): number | null {
  const w0 = new Vector3().subVectors(origin, ray.origin);
  const a = direction.dot(direction);
  const b = direction.dot(ray.direction);
  const c = ray.direction.dot(ray.direction);
  const d = direction.dot(w0);
  const e = ray.direction.dot(w0);
  const denominator = a * c - b * b;
  return Math.abs(denominator) < 1e-12 ? null : (b * e - c * d) / denominator;
}

/** Drag type 1: translation along a world-space axis (unit `direction`); value in mm. */
export function axisDrag(options: {
  origin: Vector3;
  direction: Vector3;
  get(): number;
  set(value: number): void;
}): DragHandler {
  let startParam = 0;
  let startValue = 0;
  return {
    start(ray) {
      startParam = closestOnLine(ray, options.origin, options.direction) ?? 0;
      startValue = options.get();
    },
    move(ray) {
      const param = closestOnLine(ray, options.origin, options.direction);
      if (param !== null) options.set(startValue + param - startParam);
    },
  };
}

const wrapAngle = (a: number) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));

/** Drag type 2: rotation about a world axis through `pivot`; value in radians, unbounded. */
export function rotationDrag(options: {
  pivot: Vector3;
  axis: Vector3;
  get(): number;
  set(angle: number): void;
}): DragHandler {
  const plane = new Plane().setFromNormalAndCoplanarPoint(options.axis, options.pivot);
  const u = new Vector3(1, 0, 0);
  if (Math.abs(u.dot(options.axis)) > 0.9) u.set(0, 1, 0);
  u.projectOnPlane(options.axis).normalize();
  const v = new Vector3().crossVectors(options.axis, u);
  const point = new Vector3();
  const angleOf = (ray: Ray): number | null => {
    if (!ray.intersectPlane(plane, point)) return null;
    point.sub(options.pivot);
    return Math.atan2(point.dot(v), point.dot(u));
  };
  let previous = 0;
  let value = 0;
  return {
    start(ray) {
      previous = angleOf(ray) ?? 0;
      value = options.get();
    },
    move(ray) {
      const angle = angleOf(ray);
      if (angle === null) return;
      value += wrapAngle(angle - previous);
      previous = angle;
      options.set(value);
    },
  };
}

export interface SnapTarget {
  id: string;
  position: Vector3;
  radius: number;
}

/** Drag types 3 and 4: move on a plane (e.g. the bench), snapping to targets within a radius. */
export function planeDrag(options: {
  plane: Plane;
  get(): Vector3;
  set(position: Vector3, snappedTo: string | null): void;
  snapTargets?: SnapTarget[];
}): DragHandler {
  const offset = new Vector3();
  const point = new Vector3();
  return {
    start(_ray, hit) {
      const onPlane = options.plane.projectPoint(hit, new Vector3());
      offset.subVectors(options.get(), onPlane);
    },
    move(ray) {
      if (!ray.intersectPlane(options.plane, point)) return;
      point.add(offset);
      const target = options.snapTargets?.find((t) => t.position.distanceTo(point) <= t.radius);
      options.set(target ? target.position.clone() : point.clone(), target?.id ?? null);
    },
  };
}

export interface InteractionOptions {
  canvas: HTMLCanvasElement;
  camera: Camera;
  /** Orbit controls, disabled while a part is dragged. */
  controls: { enabled: boolean };
  /** Element for the tooltip (positioned over the canvas). */
  overlay: HTMLElement;
  materials: MaterialLibrary;
  translate(key: string): string;
  /** Something changed: render a frame. */
  onChange(): void;
  onSelect?(part: Part | null): void;
}

const CLICK_SLOP_PX = 5;

/** Pointer, wheel and keyboard handling for registered parts (SPEC §6.7, §6.13). */
export function createInteraction(options: InteractionOptions) {
  const { canvas, camera, controls, materials } = options;
  const parts: Part[] = [];
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const tooltip = document.createElement('div');
  tooltip.className = 'scene-tooltip';
  tooltip.hidden = true;
  options.overlay.append(tooltip);

  let hovered: Part | null = null;
  let selected: Part | null = null;
  let drag: { part: Part; pointerId: number; x: number; y: number; moved: boolean } | null = null;
  const tinted = new Map<Mesh, Material | Material[]>();
  /** Objects tinted for Learn-mode highlights and explanations. */
  let highlighted: Object3D[] = [];

  const partAt = (event: PointerEvent | WheelEvent): { part: Part; point: Vector3 } | null => {
    const rect = canvas.getBoundingClientRect();
    ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(
      parts.flatMap((p) => p.targets),
      true,
    )[0];
    if (!hit) return null;
    let object: Object3D | null = hit.object;
    while (object && object.userData.partId === undefined) object = object.parent;
    const part = parts.find((p) => p.id === object?.userData.partId);
    return part ? { part, point: hit.point } : null;
  };

  function retint(): void {
    for (const [mesh, material] of tinted) mesh.material = material;
    tinted.clear();
    const targets = [...new Set([hovered, selected])].flatMap((part) => part?.targets ?? []);
    for (const target of [...targets, ...highlighted]) {
      target.traverse((object) => {
        if (!(object instanceof Mesh) || Array.isArray(object.material) || tinted.has(object))
          return;
        tinted.set(object, object.material);
        object.material = materials.hoverVariant(object.material);
      });
    }
    options.onChange();
  }

  function setHovered(part: Part | null, event?: PointerEvent): void {
    canvas.style.cursor = drag ? 'grabbing' : part?.drag ? 'grab' : part ? 'pointer' : '';
    const showTip = part && event && event.pointerType === 'mouse' && !drag;
    tooltip.hidden = !showTip;
    if (showTip && event) {
      tooltip.textContent = options.translate(part.labelKey);
      const rect = canvas.getBoundingClientRect();
      tooltip.style.left = `${event.clientX - rect.left + 14}px`;
      tooltip.style.top = `${event.clientY - rect.top + 14}px`;
    }
    if (part === hovered) return;
    hovered = part;
    retint();
  }

  function select(part: Part | null): void {
    if (part === selected) return;
    selected = part;
    options.onSelect?.(part);
    retint();
  }

  const onPointerDown = (event: PointerEvent) => {
    if (drag || !event.isPrimary) return;
    const found = partAt(event);
    if (!found || (!found.part.drag && !found.part.click)) return;
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    drag = {
      part: found.part,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    found.part.drag?.start(raycaster.ray, found.point);
    select(found.part);
    setHovered(found.part, event);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (drag && event.pointerId === drag.pointerId) {
      drag.moved ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > CLICK_SLOP_PX;
      if (!drag.moved || !drag.part.drag) return;
      partAt(event); // updates the raycaster's ray
      drag.part.drag.move(raycaster.ray);
      options.onChange();
      return;
    }
    if (!drag) setHovered(partAt(event)?.part ?? null, event);
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { part, moved } = drag;
    drag = null;
    controls.enabled = true;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    part.drag?.end?.();
    if (!moved) part.click?.();
    setHovered(partAt(event)?.part ?? null, event);
    options.onChange();
  };

  const onWheel = (event: WheelEvent) => {
    const part = partAt(event)?.part;
    if (!part?.step) return;
    event.preventDefault();
    event.stopImmediatePropagation(); // keep OrbitControls from zooming
    part.step(event.deltaY < 0 ? 1 : -1, event.shiftKey ? 'coarse' : 'fine');
    options.onChange();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!direction || !selected?.step) return;
    event.preventDefault();
    const size: StepSize = event.ctrlKey ? 'veryCoarse' : event.shiftKey ? 'coarse' : 'fine';
    selected.step(direction as 1 | -1, size);
    options.onChange();
  };

  const onLeave = () => {
    if (!drag) setHovered(null);
  };

  // Capture phase: runs before OrbitControls' listeners on the same canvas.
  canvas.addEventListener('pointerdown', onPointerDown, { capture: true });
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('wheel', onWheel, { capture: true, passive: false });
  canvas.addEventListener('keydown', onKeyDown);

  return {
    get parts(): readonly Part[] {
      return parts;
    },
    get selected(): Part | null {
      return selected;
    },
    register(part: Part): void {
      part.targets.forEach((target) => (target.userData.partId = part.id));
      parts.push(part);
    },
    setHighlight(objects: Object3D[]): void {
      highlighted = objects;
      retint();
    },
    unregister(id: string): void {
      const index = parts.findIndex((p) => p.id === id);
      if (index < 0) return;
      if (hovered === parts[index]) hovered = null;
      if (selected === parts[index]) selected = null;
      parts.splice(index, 1);
      retint();
    },
    select(id: string | null): void {
      select(parts.find((p) => p.id === id) ?? null);
    },
    /** For the −/+ buttons and keyboard handling outside the canvas. */
    step(id: string, direction: 1 | -1, size: StepSize): void {
      parts.find((p) => p.id === id)?.step?.(direction, size);
      options.onChange();
    },
    /** Remove every part (tool switch). */
    clear(): void {
      hovered = selected = null;
      highlighted = [];
      retint();
      parts.length = 0;
    },
    dispose(): void {
      this.clear();
      canvas.removeEventListener('pointerdown', onPointerDown, { capture: true });
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('wheel', onWheel, { capture: true });
      canvas.removeEventListener('keydown', onKeyDown);
      tooltip.remove();
    },
  };
}

export type InteractionSystem = ReturnType<typeof createInteraction>;
