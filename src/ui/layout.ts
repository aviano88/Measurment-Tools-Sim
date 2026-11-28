import type { ConfigIssue } from '../app/validate';
import { t } from '../i18n/id';
import { h } from './dom';

export interface LayoutProps {
  appTitle: string;
  issues: ConfigIssue[];
  saveFailed: boolean;
  content: Node;
}

export function renderLayout({ appTitle, issues, saveFailed, content }: LayoutProps): Node {
  const nav = h('nav', { 'aria-label': t('nav.label') }, [
    h('a', { href: '#/' }, [t('nav.home')]),
    h('a', { href: '#/hasil' }, [t('nav.results')]),
    h('a', { href: '#/pengaturan' }, [t('nav.settings')]),
    h('a', { href: '#/tentang' }, [t('nav.about')]),
  ]);
  const main = h('main', { id: 'main', tabindex: '-1' }, [content]);
  const skip = h('a', { class: 'skip-link', href: '#main' }, [t('app.skipToContent')]);
  // `#main` would be parsed as a route by the hash router, so move focus without navigating.
  skip.addEventListener('click', (event) => {
    event.preventDefault();
    main.focus();
  });
  return h('div', { class: 'layout' }, [
    skip,
    h('header', { class: 'topbar' }, [h('a', { class: 'brand', href: '#/' }, [appTitle]), nav]),
    issues.length > 0 && renderIssues(issues),
    saveFailed &&
      h('p', { class: 'banner banner-warning', role: 'status' }, [t('storage.saveFailed')]),
    main,
  ]);
}

function renderIssues(issues: ConfigIssue[]): Node {
  return h('div', { class: 'banner banner-warning', role: 'status' }, [
    h('p', {}, [t('config.heading')]),
    h(
      'ul',
      {},
      issues.map((issue) =>
        h('li', {}, [
          t(`config.${issue.kind}`, {
            file: issue.file,
            key: issue.key,
            expected: issue.expected ?? '',
          }),
        ]),
      ),
    ),
  ]);
}
