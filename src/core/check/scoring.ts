import type { CheckResult, ScoringWeights } from './types';

/**
 * Exam score 0..100 (SPEC §7.10): weighted sum over the criteria that were checked; weights of
 * criteria that are not required are redistributed proportionally.
 */
export function scoreCriteria(criteria: CheckResult['criteria'], weights: ScoringWeights): number {
  const parts = [
    [criteria.value, weights.value],
    [criteria.sigFigs, weights.sigFigs],
    [criteria.unit, weights.unit],
    [criteria.uncertainty, weights.uncertainty],
  ] as const;
  let total = 0;
  let earned = 0;
  for (const [criterion, weight] of parts) {
    if (!criterion) continue;
    total += weight;
    if (criterion.passed) earned += weight;
  }
  return total === 0 ? 0 : Math.round((earned / total) * 100);
}
