import './styles/main.css';
import { DEFAULT_APP_CONFIG, DEFAULT_STANDARDS, loadConfig, type LoadedConfig } from './app/config';
import { DEFAULT_PROGRESS, MAX_HISTORY } from './app/records';
import { parseRoute, type Route } from './app/router';
import { loadData, saveData, SCHEMA_VERSION, type Settings, type StoredData } from './app/storage';
import { createStore } from './app/store';
import { t } from './i18n/id';
import type { ProgressApi } from './modes/types';
import { TOOL_DEFINITIONS } from './tools/registry';
import { renderFirstLaunch } from './ui/first-launch';
import { renderHome } from './ui/home';
import { renderLayout } from './ui/layout';
import { renderAbout, renderNotFound, renderPlaceholder, renderToolPlaceholder } from './ui/pages';
import { renderSettings } from './ui/settings';
import { renderToolScreen, type ToolScreen } from './ui/tool-screen';

type Persisted = Omit<StoredData, 'schemaVersion'>;

interface AppState extends Persisted {
  route: Route;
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
const loaded = loadData(storage);
const store = createStore<AppState>({
  trainee: loaded.trainee,
  settings: loaded.settings,
  progress: loaded.progress,
  history: loaded.history,
  examSessions: loaded.examSessions,
  lessons: loaded.lessons,
  route: parseRoute(location.hash),
  config: null,
  saveFailed: false,
});
const PERSISTED = [
  'trainee',
  'settings',
  'progress',
  'history',
  'examSessions',
  'lessons',
] as const;

const progressApi: ProgressApi = {
  progress: (toolId) => ({ ...DEFAULT_PROGRESS, ...store.get().progress[toolId] }),
  updateProgress(toolId, patch) {
    const { progress } = store.get();
    store.set({
      progress: { ...progress, [toolId]: { ...progressApi.progress(toolId), ...patch } },
    });
  },
  addHistory: (entry) =>
    store.set({ history: [...store.get().history, entry].slice(-MAX_HISTORY) }),
  examSession: (toolId) => store.get().examSessions[toolId] ?? null,
  setExamSession(toolId, session) {
    const sessions = { ...store.get().examSessions };
    if (session) sessions[toolId] = session;
    else delete sessions[toolId];
    store.set({ examSessions: sessions });
  },
  lessonScore: (lessonId) => store.get().lessons[lessonId] ?? null,
  setLessonScore(lessonId, score) {
    const { lessons } = store.get();
    store.set({ lessons: { ...lessons, [lessonId]: Math.max(lessons[lessonId] ?? 0, score) } });
  },
};

/** A view with resources to release (e.g. a WebGL stage) when the page changes. */
type View = Node | { node: Node; dispose(): void };

const debug = new URLSearchParams(location.search).has('debug');
let toolView: { toolId: string; screen: ToolScreen } | null = null;

function renderContent(state: AppState): View {
  const app = state.config?.app ?? DEFAULT_APP_CONFIG;
  if (!state.trainee) return renderFirstLaunch((trainee) => store.set({ trainee }));
  const { route } = state;
  switch (route.name) {
    case 'home':
      return renderHome(app, state.trainee, state.progress, state.lessons);
    case 'tool': {
      const definition = TOOL_DEFINITIONS[route.toolId];
      if (!definition) return renderToolPlaceholder(route.toolId, route.mode);
      const screen = renderToolScreen({
        definition,
        mode: route.mode,
        settings: state.settings,
        app,
        standards: state.config?.standards ?? DEFAULT_STANDARDS,
        debug,
        progress: progressApi,
        onDetectedQuality: (detectedQuality) =>
          store.set({ settings: { ...store.get().settings, detectedQuality } }),
      });
      toolView = { toolId: route.toolId, screen };
      return screen;
    }
    case 'angka-penting': {
      // The module is its own lazy chunk (SPEC §3.3 budget: 40 KB).
      const holder = document.createElement('div');
      holder.textContent = t('app.loading');
      void import('./learn').then(({ renderAngkaPenting }) => {
        holder.replaceChildren(
          renderAngkaPenting({ lessonId: route.lessonId, app, progress: progressApi }),
        );
        holder.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
      });
      return holder;
    }
    case 'pengaturan':
      return renderSettings(state.settings, (patch) =>
        store.set({ settings: { ...store.get().settings, ...patch } }),
      );
    case 'hasil':
    case 'instruktur':
      return renderPlaceholder(t(`pages.${route.name}`));
    case 'tentang':
      return renderAbout();
    case 'not-found':
      return renderNotFound(route.path);
  }
}

let disposeView: (() => void) | null = null;

function render(state: AppState): void {
  const root = document.getElementById('app');
  if (!root) return;
  const { route } = state;
  // Switching mode within the same tool keeps the 3D scene; only the mode controller changes.
  if (route.name === 'tool' && toolView?.toolId === route.toolId && state.trainee) {
    toolView.screen.setMode(route.mode);
    return;
  }
  const app = state.config?.app ?? DEFAULT_APP_CONFIG;
  document.title = app.appTitle;
  disposeView?.();
  toolView = null;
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
  if (PERSISTED.some((key) => state[key] !== prev[key])) {
    const saveFailed = !saveData(storage, {
      schemaVersion: SCHEMA_VERSION,
      trainee: state.trainee,
      settings: state.settings,
      progress: state.progress,
      history: state.history,
      examSessions: state.examSessions,
      lessons: state.lessons,
    });
    if (saveFailed !== state.saveFailed) {
      store.set({ saveFailed }); // that nested update renders with the fresh state
      return;
    }
  }
  // Settings and progress changes do not re-render, so focus and the 3D scene stay put.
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

// Warm the 3D runtime chunk while the trainee is still on the home screen (SPEC §3.3).
const whenIdle =
  window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 2000));
whenIdle(() => void import('./modes/session'));
