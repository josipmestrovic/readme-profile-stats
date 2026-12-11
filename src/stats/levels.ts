import type { ContributionLevel } from '../types';

/**
 * Map a day's count onto five buckets against that user's busiest day.
 * Zero stays empty. Positive counts split the range at 25%, 50%, and 75%.
 */
export function contributionLevel(count: number, max: number): ContributionLevel {
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}
