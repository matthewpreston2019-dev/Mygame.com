import { zipfShares } from './scoring'

/**
 * Rarity model. Today every share is a curated estimate: answers are authored
 * from most to least common and a Zipf curve turns rank into share.
 *
 * When anonymised answer counts exist (e.g. from the optional online backend),
 * pass them here. They are blended with the curated prior using a Dirichlet
 * pseudo-count (`priorStrength`), so a handful of real answers nudges the
 * estimate and thousands of answers dominate it. Nothing in the game invents
 * counts; with no data the curated estimate is returned unchanged.
 */
export function estimateShares(count: number, zipf?: number, observed?: ReadonlyMap<number, number>, priorStrength = 200): number[] {
  const prior = zipfShares(count, zipf)
  if (!observed || observed.size === 0) return prior
  let total = 0
  for (const v of observed.values()) total += v
  if (total <= 0) return prior
  return prior.map((p, i) => ((observed.get(i) ?? 0) + priorStrength * p) / (total + priorStrength))
}

/**
 * Registry of real answer counts by question id → answer index → count.
 * Empty in this build: there is no player-frequency data yet.
 */
export const OBSERVED_COUNTS = new Map<string, Map<number, number>>()
