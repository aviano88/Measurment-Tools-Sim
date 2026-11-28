import { TOOL_MODES, type ToolMode } from '../app/router';
import type { ToolId } from '../core/tool-ids';
import { t } from '../i18n/id';
import { type Child, h } from './dom';

/** A page whose content arrives in a later phase (see PROGRESS.md). */
export function renderPlaceholder(title: string, extra: Child[] = []): Node {
  return h('section', { class: 'page' }, [
    h('h1', { tabindex: '-1' }, [title]),
    ...extra,
    h('p', {}, [t('placeholder.body')]),
    h('p', {}, [h('a', { href: '#/' }, [t('placeholder.back')])]),
  ]);
}

export function renderToolPlaceholder(toolId: ToolId, mode: ToolMode): Node {
  const tabs = h(
    'nav',
    { class: 'mode-tabs', 'aria-label': t('modes.label') },
    TOOL_MODES.map((m) =>
      h('a', { href: `#/alat/${toolId}/${m}`, 'aria-current': m === mode ? 'page' : false }, [
        t(`modes.${m}`),
      ]),
    ),
  );
  return renderPlaceholder(t(`tools.${toolId}.title`), [tabs]);
}

export function renderAbout(): Node {
  return renderPlaceholder(t('pages.tentang'), [
    h('p', { class: 'banner banner-info' }, [t('about.disclaimer')]),
  ]);
}

export function renderNotFound(path: string): Node {
  return h('section', { class: 'page' }, [
    h('h1', { tabindex: '-1' }, [t('notFound.heading')]),
    h('p', {}, [t('notFound.body', { path })]),
    h('p', {}, [h('a', { href: '#/' }, [t('placeholder.back')])]),
  ]);
}
