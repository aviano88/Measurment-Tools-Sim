import type { StandardsConfig } from '../app/config';
import { createEventBus } from '../app/events';
import type { Settings } from '../app/storage';
import { createRng } from '../core/rng/rng';
import { type MessageKey, t } from '../i18n/id';
import type { StepSize } from '../scene/interaction';
import {
  QUALITY,
  type QualityTier,
  SAMPLE_SECONDS,
  startTier,
  tierAfterSample,
} from '../scene/quality';
import type { Stage } from '../scene/stage';
import { hasWebGL2 } from '../scene/webgl';
import type { ToolEvents, ToolFactory, ToolInstance } from '../tools/types';
import { h } from './dom';

export interface ToolScreenProps {
  title: string;
  intro?: string;
  load(): Promise<ToolFactory>;
  settings: Settings;
  standards: StandardsConfig;
  debug: boolean;
  onDetectedQuality(tier: QualityTier): void;
}

const tr = (key: string, params?: Record<string, string | number>) => t(key as MessageKey, params);
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOLD_DELAY_MS = 400;
const HOLD_REPEAT_MS = 80;

/**
 * Tool screen shell (SPEC §18.1): 3D canvas with a toolbar over it and a parts panel for touch
 * and keyboard. three.js and the tool load lazily, so the home screen never pays for them.
 */
export function renderToolScreen(props: ToolScreenProps): { node: Node; dispose(): void } {
  const status = h('p', { class: 'stage-status', role: 'status' }, [tr('scene.loading')]);
  const container = h('div', { class: 'stage' });
  const toolbar = h('div', {
    class: 'stage-toolbar',
    role: 'toolbar',
    'aria-label': tr('scene.toolbar'),
  });
  const partList = h('div', { class: 'part-list' });
  const minus = h(
    'button',
    { type: 'button', class: 'step-button', 'aria-label': tr('scene.stepDown') },
    ['−'],
  );
  const plus = h(
    'button',
    { type: 'button', class: 'step-button', 'aria-label': tr('scene.stepUp') },
    ['+'],
  );
  const debugOut = h('p', { class: 'hint', 'aria-live': 'polite' });
  const panel = h('aside', { class: 'parts-panel panel' }, [
    h('h2', {}, [tr('scene.partsHeading')]),
    partList,
    h('div', { class: 'step-buttons' }, [minus, plus]),
    h('p', { class: 'hint' }, [tr('scene.partsHint')]),
    props.debug && debugOut,
  ]);
  const node = h('section', { class: 'tool-screen' }, [
    h('h1', { tabindex: '-1' }, [props.title]),
    props.intro && h('p', { class: 'hint' }, [props.intro]),
    h('div', { class: 'tool-layout' }, [
      panel,
      h('div', { class: 'stage-wrap' }, [container, toolbar, status]),
    ]),
  ]);

  let stage: Stage | null = null;
  let instance: ToolInstance | null = null;
  let factory: ToolFactory | null = null;
  let disposed = false;

  function renderParts(): void {
    const selected = stage?.interaction.selected;
    partList.replaceChildren(
      ...(stage?.interaction.parts ?? []).map((part) => {
        const button = h('button', { type: 'button', 'aria-pressed': String(part === selected) }, [
          tr(part.labelKey),
        ]);
        button.addEventListener('click', () => stage?.interaction.select(part.id));
        return button;
      }),
    );
    const canStep = Boolean(selected?.step);
    minus.disabled = plus.disabled = !canStep;
  }

  function step(direction: 1 | -1, size: StepSize): void {
    const selected = stage?.interaction.selected;
    if (selected) stage?.interaction.step(selected.id, direction, size);
  }

  // Press-and-hold repeat for touch (SPEC §9.3).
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
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        step(direction, 'fine');
      }
    });
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === 'l' || event.key === 'L') {
      toggleLoupe();
      return;
    }
    // Arrow keys from the parts panel move the selected part (the canvas handles its own).
    const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (direction && panel.contains(event.target as Node)) {
      event.preventDefault();
      step(direction as 1 | -1, event.ctrlKey ? 'veryCoarse' : event.shiftKey ? 'coarse' : 'fine');
    }
  };
  node.addEventListener('keydown', onKeyDown);

  const loupeButton = h('button', { type: 'button', 'aria-pressed': 'false' }, [tr('scene.loupe')]);
  const zoomButton = h('button', { type: 'button' }, [tr('scene.magnification', { value: 4 })]);
  function toggleLoupe(): void {
    if (!stage) return;
    stage.loupe.state.enabled = !stage.loupe.state.enabled;
    loupeButton.setAttribute('aria-pressed', String(stage.loupe.state.enabled));
    stage.requestRender();
  }
  loupeButton.addEventListener('click', toggleLoupe);
  zoomButton.addEventListener('click', () => {
    if (!stage) return;
    stage.loupe.state.magnification = stage.loupe.state.magnification === 4 ? 8 : 4;
    zoomButton.textContent = tr('scene.magnification', { value: stage.loupe.state.magnification });
    stage.requestRender();
  });

  function renderToolbar(): void {
    const presets = instance?.getCameraPresets() ?? [];
    const presetButtons = presets.map((preset) => {
      const button = h('button', { type: 'button' }, [tr(preset.labelKey)]);
      // Ask again on click: presets may follow the tool (e.g. the slider).
      button.addEventListener('click', () => {
        const fresh = instance?.getCameraPresets().find((p) => p.id === preset.id);
        if (fresh) stage?.cameraRig.goTo(fresh);
        stage?.requestRender();
      });
      return button;
    });
    const reset = h('button', { type: 'button' }, [tr('scene.reset')]);
    reset.addEventListener('click', () => {
      instance?.reset();
      const first = instance?.getCameraPresets()[0];
      if (first) stage?.cameraRig.goTo(first);
      stage?.requestRender();
    });
    toolbar.replaceChildren(...presetButtons, loupeButton, zoomButton, reset);
  }

  function createInstance(current: Stage): ToolInstance {
    if (!factory) throw new Error('Tool not loaded');
    return factory.create({
      scene: current.scene,
      cameraRig: current.cameraRig,
      interaction: current.interaction,
      materials: current.materials,
      glyphs: current.glyphs,
      sound: current.sound,
      quality: current.quality,
      config: {},
      standards: props.standards,
      rng: createRng(Date.now() >>> 0),
      events: createEventBus<ToolEvents>(),
      requestRender: current.requestRender,
    });
  }

  async function build(tier: QualityTier): Promise<void> {
    stage?.dispose();
    const { createStage } = await import('../scene/stage');
    if (disposed) return;
    const { settings } = props;
    const current = createStage({
      container,
      quality: QUALITY[tier],
      reduceMotion: settings.reduceMotion || prefersReducedMotion(),
      sound: { enabled: settings.soundOn, volume: settings.volume },
      translate: (key) => tr(key),
      debug: props.debug,
      onContextLost: () => {
        status.hidden = false;
        status.textContent = tr('scene.contextLost');
      },
      onContextRestored: () => void build(tier),
      onSelect: renderParts,
    });
    stage = current;
    if (props.debug) Object.assign(window, { __stage: current }); // for devtools inspection
    current.loupe.state.placement = settings.loupePlacement;
    current.loupe.state.view = settings.loupeView;
    current.cameraRig.setLimits({
      minDistance: 20,
      maxDistance: 1500,
      maxPolarAngle: Math.PI / 2 - 0.05,
    });
    instance = createInstance(current);
    current.mount(instance);
    const first = instance.getCameraPresets()[0];
    if (first) current.cameraRig.jumpTo(first);
    renderParts();
    renderToolbar();
    status.hidden = true;

    if (settings.quality === 'auto' && !settings.detectedQuality) {
      const fps = await current.sampleFps(SAMPLE_SECONDS);
      // Background tabs throttle frames; only trust a sample taken while visible.
      if (disposed || stage !== current || document.visibilityState !== 'visible') return;
      const detected = tierAfterSample(tier, fps);
      props.onDetectedQuality(detected);
      if (detected !== tier) await build(detected);
    }
  }

  async function memoryTest(): Promise<void> {
    if (!stage) return;
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const current = stage;
    await frame();
    const before = { ...current.renderer.info.memory };
    for (let i = 0; i < 20; i++) {
      current.unmount();
      instance = createInstance(current);
      current.mount(instance);
      await frame();
    }
    const after = current.renderer.info.memory;
    renderParts();
    debugOut.textContent = tr('scene.memoryResult', {
      g0: before.geometries,
      g1: after.geometries,
      t0: before.textures,
      t1: after.textures,
    });
  }
  if (props.debug) {
    const button = h('button', { type: 'button' }, [tr('scene.memoryTest')]);
    button.addEventListener('click', () => void memoryTest());
    panel.append(button);
  }

  if (!hasWebGL2()) {
    status.textContent = tr('scene.noWebgl');
  } else {
    const settings = props.settings;
    const tier =
      settings.quality !== 'auto'
        ? settings.quality
        : settings.detectedQuality || startTier(window.matchMedia('(pointer: coarse)').matches);
    props
      .load()
      .then((loaded) => {
        factory = loaded;
        return build(tier);
      })
      .catch((error: unknown) => {
        console.error(error);
        status.hidden = false;
        status.textContent = tr('scene.loadFailed');
      });
  }

  return {
    node,
    dispose(): void {
      disposed = true;
      node.removeEventListener('keydown', onKeyDown);
      stage?.dispose();
      stage = null;
    },
  };
}
