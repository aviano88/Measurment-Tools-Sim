import { type Group, Vector3 } from 'three';
import { CALIPER_RULES } from '../../core/check/rules/jangka-sorong';
import { dec, formatDec, toNumber } from '../../core/decimal/dec';
import {
  type CaliperContext,
  type CaliperObjectId,
  type CaliperScenario,
  generateCaliperQuestion,
  type Measurement,
} from '../../core/questions/jangka-sorong';
import type { Scenario } from '../../core/questions/types';
import { leastCount, readingBreakdown } from '../../core/scales/vernier';
import { disposeObject } from '../../scene/dispose';
import { axisDrag, type DragHandler, rotationDrag, type StepSize } from '../../scene/interaction';
import { jangkaSorong as strings } from '../../i18n/id/jangka-sorong';
import type { Observation, ToolContext, ToolInstance, ToolModule } from '../types';
import { constrainGap } from './constraints';
import { type CaliperLog, caliperLog, LEARN_SCRIPT } from './learn-script';
import { BASELINE, createCaliperModel, PLATE } from './model';
import { createObject, restPosition } from './objects';
import { type CaliperConfig, DEFAULT_CONFIG, toOptions, variantOf } from './options';

/** Height of the caliper above the bench: it is held, objects rest on the bench until placed. */
const HEIGHT = 110;
const ORIGIN = new Vector3(-85, HEIGHT, 0);
const STEP: Record<StepSize, number> = { fine: 0.01, coarse: 0.1, veryCoarse: 1 };
const ROLLER_MM_PER_RAD = 1; // fine control: one radian of the thumb roller moves 1 mm
const TOAST_GAP_MS = 1500;

const empty = (): CaliperScenario => ({
  kind: 'caliper',
  object: null,
  objectPlaced: false,
  zeroError: dec('0'),
  gap: dec('20'),
  locked: false,
  contactAssist: true,
});

function create(ctx: ToolContext): ToolInstance {
  const config = ctx.config as CaliperConfig;
  let variant = variantOf(config, config.defaultVariant);
  const model = createCaliperModel(ctx.materials, ctx.glyphs, variant);
  model.root.position.copy(ORIGIN);
  ctx.scene.add(model.root);
  model.root.updateMatrixWorld(true);

  let scenario = empty();
  let gap = 20;
  let zeroError = 0;
  let locked = false;
  let placed = false;
  let contact = false;
  let zeroChecked = false;
  let objectGroup: Group | null = null;
  let rest = new Vector3();
  let lastToast = 0;

  const emit = (type: string, payload?: Record<string, unknown>) => ctx.events.emit(type, payload);
  const toast = (key: string) => {
    if (performance.now() - lastToast < TOAST_GAP_MS) return;
    lastToast = performance.now();
    emit('ui:toast', { key });
  };
  const position = () => dec((gap + zeroError).toFixed(4));
  const breakdown = () => readingBreakdown(variant, position());

  function refresh(): void {
    model.setPosition(gap, zeroError);
    const b = breakdown();
    model.setMarkers(toNumber(b.main), b.index);
    ctx.requestRender();
    emit('change');
  }

  const contactTarget = () =>
    placed && scenario.object
      ? { measurement: scenario.object.measurement, value: toNumber(scenario.object.value) }
      : null;

  function setGap(target: number, silent = false): void {
    if (locked && !silent) {
      toast('js.toast.locked');
      return;
    }
    const assist = scenario.contactAssist ? config.contactAssistMm : 0;
    const result = constrainGap(target, contactTarget(), config.rangeMm, silent ? 0 : assist);
    const wasContact = contact;
    gap = result.gap;
    contact = result.contact;
    if (contact && !wasContact && !silent) {
      ctx.sound.play('contact');
      emit('jaw:contact');
      if (!placed) {
        zeroChecked = true;
        emit('jaw:closed');
      }
    }
    refresh();
  }

  function setLocked(next: boolean): void {
    locked = next;
    model.lock.rotation.y = locked ? Math.PI / 2 : 0;
  }

  /** Move the object into the jaws (or back to the bench), opening the jaws if needed. */
  function setPlaced(next: boolean): void {
    const object = scenario.object;
    if (!object || !objectGroup) return;
    if (locked) {
      toast('js.toast.locked');
      return;
    }
    placed = next;
    objectGroup.position.copy(placed ? new Vector3() : rest);
    const value = toNumber(object.value);
    let target = gap;
    if (placed) {
      if (['outside', 'flats', 'thread'].includes(object.measurement))
        target = Math.max(gap, value + 10);
      else if (object.measurement === 'inside') target = Math.min(gap, Math.max(0, value - 5));
      else target = Math.min(gap, 0);
    }
    contact = false;
    setGap(target, true);
    toast(placed ? 'js.toast.placed' : 'js.toast.removed');
    emit('object:placed', { placed });
  }

  function applyScenario(next: CaliperScenario): void {
    scenario = next;
    if (objectGroup) {
      ctx.interaction.unregister('object');
      disposeObject(objectGroup);
      objectGroup = null;
    }
    const object = next.object;
    if (object) {
      objectGroup = createObject(object, ctx.materials);
      rest = restPosition(objectGroup, -HEIGHT); // before parenting: local = world here
      model.root.add(objectGroup);
      ctx.interaction.register({
        id: 'object',
        labelKey: 'js.part.object',
        targets: [objectGroup],
        click: () => setPlaced(!placed),
      });
    }
    zeroError = toNumber(next.zeroError);
    zeroChecked = false;
    contact = false;
    setLocked(false);
    placed = Boolean(object && (next.objectPlaced || next.solved));
    objectGroup?.position.copy(placed ? new Vector3() : rest);
    const target = next.solved && object ? toNumber(object.value) : toNumber(next.gap);
    setGap(target, true);
    contact = constrainGap(gap, contactTarget(), config.rangeMm, 0).contact;
    setLocked(next.locked);
    refresh();
  }

  // Parts: slider (drag along the beam), thumb roller (fine), lock (click), object (click).
  const axisOrigin = model.root.localToWorld(new Vector3(0, BASELINE, PLATE));
  const step = (direction: 1 | -1, size: StepSize) => setGap(gap + direction * STEP[size]);
  ctx.interaction.register({
    id: 'slider',
    labelKey: 'js.part.slider',
    targets: model.sliderParts,
    drag: axisDrag({
      origin: axisOrigin,
      direction: new Vector3(1, 0, 0),
      get: () => gap,
      set: (g) => setGap(g),
    }),
    step,
  });
  let rollerDrag: DragHandler | null = null;
  ctx.interaction.register({
    id: 'roller',
    labelKey: 'js.part.roller',
    targets: [model.roller],
    drag: {
      start(ray, hit) {
        rollerDrag = rotationDrag({
          pivot: model.roller.getWorldPosition(new Vector3()),
          axis: new Vector3(0, 0, 1),
          get: () => gap / ROLLER_MM_PER_RAD,
          set: (angle) => setGap(angle * ROLLER_MM_PER_RAD),
        });
        rollerDrag.start(ray, hit);
      },
      move: (ray) => rollerDrag?.move(ray),
    },
    step,
  });
  ctx.interaction.register({
    id: 'lock',
    labelKey: 'js.part.lock',
    targets: [model.lock],
    click: () => {
      setLocked(!locked);
      ctx.sound.play('lock');
      emit('lock:on', { locked });
      refresh();
    },
  });

  function observation(): Observation {
    const b = breakdown();
    const log: CaliperLog = {
      variantId: variant.id,
      n: variant.n,
      k: variant.k,
      lc: leastCount(variant),
      spacing: model.spacing,
      reading: b.total,
      main: b.main,
      index: b.index,
      gap,
      contact,
      locked,
      placed,
      zeroChecked,
      zeroError: dec(zeroError.toFixed(4)),
    };
    return {
      trueValue: scenario.object?.value,
      displayed: [formatDec(b.total)],
      procedureLog: log as unknown as Record<string, unknown>,
    };
  }

  const world = (x: number, y: number, z: number) => model.root.localToWorld(new Vector3(x, y, z));
  applyScenario(empty());

  return {
    variants: config.variants.map((v) => ({ id: v.id, labelKey: `js.variant.${v.id}` })),
    setVariant(id) {
      variant = variantOf(config, id);
      model.setVariant(variant);
      refresh();
    },
    setScenario: (next) => applyScenario(next as CaliperScenario),
    getObservation: observation,
    getCameraPresets() {
      const window = world(gap + zeroError + 15, BASELINE, PLATE);
      return [
        {
          id: 'front',
          labelKey: 'js.preset.front',
          target: world(85, -12, 0),
          position: world(85, 8, 330),
        },
        {
          id: 'scale',
          labelKey: 'js.preset.scale',
          target: window,
          position: window.clone().add(new Vector3(0, 0, 120)),
        },
        {
          id: 'jaws',
          labelKey: 'js.preset.jaws',
          target: world(gap / 2, -18, 0),
          position: world(gap / 2 - 30, 10, 170),
        },
        {
          id: 'depth',
          labelKey: 'js.preset.depth',
          target: world(200 + gap / 2, 0, 0),
          position: world(200 + gap / 2 + 40, 30, 160),
        },
      ];
    },
    getHighlightTargets: () => ({
      ...model.targets,
      ...(objectGroup ? { object: objectGroup } : {}),
    }),
    getLoupeTarget: () => ({
      // Centre the magnifier where the aligned vernier line meets the main scale.
      position: world(gap + zeroError + breakdown().index * model.spacing, BASELINE, PLATE),
      normal: new Vector3(0, 0, 1),
      up: new Vector3(0, 1, 0),
    }),
    reset: () => applyScenario(scenario),
    update: () => false,
    dispose() {
      ctx.interaction.unregister('object');
      disposeObject(model.root);
    },
  };
}

const FREE: [string, CaliperObjectId, Measurement][] = [
  ['blok', 'blok', 'outside'],
  ['poros', 'poros', 'outside'],
  ['pipaOd', 'pipa', 'outside'],
  ['pipaId', 'pipa', 'inside'],
  ['cincin', 'cincin', 'inside'],
  ['blokLubang', 'blok-lubang', 'depth'],
  ['bautFlats', 'baut', 'flats'],
  ['bautThread', 'baut', 'thread'],
];

export const toolModule: ToolModule = {
  factory: { create },
  defaultConfig: DEFAULT_CONFIG,
  strings: { namespace: 'js', values: strings },
  rules: CALIPER_RULES,
  learnScript: LEARN_SCRIPT,
  units: ['mm', 'cm', 'm'],
  generateQuestion: (seed, c) =>
    generateCaliperQuestion(
      seed,
      toOptions(c.config as CaliperConfig, c.app, c.variantId, c.contactAssist),
    ),
  observe: (_question, observation) => {
    const log = caliperLog(observation);
    return { observedReading: log.reading, contact: log.contact };
  },
  procedure: (question, observation, exam) => {
    const context = question.answerSpec.diagnosisContext as unknown as CaliperContext;
    if (!exam || !context.zeroCheckRequired) return undefined;
    const passed = caliperLog(observation).zeroChecked;
    return {
      passed,
      messageKey: passed ? 'js.procedure.zeroChecked' : 'js.procedure.zeroNotChecked',
    };
  },
  freeObjects: FREE.map(([key, id, measurement]) => ({
    id: key,
    labelKey: `js.object.${key}`,
    scenario: (seed, c): Scenario => {
      const options = toOptions(c.config as CaliperConfig, c.app, c.variantId, true, 'measure', [
        id,
        measurement,
      ]);
      const question = generateCaliperQuestion(seed, options);
      return { ...(question.scenario as CaliperScenario), zeroError: dec('0') };
    },
  })),
};
