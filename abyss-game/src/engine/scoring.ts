import type { RarityTier } from './types'

/**
 * ─── RARITY SCORING ─────────────────────────────────────────────────────────
 *
 * 1. Popularity. Answers for each question are authored in order from most to
 *    least commonly given. Each answer's estimated share of players follows a
 *    Zipf distribution over that rank (see rarity.ts, which can also blend in
 *    real answer counts once they exist):
 *
 *        weight(rank) = 1 / rank^zipf          share = weight / Σ weights
 *
 * 2. Tier. The estimated share places the answer in one of six tiers. The top
 *    tier also requires the answer to sit in the rarest 30% of its list, so a
 *    long list doesn't hand out Leviathans for merely mid-table answers.
 *
 * 3. Points are fixed per tier, and every point is worth 10 m of depth, so a
 *    perfect seven-question dive reaches 7,000 m.
 *
 * 4. Incorrect answers, or no answer before the timer runs out, score 0.
 */
export interface TierDef {
  tier: RarityTier
  label: string
  points: number
  /** Inclusive lower bound of estimated share for this tier. */
  minShare: number
  color: string
  emoji: string
  blurb: string
}

export const TIER_DEFS: TierDef[] = [
  { tier: 'surface', label: 'Surface', points: 10, minShare: 0.15, color: '#9fb4c8', emoji: '⬜', blurb: 'The first answer most divers think of.' },
  { tier: 'reef', label: 'Reef', points: 15, minShare: 0.08, color: '#5cf27a', emoji: '🟩', blurb: 'A popular answer, just off the obvious.' },
  { tier: 'twilight', label: 'Twilight', points: 30, minShare: 0.04, color: '#3ee8e0', emoji: '🟦', blurb: 'A solid answer fewer divers reach for.' },
  { tier: 'rare', label: 'Rare', points: 60, minShare: 0.02, color: '#6f9bff', emoji: '🟪', blurb: 'An answer only a handful of divers find.' },
  { tier: 'abyssal', label: 'Abyssal', points: 85, minShare: 0.008, color: '#d27bff', emoji: '🟧', blurb: 'A deep cut that takes real knowledge.' },
  { tier: 'leviathan', label: 'Leviathan', points: 100, minShare: 0, color: '#ffd23e', emoji: '🟨', blurb: 'Among the rarest correct answers in the list.' },
]

export const SCORING = {
  defaultZipf: 1.15,
  /** Leviathan also needs rank ≥ this fraction of the list length. */
  leviathanRankFraction: 0.7,
  depthPerPoint: 10,
  questionsPerRun: 7,
  secondsPerQuestion: 25,
  endlessLives: 3,
  minPoints: 10,
  maxPoints: 100,
}

export const TIER_META = Object.fromEntries(TIER_DEFS.map((d, i) => [d.tier, { ...d, order: i }])) as Record<RarityTier, TierDef & { order: number }>

export function zipfShares(count: number, zipf = SCORING.defaultZipf): number[] {
  const weights = Array.from({ length: count }, (_, i) => 1 / Math.pow(i + 1, zipf))
  const total = weights.reduce((a, b) => a + b, 0)
  return weights.map((w) => w / total)
}

export function tierForShare(share: number): RarityTier {
  for (const t of TIER_DEFS) if (share >= t.minShare) return t.tier
  return 'leviathan'
}

/** Tier for an answer, using its share and its position in the list. */
export function tierForAnswer(share: number, rank: number, count: number): RarityTier {
  const tier = tierForShare(share)
  if (tier === 'leviathan' && rank < Math.ceil(count * SCORING.leviathanRankFraction)) return 'abyssal'
  return tier
}

export function pointsForTier(tier: RarityTier): number {
  return TIER_META[tier].points
}

/** Points for an estimated share (used for illustrative examples). */
export function pointsForShare(share: number): number {
  return pointsForTier(tierForShare(share))
}

/** Metres of descent earned by a number of points. */
export function depthForPoints(points: number): number {
  return points * SCORING.depthPerPoint
}

export function formatShare(share: number): string {
  const pct = share * 100
  if (pct >= 10) return `${Math.round(pct)}%`
  if (pct >= 1) return `${pct.toFixed(1)}%`
  if (pct >= 0.1) return `${pct.toFixed(2)}%`
  return '<0.1%'
}

/** Plain-language reason an answer received its tier. */
export function explainTier(a: { rank: number; share: number; tier: RarityTier }, count: number): string {
  const meta = TIER_META[a.tier]
  const next = TIER_DEFS[meta.order - 1]
  const band = next ? `${formatShare(meta.minShare)}–${formatShare(next.minShare)}` : `≥${formatShare(meta.minShare)}`
  const range = a.tier === 'leviathan' ? `under ${formatShare(TIER_META.abyssal.minShare)} and in the rarest 30% of the list` : `an estimated ${band} of divers`
  return `Ranked #${a.rank} of ${count} in ABYSS’s curated popularity list, so roughly ${formatShare(a.share)} of divers would say it. ${meta.label} answers are ${range}.`
}
