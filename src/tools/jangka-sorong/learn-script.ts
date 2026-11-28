import { type Dec, dec, formatDec, mul, roundToExp } from '../../core/decimal/dec';
import type { CaliperObject, CaliperScenario } from '../../core/questions/jangka-sorong';
import type { LearnStep, Observation } from '../types';

/** What the caliper reports in Observation.procedureLog. */
export interface CaliperLog {
  variantId: string;
  n: number;
  k: number;
  lc: Dec;
  spacing: number;
  reading: Dec;
  main: Dec;
  index: number;
  gap: number;
  contact: boolean;
  locked: boolean;
  placed: boolean;
  zeroChecked: boolean;
  zeroError: Dec;
}

export const caliperLog = (o: Observation) => o.procedureLog as unknown as CaliperLog;

const scenario = (patch: Partial<CaliperScenario>): CaliperScenario => ({
  kind: 'caliper',
  object: null,
  objectPlaced: false,
  zeroError: dec('0'),
  gap: dec('20'),
  locked: false,
  contactAssist: true,
  ...patch,
});

const object = (value: CaliperObject): CaliperObject => value;

const reached = (o: Observation) => {
  const log = caliperLog(o);
  return log.placed && log.contact;
};

/** Learn script outline from SPEC §9.6; texts in i18n/id/jangka-sorong.ts. */
export const LEARN_SCRIPT: LearnStep[] = [
  {
    id: 'parts',
    textKey: 'js.learn.parts',
    cameraPreset: 'front',
    scenario: scenario({}),
    highlight: [
      'beam',
      'outsideJawFixed',
      'outsideJawMovable',
      'insideJawFixed',
      'insideJawMovable',
      'vernier',
      'depthRod',
      'roller',
      'lock',
    ],
    allowSkip: true,
  },
  {
    id: 'nst',
    textKey: 'js.learn.nst',
    params: (o) => {
      const log = caliperLog(o);
      return {
        n: String(log.n),
        lc: formatDec(log.lc),
        spacing: formatDec(dec(log.spacing.toFixed(2))),
        kd: String(log.k),
      };
    },
    cameraPreset: 'scale',
    highlight: ['mainScale', 'vernier'],
    allowSkip: true,
  },
  {
    id: 'zero',
    textKey: 'js.learn.zero',
    cameraPreset: 'front',
    // −0,10 mm is on the grid of every variant (0,1 / 0,05 / 0,02).
    scenario: scenario({ zeroError: dec('-0.10'), gap: dec('30') }),
    highlight: ['outsideJawFixed', 'outsideJawMovable'],
    waitFor: { event: 'jaw:closed' },
    allowSkip: true,
  },
  {
    id: 'zero-result',
    textKey: 'js.learn.zeroResult',
    params: (o) => {
      const log = caliperLog(o);
      return {
        n: String(log.n),
        index: String(log.index),
        lc: formatDec(log.lc),
        e: formatDec(log.reading),
      };
    },
    cameraPreset: 'scale',
    loupe: true,
    highlight: ['vernierLineMarker'],
    allowSkip: true,
  },
  {
    id: 'clamp',
    textKey: 'js.learn.clamp',
    cameraPreset: 'jaws',
    scenario: scenario({
      object: object({
        id: 'blok',
        measurement: 'outside',
        value: dec('23.40'),
        dims: { size: dec('23.40') },
      }),
      gap: dec('40'),
    }),
    highlight: ['object', 'roller', 'lock'],
    waitFor: { check: (o) => reached(o) && caliperLog(o).locked },
    allowSkip: true,
  },
  {
    id: 'main',
    textKey: 'js.learn.main',
    params: (o) => ({ main: formatDec(caliperLog(o).main) }),
    cameraPreset: 'scale',
    loupe: true,
    highlight: ['mainLineMarker'],
    allowSkip: true,
  },
  {
    id: 'vernier',
    textKey: 'js.learn.vernier',
    params: (o) => ({ index: String(caliperLog(o).index) }),
    cameraPreset: 'scale',
    loupe: true,
    highlight: ['vernierLineMarker'],
    allowSkip: true,
  },
  {
    id: 'calc',
    textKey: 'js.learn.calc',
    params: (o) => {
      const log = caliperLog(o);
      return {
        main: formatDec(log.main),
        index: String(log.index),
        lc: formatDec(log.lc),
        reading: formatDec(log.reading),
      };
    },
    cameraPreset: 'scale',
    allowSkip: true,
  },
  {
    id: 'write',
    textKey: 'js.learn.write',
    params: (o) => {
      const log = caliperLog(o);
      const delta = mul(log.lc, dec('0.5'));
      return {
        reading: formatDec(log.reading),
        delta: formatDec(delta),
        padded: formatDec(roundToExp(log.reading, delta.exp, 'half-even')),
      };
    },
    allowSkip: true,
  },
  {
    id: 'inside',
    textKey: 'js.learn.inside',
    cameraPreset: 'front',
    scenario: scenario({
      object: object({
        id: 'cincin',
        measurement: 'inside',
        value: dec('30.00'),
        dims: { id: dec('30.00'), od: dec('46.00') },
      }),
      gap: dec('0'),
    }),
    highlight: ['insideJawFixed', 'insideJawMovable', 'object'],
    waitFor: { check: reached },
    allowSkip: true,
  },
  {
    id: 'depth',
    textKey: 'js.learn.depth',
    cameraPreset: 'depth',
    scenario: scenario({
      object: object({
        id: 'blok-lubang',
        measurement: 'depth',
        value: dec('18.50'),
        dims: { depth: dec('18.50') },
      }),
      gap: dec('0'),
    }),
    highlight: ['depthRod', 'object'],
    waitFor: { check: reached },
    allowSkip: true,
  },
];
