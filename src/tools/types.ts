import type { Object3D, Scene } from 'three';
import type { AppConfig, StandardsConfig } from '../app/config';
import type { EventBus } from '../app/events';
import type { Criterion, DiagnosisRule } from '../core/check/types';
import type { Dec } from '../core/decimal/dec';
import type { Question, Scenario } from '../core/questions/types';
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
  /** Dynamic import → separate chunk (returns the whole module, docs/DECISIONS.md). */
  load(): Promise<ToolModule>;
}

/** What question generation needs besides the seed. */
export interface QuestionContext {
  /** Validated public/config/tools/<id>.json. */
  config: Record<string, unknown>;
  app: AppConfig;
  variantId: string;
  contactAssist: boolean;
}

/** A Learn-mode step (SPEC §8.1); text lives in the tool's i18n namespace. */
export interface LearnStep {
  id: string;
  textKey: string;
  params?(observation: Observation): Record<string, string>;
  cameraPreset?: string;
  highlight?: string[];
  loupe?: boolean;
  /** Applied with ToolInstance.setScenario when the step starts. */
  scenario?: Scenario;
  /** Advance automatically on an event or when the observation satisfies a check. */
  waitFor?: { event: string } | { check(observation: Observation): boolean };
  allowSkip: boolean;
}

/** Everything a tool registers (SPEC §23: rules, generators and Learn script in index.ts). */
export interface ToolModule {
  factory: ToolFactory;
  /** Shipped config, also the fallback when public/config/tools/<id>.json is invalid. */
  defaultConfig: Record<string, unknown>;
  strings: { namespace: string; values: Record<string, unknown> };
  rules: DiagnosisRule[];
  learnScript: LearnStep[];
  generateQuestion(seed: number, context: QuestionContext): Question;
  /** Live data merged into diagnosisContext before checking (e.g. jaw contact). */
  observe?(question: Question, observation: Observation): Record<string, unknown>;
  /** Procedure criterion graded from the procedure log, when the tool grades one. */
  procedure?(question: Question, observation: Observation, exam: boolean): Criterion | undefined;
  /** Objects for free exploration in Belajar. */
  freeObjects?: {
    id: string;
    labelKey: string;
    scenario(seed: number, context: QuestionContext): Scenario;
  }[];
  /** Units offered in the answer dropdown. */
  units: string[];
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
