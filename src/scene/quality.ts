export type QualityTier = 'low' | 'medium' | 'high';

/** SPEC §6.10. Antialias is on for every tier. */
export interface QualitySettings {
  tier: QualityTier;
  maxPixelRatio: number;
  /** 0 = no shadow map; a baked blob shadow is used instead. */
  shadowMapSize: 0 | 1024 | 2048;
  labelTextureSize: 512 | 1024;
  loupeSize: 256 | 384 | 512;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  low: { tier: 'low', maxPixelRatio: 1, shadowMapSize: 0, labelTextureSize: 512, loupeSize: 256 },
  medium: {
    tier: 'medium',
    maxPixelRatio: 1.5,
    shadowMapSize: 1024,
    labelTextureSize: 1024,
    loupeSize: 384,
  },
  high: {
    tier: 'high',
    maxPixelRatio: 2,
    shadowMapSize: 2048,
    labelTextureSize: 1024,
    loupeSize: 512,
  },
};

const ORDER: QualityTier[] = ['low', 'medium', 'high'];

/** Auto mode starts here: touch-first devices (tablets) one tier lower. */
export const startTier = (coarsePointer: boolean): QualityTier =>
  coarsePointer ? 'medium' : 'high';

/** After sampling ~2 s of frames: drop one tier below 30 fps (SPEC §6.10). */
export function tierAfterSample(tier: QualityTier, fps: number): QualityTier {
  const index = ORDER.indexOf(tier);
  return fps < 30 && index > 0 ? (ORDER[index - 1] ?? tier) : tier;
}

export const SAMPLE_SECONDS = 2;
