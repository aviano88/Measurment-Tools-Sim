import type { Settings } from '../app/storage';
import { t } from '../i18n/id';
import { h } from './dom';

const QUALITIES: Settings['quality'][] = ['auto', 'low', 'medium', 'high'];
const THEMES: Settings['theme'][] = ['light', 'dark'];
const PLACEMENTS: Settings['loupePlacement'][] = ['corner', 'pointer'];
const VIEWS: Settings['loupeView'][] = ['perpendicular', 'camera'];

function radioGroup<V extends string>(
  name: string,
  legend: string,
  values: V[],
  current: V,
  label: (value: V) => string,
  onChange: (value: V) => void,
  hint?: string,
): Node {
  const options = values.map((value) => {
    const input = h('input', { type: 'radio', name, value, checked: value === current });
    input.addEventListener('change', () => onChange(value));
    return h('label', { class: 'choice' }, [input, label(value)]);
  });
  return h('fieldset', {}, [
    h('legend', {}, [legend]),
    ...options,
    hint && h('p', { class: 'hint' }, [hint]),
  ]);
}

function checkbox(label: string, checked: boolean, onChange: (checked: boolean) => void): Node {
  const input = h('input', { type: 'checkbox', checked });
  input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: 'choice' }, [input, label]);
}

/** Settings shell (SPEC §2). Values are stored now; the 3D phases apply them. */
export function renderSettings(settings: Settings, onChange: (patch: Partial<Settings>) => void) {
  const volume = h('input', {
    id: 'settings-volume',
    type: 'range',
    min: '0',
    max: '1',
    step: '0.05',
    value: String(settings.volume),
  });
  volume.addEventListener('change', () => onChange({ volume: Number(volume.value) }));

  return h('section', { class: 'page page-narrow' }, [
    h('h1', { tabindex: '-1' }, [t('settings.heading')]),
    h('div', { class: 'panel' }, [
      radioGroup(
        'quality',
        t('settings.quality'),
        QUALITIES,
        settings.quality,
        (value) => t(`settings.quality_${value}`),
        (quality) => onChange({ quality }),
        settings.detectedQuality
          ? `${t('settings.qualityHint')} ${t('settings.detected', { tier: t(`settings.tier_${settings.detectedQuality}`) })}`
          : t('settings.qualityHint'),
      ),
      h('fieldset', {}, [
        h('legend', {}, [t('settings.sound')]),
        checkbox(t('settings.soundOn'), settings.soundOn, (soundOn) => onChange({ soundOn })),
        h('label', { for: 'settings-volume', class: 'field-label' }, [t('settings.volume')]),
        volume,
      ]),
      h('fieldset', {}, [
        h('legend', {}, [t('settings.accessibility')]),
        checkbox(t('settings.reduceMotion'), settings.reduceMotion, (reduceMotion) =>
          onChange({ reduceMotion }),
        ),
      ]),
      h('fieldset', {}, [
        h('legend', {}, [t('settings.loupe')]),
        radioGroup(
          'loupePlacement',
          t('settings.loupePlacement'),
          PLACEMENTS,
          settings.loupePlacement,
          (value) => t(`settings.loupePlacement_${value}`),
          (loupePlacement) => onChange({ loupePlacement }),
        ),
        radioGroup(
          'loupeView',
          t('settings.loupeView'),
          VIEWS,
          settings.loupeView,
          (value) => t(`settings.loupeView_${value}`),
          (loupeView) => onChange({ loupeView }),
        ),
      ]),
      radioGroup(
        'theme',
        t('settings.theme'),
        THEMES,
        settings.theme,
        (value) => t(`settings.theme_${value}`),
        (theme) => onChange({ theme }),
      ),
      h('p', { class: 'hint' }, [t('settings.savedNotice')]),
    ]),
  ]);
}
