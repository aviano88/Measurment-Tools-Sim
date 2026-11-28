import { type AppConfig, loadToolConfig, type StandardsConfig } from '../app/config';
import { createEventBus } from '../app/events';
import type { ToolMode } from '../app/router';
import type { Settings } from '../app/storage';
import type { ConfigIssue } from '../app/validate';
import { createRng } from '../core/rng/rng';
import type { ToolId } from '../core/tool-ids';
import { registerStrings, t, tk } from '../i18n/id';
import type { StepSize } from '../scene/interaction';
import { QUALITY, type QualityTier, SAMPLE_SECONDS, tierAfterSample } from '../scene/quality';
import { createStage, type Stage } from '../scene/stage';
import type { ToolEvents, ToolInstance, ToolModule } from '../tools/types';
import { h } from '../ui/dom';
import { startExam } from './exam';
import { createHighlighter, type Highlighter } from './highlight';
import { startLearn } from './learn';
import { startPractice } from './practice';
import type { ModeContext, ModeController, ProgressApi } from './types';

export interface SessionDom {
  container: HTMLElement;
  toolbar: HTMLElement;
  status: HTMLElement;
  toast: HTMLElement;
  parts: HTMLElement;
  left: HTMLElement;
  right: HTMLElement;
  variant: HTMLElement;
  issues: HTMLElement;
}

export interface SessionProps {
  toolId: ToolId;
  module: ToolModule;
  mode: ToolMode;
  tier: QualityTier;
  settings: Settings;
  app: AppConfig;
  standards: StandardsConfig;
  debug: boolean;
  progress: ProgressApi;
  onDetectedQuality(tier: QualityTier): void;
  dom: SessionDom;
}

const HOLD_DELAY_MS = 400;
const HOLD_REPEAT_MS = 80;
const TOAST_MS = 2500;
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Runtime of a tool screen, loaded lazily with three.js: stage, tool instance, toolbar, parts
 * panel, variant choice, toasts and the active mode controller (SPEC §6, §8, §18.1).
 */
export async function createSession(props: SessionProps) {
  const { dom, module, settings } = props;
  registerStrings(module.strings.namespace, module.strings.values);
  const loaded = await loadToolConfig(props.toolId, module.defaultConfig);
  const config = loaded.value;
  showIssues(dom.issues, loaded.issues);
  const reduceMotion = settings.reduceMotion || prefersReducedMotion();

  let mode = props.mode;
  let variantId = String(config.defaultVariant ?? '');
  let stage: Stage | null = null;
  let tool: ToolInstance | null = null;
  let highlighter: Highlighter | null = null;
  let controller: ModeController | null = null;
  let events = createEventBus<ToolEvents>();
  let disposed = false;
  let toastTimer = 0;

  // ---- parts panel: list + −/+ with press-and-hold (touch) and arrow keys (keyboard)
  const partList = h('div', { class: 'part-list' });
  const minus = h(
    'button',
    { type: 'button', class: 'step-button', 'aria-label': t('scene.stepDown') },
    ['−'],
  );
  const plus = h(
    'button',
    { type: 'button', class: 'step-button', 'aria-label': t('scene.stepUp') },
    ['+'],
  );
  dom.parts.replaceChildren(
    h('h2', {}, [t('scene.partsHeading')]),
    partList,
    h('div', { class: 'step-buttons' }, [minus, plus]),
    h('p', { class: 'hint' }, [t('scene.partsHint')]),
  );
  const step = (direction: 1 | -1, size: StepSize) => {
    const selected = stage?.interaction.selected;
    if (selected) stage?.interaction.step(selected.id, direction, size);
  };
  for (const [button, direction] of [
    [minus, -1],
    [plus, 1],
  ] as const) {
    let timer = 0;
    const stop = () => window.clearTimeout(timer);
    const repeat = () => {
      step(direction, 'fine');
      timer = window.setTimeout(repeat, HOLD_REPEAT_MS);
    };
    button.addEventListener('pointerdown', () => {
      step(direction, 'fine');
      timer = window.setTimeout(repeat, HOLD_DELAY_MS);
    });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel'])
      button.addEventListener(type, stop);
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      step(direction, 'fine');
    });
  }
  dom.parts.addEventListener('keydown', (event) => {
    const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    step(direction as 1 | -1, event.ctrlKey ? 'veryCoarse' : event.shiftKey ? 'coarse' : 'fine');
  });

  function renderParts(): void {
    const selected = stage?.interaction.selected;
    partList.replaceChildren(
      ...(stage?.interaction.parts ?? []).map((part) => {
        const button = h('button', { type: 'button', 'aria-pressed': String(part === selected) }, [
          tk(part.labelKey),
        ]);
        button.addEventListener('click', () => stage?.interaction.select(part.id));
        return button;
      }),
    );
    minus.disabled = plus.disabled = !selected?.step;
  }

  // ---- toolbar
  const loupeButton = h('button', { type: 'button', 'aria-pressed': 'false' }, [t('scene.loupe')]);
  const zoomButton = h('button', { type: 'button' }, [t('scene.magnification', { value: 4 })]);
  const loupeAllowed = () => mode !== 'ujian' || props.app.exam.loupeAllowed;
  function setLoupe(on: boolean): void {
    if (!stage) return;
    stage.loupe.state.enabled = on && loupeAllowed();
    loupeButton.setAttribute('aria-pressed', String(stage.loupe.state.enabled));
    stage.requestRender();
  }
  loupeButton.addEventListener('click', () => setLoupe(!stage?.loupe.state.enabled));
  zoomButton.addEventListener('click', () => {
    if (!stage) return;
    stage.loupe.state.magnification = stage.loupe.state.magnification === 4 ? 8 : 4;
    zoomButton.textContent = t('scene.magnification', { value: stage.loupe.state.magnification });
    stage.requestRender();
  });
  const onKey = (event: KeyboardEvent) => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) return;
    if (event.key === 'l' || event.key === 'L') setLoupe(!stage?.loupe.state.enabled);
  };
  document.addEventListener('keydown', onKey);

  function goToPreset(id: string): void {
    const preset = tool?.getCameraPresets().find((p) => p.id === id);
    if (preset) stage?.cameraRig.goTo(preset);
    stage?.requestRender();
  }

  function renderToolbar(): void {
    const presets = (tool?.getCameraPresets() ?? []).map((preset) => {
      const button = h('button', { type: 'button' }, [tk(preset.labelKey)]);
      button.addEventListener('click', () => goToPreset(preset.id));
      return button;
    });
    const reset = h('button', { type: 'button' }, [t('scene.reset')]);
    reset.addEventListener('click', () => {
      tool?.reset();
      goToPreset(tool?.getCameraPresets()[0]?.id ?? '');
    });
    const loupe = loupeAllowed() ? [loupeButton, zoomButton] : [];
    dom.toolbar.replaceChildren(...presets, ...loupe, reset);
  }

  // ---- variant choice (not during an exam: the exam fixes it)
  function renderVariant(): void {
    const variants = tool?.variants ?? [];
    if (variants.length < 2 || mode === 'ujian') {
      dom.variant.replaceChildren();
      return;
    }
    const select = h(
      'select',
      { id: 'tool-variant' },
      variants.map((v) =>
        h('option', { value: v.id, selected: v.id === variantId }, [tk(v.labelKey)]),
      ),
    );
    select.addEventListener('change', () => {
      variantId = select.value;
      tool?.setVariant(variantId);
      startMode();
    });
    dom.variant.replaceChildren(h('label', { for: 'tool-variant' }, [t('tool.variant')]), select);
  }

  function showToast(key: string): void {
    dom.toast.textContent = tk(key);
    dom.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (dom.toast.hidden = true), TOAST_MS);
  }

  function startMode(): void {
    controller?.dispose();
    controller = null;
    if (!stage || !tool || !highlighter) return;
    const ctx: ModeContext = {
      toolId: props.toolId,
      module,
      tool,
      stage,
      events,
      app: props.app,
      settings,
      questionContext: (contactAssist) => ({ config, app: props.app, variantId, contactAssist }),
      left: dom.left,
      right: dom.right,
      progress: props.progress,
      highlight: highlighter,
      goToPreset,
      setLoupe,
    };
    setLoupe(false);
    renderToolbar();
    renderVariant();
    controller =
      mode === 'belajar'
        ? startLearn(ctx)
        : mode === 'latihan'
          ? startPractice(ctx)
          : startExam(ctx);
  }

  /** Creates the tool on the stage (also used by the debug remount test). */
  function mountTool(current: Stage): void {
    tool = module.factory.create({
      scene: current.scene,
      cameraRig: current.cameraRig,
      interaction: current.interaction,
      materials: current.materials,
      glyphs: current.glyphs,
      sound: current.sound,
      quality: current.quality,
      config,
      standards: props.standards,
      rng: createRng(Date.now() >>> 0),
      events,
      requestRender: current.requestRender,
    });
    tool.setVariant(variantId);
    current.mount(tool);
    highlighter = createHighlighter(
      current,
      tool,
      (key) => tk(`${module.strings.namespace}.part.${key}`),
      reduceMotion,
    );
  }

  function build(tier: QualityTier): void {
    controller?.dispose();
    controller = null;
    stage?.dispose();
    events.clear();
    events = createEventBus<ToolEvents>();
    const current = createStage({
      container: dom.container,
      quality: QUALITY[tier],
      reduceMotion,
      sound: { enabled: settings.soundOn, volume: settings.volume },
      translate: (key) => tk(key),
      debug: props.debug,
      onContextLost: () => {
        dom.status.hidden = false;
        dom.status.textContent = t('scene.contextLost');
      },
      onContextRestored: () => build(tier),
      onSelect: renderParts,
    });
    stage = current;
    if (props.debug) Object.assign(window, { __stage: current }); // for devtools inspection
    current.loupe.state.placement = settings.loupePlacement;
    current.loupe.state.view = settings.loupeView;
    current.cameraRig.setLimits({
      minDistance: 20,
      maxDistance: 1500,
      maxPolarAngle: Math.PI / 2 + 0.2,
    });
    mountTool(current);
    events.on('ui:toast', (payload) => showToast(String(payload?.key ?? '')));
    const first = tool?.getCameraPresets()[0];
    if (first) current.cameraRig.jumpTo(first);
    renderParts();
    dom.status.hidden = true;
    startMode();
    if (settings.quality === 'auto' && !settings.detectedQuality) void sample(current, tier);
  }

  async function sample(current: Stage, tier: QualityTier): Promise<void> {
    const fps = await current.sampleFps(SAMPLE_SECONDS);
    // Background tabs throttle frames; only trust a sample taken while visible.
    if (disposed || stage !== current || document.visibilityState !== 'visible') return;
    const detected = tierAfterSample(tier, fps);
    props.onDetectedQuality(detected);
    if (detected !== tier) build(detected);
  }

  build(props.tier);
  if (props.debug) {
    addMemoryTest(
      dom.parts,
      () => stage,
      () => {
        if (!stage) return;
        controller?.dispose();
        controller = null;
        stage.unmount();
        mountTool(stage);
      },
      startMode,
    );
  }

  return {
    setMode(next: ToolMode): void {
      mode = next;
      startMode();
    },
    dispose(): void {
      disposed = true;
      window.clearTimeout(toastTimer);
      document.removeEventListener('keydown', onKey);
      controller?.dispose();
      stage?.dispose();
      stage = null;
    },
  };
}

/** ?debug=1: remount the tool 20× and compare GPU memory (SPEC §6.11). */
function addMemoryTest(
  parent: HTMLElement,
  stage: () => Stage | null,
  remount: () => void,
  done: () => void,
): void {
  const out = h('p', { class: 'hint', 'aria-live': 'polite' });
  const button = h('button', { type: 'button' }, [t('scene.memoryTest')]);
  button.addEventListener('click', async () => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await frame();
    const before = { ...(stage()?.renderer.info.memory ?? { geometries: 0, textures: 0 }) };
    for (let i = 0; i < 20; i++) {
      remount();
      await frame();
    }
    const after = stage()?.renderer.info.memory ?? { geometries: 0, textures: 0 };
    done();
    out.textContent = t('scene.memoryResult', {
      g0: before.geometries,
      g1: after.geometries,
      t0: before.textures,
      t1: after.textures,
    });
  });
  parent.append(button, out);
}

function showIssues(element: HTMLElement, issues: ConfigIssue[]): void {
  element.hidden = issues.length === 0;
  element.replaceChildren(
    h('p', {}, [t('config.heading')]),
    h(
      'ul',
      {},
      issues.map((issue) =>
        h('li', {}, [tk(`config.${issue.kind}`, { ...issue, expected: issue.expected ?? '' })]),
      ),
    ),
  );
}
