import { MAX_NAME_LENGTH, type Trainee } from '../app/storage';
import { t } from '../i18n/id';
import { h } from './dom';

function field(name: string, label: string, required: boolean): HTMLElement {
  return h('div', { class: 'field' }, [
    h('label', { for: `trainee-${name}` }, [label]),
    h('input', {
      id: `trainee-${name}`,
      name,
      type: 'text',
      autocomplete: 'off',
      maxlength: String(MAX_NAME_LENGTH),
      required,
      'aria-describedby': required ? 'trainee-error' : false,
    }),
  ]);
}

/** First-launch form (SPEC §2): name is required, the rest optional. */
export function renderFirstLaunch(onSubmit: (trainee: Trainee) => void): Node {
  const error = h('p', { id: 'trainee-error', class: 'field-error', 'aria-live': 'polite' });
  const form = h('form', { class: 'panel', novalidate: true }, [
    field('name', t('firstLaunch.name'), true),
    error,
    field('participantNo', t('firstLaunch.participantNo'), false),
    field('group', t('firstLaunch.group'), false),
    h('p', { class: 'notice' }, [t('firstLaunch.notice')]),
    h('button', { type: 'submit', class: 'button-primary' }, [t('firstLaunch.submit')]),
  ]);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const name = value('name');
    if (!name) {
      error.textContent = `✗ ${t('firstLaunch.nameRequired')}`;
      form.querySelector<HTMLInputElement>('#trainee-name')?.focus();
      return;
    }
    onSubmit({ name, participantNo: value('participantNo'), group: value('group') });
  });

  return h('section', { class: 'page page-narrow' }, [
    h('h1', { tabindex: '-1' }, [t('firstLaunch.heading')]),
    h('p', {}, [t('firstLaunch.intro')]),
    form,
  ]);
}
