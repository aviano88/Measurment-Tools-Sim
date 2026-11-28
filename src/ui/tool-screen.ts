import type { AppConfig, StandardsConfig } from '../app/config';
import { TOOL_MODES, type ToolMode } from '../app/router';
import type { Settings } from '../app/storage';
import { t, tk } from '../i18n/id';
import type { ProgressApi } from '../modes/types';
import { type QualityTier, startTier } from '../scene/quality';
import { hasWebGL2 } from '../scene/webgl';
import type { ToolDefinition } from '../tools/types';
import { h } from './dom';

export interface ToolScreenProps {
  definition: ToolDefinition;
  mode: ToolMode;
  settings: Settings;
  app: AppConfig;
  standards: StandardsConfig;
  debug: boolean;
  progress: ProgressApi;
  onDetectedQuality(tier: QualityTier): void;
}

export interface ToolScreen {
  node: Node;
  setMode(mode: ToolMode): void;
  dispose(): void;
}

/**
 * Tool screen shell (SPEC §18.1): header with mode tabs, mode panel and parts (left), 3D stage
 * with toolbar (centre), question and feedback (right). The 3D runtime and the tool load lazily,
 * so the home screen never downloads three.js.
 */
export function renderToolScreen(props: ToolScreenProps): ToolScreen {
  const { definition } = props;
  const tabs = h('nav', { class: 'mode-tabs', 'aria-label': t('modes.label') });
  const dom = {
    container: h('div', { class: 'stage' }),
    toolbar: h('div', {
      class: 'stage-toolbar',
      role: 'toolbar',
      'aria-label': t('scene.toolbar'),
    }),
    status: h('p', { class: 'stage-status', role: 'status' }, [t('scene.loading')]),
    toast: h('p', { class: 'stage-toast', role: 'status', hidden: true }),
    parts: h('div', { class: 'parts-panel' }),
    left: h('div', { class: 'mode-left' }),
    right: h('div', { class: 'mode-right' }),
    variant: h('div', { class: 'tool-variant' }),
    issues: h('div', { class: 'banner banner-warning', role: 'status', hidden: true }),
  };
  const node = h('section', { class: 'tool-screen' }, [
    h('div', { class: 'tool-header' }, [
      h('h1', { tabindex: '-1' }, [tk(definition.titleKey)]),
      tabs,
      dom.variant,
    ]),
    dom.issues,
    h('div', { class: 'tool-layout' }, [
      h('aside', { class: 'tool-left panel' }, [dom.left, dom.parts]),
      h('div', { class: 'stage-wrap' }, [dom.container, dom.toolbar, dom.status, dom.toast]),
      h('aside', { class: 'tool-right panel' }, [dom.right]),
    ]),
  ]);

  let mode = props.mode;
  function renderTabs(): void {
    tabs.replaceChildren(
      ...TOOL_MODES.map((m) =>
        h(
          'a',
          { href: `#/alat/${definition.id}/${m}`, 'aria-current': m === mode ? 'page' : false },
          [t(`modes.${m}`)],
        ),
      ),
    );
  }
  renderTabs();

  let session: { setMode(mode: ToolMode): void; dispose(): void } | null = null;
  let disposed = false;
  if (!hasWebGL2()) {
    dom.status.textContent = t('scene.noWebgl');
  } else {
    const { settings } = props;
    const tier =
      settings.quality !== 'auto'
        ? settings.quality
        : settings.detectedQuality || startTier(window.matchMedia('(pointer: coarse)').matches);
    const startedMode = mode;
    Promise.all([import('../modes/session'), definition.load()])
      .then(([{ createSession }, module]) =>
        createSession({ ...props, toolId: definition.id, module, mode: startedMode, tier, dom }),
      )
      .then((created) => {
        if (disposed) return created.dispose();
        session = created;
        if (mode !== startedMode) created.setMode(mode); // tab changed while loading
      })
      .catch((error: unknown) => {
        console.error(error);
        dom.status.hidden = false;
        dom.status.textContent = t('scene.loadFailed');
      });
  }

  return {
    node,
    setMode(next) {
      mode = next;
      renderTabs();
      session?.setMode(next);
    },
    dispose() {
      disposed = true;
      session?.dispose();
    },
  };
}
