import { cmp, type Dec, dec, fromInt, sub } from '../decimal/dec';
import type { VernierParams } from './vernier';

/** Universal bevel protractor vernier (SPEC §11.3): d = 1° = 60′, n = 12, k = 2 → LC 5′. */
export const BEVEL_VERNIER: VernierParams = { d: dec('60'), n: 12, k: 2 };

const RIGHT_ANGLE = fromInt(90 * 60);
const STRAIGHT_ANGLE = fromInt(180 * 60);

/**
 * The dial shows the acute angle β: β = α for α ≤ 90°, else 180° − α. All in arc-minutes.
 * The trainee must report α (the workpiece angle), deciding acute or obtuse from the setup.
 */
export const bevelDialAngle = (alpha: Dec): Dec =>
  cmp(alpha, RIGHT_ANGLE) <= 0 ? alpha : sub(STRAIGHT_ANGLE, alpha);
