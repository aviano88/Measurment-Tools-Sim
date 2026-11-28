import './styles/main.css';
import { DEFAULT_APP_CONFIG, loadConfig, type LoadedConfig } from './app/config';
import { parseRoute, type Route } from './app/router';
import { loadData, saveData, SCHEMA_VERSION, type Settings, type Trainee } from './app/storage';
import { createStore } from './app/store';
import { t } from './i18n/id';
import { renderFirstLaunch } from './ui/first-launch';
import { renderHome } from './ui/home';
import { renderLayout } from './ui/layout';
import { renderAbout, renderNotFound, renderPlaceholder, renderToolPlaceholder } from './ui/pages';
import { renderSettings } from './ui/settings';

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

function renderContent(state: AppState): Node {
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
    case 'not-found':
      return renderNotFound(route.path);
  }
}

function render(state: AppState): void {
  const root = document.getElementById('app');
  if (!root) return;
  const app = state.config?.app ?? DEFAULT_APP_CONFIG;
  document.title = app.appTitle;
  root.replaceChildren(
    renderLayout({
      appTitle: app.appTitle,
      issues: state.config?.issues ?? [],
      saveFailed: state.saveFailed,
      content: renderContent(state),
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
