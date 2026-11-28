import './styles/main.css';
import { DEFAULT_APP_CONFIG, DEFAULT_STANDARDS, loadConfig, type LoadedConfig } from './app/config';
import { parseRoute, type Route } from './app/router';
import { loadData, saveData, SCHEMA_VERSION, type Settings, type Trainee } from './app/storage';
import { createStore } from './app/store';
import { t } from './i18n/id';
import { renderFirstLaunch } from './ui/first-launch';
import { renderHome } from './ui/home';
import { renderLayout } from './ui/layout';
import { renderAbout, renderNotFound, renderPlaceholder, renderToolPlaceholder } from './ui/pages';
import { renderSettings } from './ui/settings';
import { renderToolScreen } from './ui/tool-screen';

interface AppState {
  route: Route;
  trainee: Trainee | null;
  settings: Settings;
  config: LoadedConfig | null;
  saveFailed: boolean;
}

function getStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined; // blocked by browser privacy settings
  }
}

const storage = getStorage();
const data = loadData(storage);
const store = createStore<AppState>({
  route: parseRoute(location.hash),
  trainee: data.trainee,
  settings: data.settings,
  config: null,
  saveFailed: false,
});

/** A view with resources to release (e.g. a WebGL stage) when the page changes. */
type View = Node | { node: Node; dispose(): void };

const debug = new URLSearchParams(location.search).has('debug');

function renderContent(state: AppState): View {
  const app = state.config?.app ?? DEFAULT_APP_CONFIG;
  if (!state.trainee) return renderFirstLaunch((trainee) => store.set({ trainee }));
  const { route } = state;
  switch (route.name) {
    case 'home':
      return renderHome(app, state.trainee);
    case 'tool':
      return renderToolPlaceholder(route.toolId, route.mode);
    case 'angka-penting':
      return renderPlaceholder(t('angkaPenting.title'));
    case 'pengaturan':
      return renderSettings(state.settings, (patch) =>
        store.set({ settings: { ...store.get().settings, ...patch } }),
      );
    case 'hasil':
    case 'instruktur':
      return renderPlaceholder(t(`pages.${route.name}`));
    case 'tentang':
      return renderAbout();
    case 'demo':
      return renderToolScreen({
        title: t('demo.title'),
        intro: t('demo.intro'),
        load: () => import('./tools/demo').then((module) => module.factory),
        settings: state.settings,
        standards: (state.config ?? { standards: DEFAULT_STANDARDS }).standards,
        debug,
        onDetectedQuality: (detectedQuality) =>
          store.set({ settings: { ...store.get().settings, detectedQuality } }),
      });
    case 'not-found':
      return renderNotFound(route.path);
  }
}

let disposeView: (() => void) | null = null;

function render(state: AppState): void {
  const root = document.getElementById('app');
  if (!root) return;
  const app = state.config?.app ?? DEFAULT_APP_CONFIG;
  document.title = app.appTitle;
  disposeView?.();
  const view = renderContent(state);
  disposeView = 'dispose' in view ? view.dispose : null;
  root.replaceChildren(
    renderLayout({
      appTitle: app.appTitle,
      issues: state.config?.issues ?? [],
      saveFailed: state.saveFailed,
      content: 'node' in view ? view.node : view,
    }),
  );
  // Move focus to the new page heading so screen readers announce the page change.
  root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
}

function applySettings(settings: Settings): void {
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion);
}

store.subscribe((state, prev) => {
  if (state.settings !== prev.settings) applySettings(state.settings);
  if (state.trainee !== prev.trainee || state.settings !== prev.settings) {
    const saveFailed = !saveData(storage, {
      schemaVersion: SCHEMA_VERSION,
      trainee: state.trainee,
      settings: state.settings,
    });
    if (saveFailed !== state.saveFailed) {
      store.set({ saveFailed }); // that nested update renders with the fresh state
      return;
    }
  }
  // Settings changes do not re-render, so focus stays on the control being used.
  if (
    state.route !== prev.route ||
    state.trainee !== prev.trainee ||
    state.config !== prev.config ||
    state.saveFailed !== prev.saveFailed
  ) {
    render(state);
  }
});

window.addEventListener('hashchange', () => store.set({ route: parseRoute(location.hash) }));

applySettings(store.get().settings);
render(store.get());
void loadConfig().then((config) => store.set({ config }));

// Warm the three.js + scene chunk while the trainee is still on the home screen (SPEC §3.3).
const whenIdle =
  window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 2000));
whenIdle(() => void import('./scene/stage'));
