import type { AppConfig } from '../../app/config';
import { dec } from '../../core/decimal/dec';
import type {
  CaliperOptions,
  CaliperQuestionType,
  CaliperVariant,
} from '../../core/questions/jangka-sorong';
import defaults from '../../../public/config/tools/jangka-sorong.json';

/** Shape of public/config/tools/jangka-sorong.json (validated against the shipped file). */
export type CaliperConfig = typeof defaults;
export const DEFAULT_CONFIG: CaliperConfig = defaults;

/** JSON numbers → exact decimals (String() gives the shortest round-trip form). */
const d = (value: number) => dec(String(value));

export function variantOf(
  config: CaliperConfig,
  id: string,
): CaliperVariant & { labelEvery: number; labelStep: number } {
  const variant = config.variants.find((v) => v.id === id) ?? config.variants[0];
  if (!variant) throw new Error('jangka-sorong.json has no variants');
  return { ...variant, d: d(variant.d) };
}

export function toOptions(
  config: CaliperConfig,
  app: AppConfig,
  variantId: string,
  contactAssist: boolean,
  type?: CaliperQuestionType,
  combo?: CaliperOptions['combo'],
): CaliperOptions {
  const range = (r: { min: number; max: number }) => ({ min: d(r.min), max: d(r.max) });
  return {
    variant: variantOf(config, variantId),
    rangeMm: d(config.rangeMm),
    zeroError: { enabled: config.zeroError.enabled, max: d(config.zeroError.max) },
    continuousValues: config.continuousValues,
    // ponytail: the inch scale is not rendered yet (PROGRESS.md); keep it off until it is.
    inchScale: false,
    ranges: {
      blok: range(config.objects.blok),
      poros: range(config.objects.poros),
      cincin: range(config.objects.cincin),
      blokLubang: range(config.objects.blokLubang),
    },
    pipes: config.pipes.sizes.map((p) => ({ nps: p.nps, od: d(p.od), wall: d(p.wall) })),
    pipeDeviation: d(config.pipes.deviationMm),
    bolts: config.bolts.sizes.map((b) => ({
      size: b.size,
      flats: d(b.flats),
      thread: d(b.thread),
    })),
    boltDeviation: d(config.bolts.deviationMm),
    weights: config.questionWeights,
    analogRule: app.uncertainty.analogRule,
    deltaSigFigs: app.uncertainty.deltaSigFigs,
    roundingMode: app.roundingMode,
    allowEquivalentUnits: app.allowEquivalentUnits,
    contactAssist,
    type,
    combo,
  };
}
