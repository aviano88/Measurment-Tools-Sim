import type { AppConfig } from '../app/config';
import type { Trainee } from '../app/storage';
import { TOOL_IDS } from '../core/tool-ids';
import { t } from '../i18n/id';
import { h } from './dom';

function card(href: string, title: string, summary: string): Node {
  return h('li', {}, [
    h('a', { class: 'card', href }, [
      h('h3', {}, [title]),
      h('p', {}, [summary]),
      // ponytail: real per-card progress arrives with the first tool (Phase 3).
      h('p', { class: 'card-status' }, [t('home.notStarted')]),
    ]),
  ]);
}

export function renderHome(app: AppConfig, trainee: Trainee): Node {
  const cards = [
    ...TOOL_IDS.map((toolId) =>
      card(`#/alat/${toolId}`, t(`tools.${toolId}.title`), t(`tools.${toolId}.summary`)),
    ),
    card('#/angka-penting', t('angkaPenting.title'), t('angkaPenting.summary')),
  ];
  return h('section', { class: 'page' }, [
    h('h1', { tabindex: '-1' }, [app.appTitle]),
    app.institutionName && h('p', { class: 'institution' }, [app.institutionName]),
    h('p', { class: 'trainee' }, [
      t('home.trainee', { name: trainee.name }),
      trainee.participantNo && ` · ${t('home.participantNo', { value: trainee.participantNo })}`,
      trainee.group && ` · ${t('home.group', { value: trainee.group })}`,
    ]),
    h('h2', {}, [t('home.toolsHeading')]),
    h('ul', { class: 'card-grid' }, cards),
  ]);
}
