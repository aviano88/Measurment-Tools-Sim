import type { Object3D, Scene } from 'three';
import type { StandardsConfig } from '../app/config';
import type { EventBus } from '../app/events';
import type { Dec } from '../core/decimal/dec';
import type { Scenario } from '../core/questions/types';
import type { Rng } from '../core/rng/rng';
import type { ToolId } from '../core/tool-ids';
import type { CameraPreset, CameraRig } from '../scene/camera-rig';
import type { GlyphAtlas } from '../scene/glyph-atlas';
import type { InteractionSystem } from '../scene/interaction';
import type { LoupeTarget } from '../scene/loupe';
import type { MaterialLibrary } from '../scene/materials';
import type { QualitySettings } from '../scene/quality';
import type { SoundSystem } from '../scene/sound';

/** Tool module contract (SPEC §5.1). */

/** Domain events used by Learn scripts and procedure grading (SPEC §5.2). */
export type ToolEvents = Record<string, Record<string, unknown> | undefined>;

export interface ToolDefinition {
  id: ToolId;
  titleKey: string;
  /** Dynamic import → separate chunk. */
  load(): Promise<ToolFactory>;
}

export interface ToolFactory {
  create(ctx: ToolContext): ToolInstance;
}

export interface ToolContext {
  scene: Scene;
  cameraRig: CameraRig;
  interaction: InteractionSystem;
  materials: MaterialLibrary;
  glyphs: GlyphAtlas;
  sound: SoundSystem;
  quality: QualitySettings;
  /** From public/config/tools/<id>.json; typed per tool from Phase 3. */
  config: Record<string, unknown>;
  standards: StandardsConfig;
  rng: Rng;
  events: EventBus<ToolEvents>;
  requestRender(): void;
}

export interface VariantInfo {
  id: string;
  labelKey: string;
}

/** Ground truth for checking: true value, displayed value(s), procedure log. */
export interface Observation {
  trueValue?: Dec;
  displayed?: string[];
  procedureLog: Record<string, unknown>;
}

export interface ToolInstance {
  readonly variants: VariantInfo[];
  setVariant(variantId: string): void;
  setScenario(scenario: Scenario): void;
  getObservation(): Observation;
  /** The first preset is the initial view and "Reset". */
  getCameraPresets(): CameraPreset[];
  getHighlightTargets(): Record<string, Object3D>;
  /** Default loupe target, e.g. the vernier window (addition, docs/DECISIONS.md). */
  getLoupeTarget(): LoupeTarget | null;
  reset(): void;
  /** true = needs another frame (animation running). */
  update(dtSeconds: number): boolean;
  dispose(): void;
}
