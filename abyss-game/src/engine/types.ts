export const CATEGORIES = [
  'geography',
  'capitals',
  'animals',
  'marine',
  'nature',
  'science',
  'space',
  'anatomy',
  'history',
  'ancient',
  'mythology',
  'sports',
  'football',
  'basketball',
  'gaming',
  'minecraft',
  'entertainment',
  'movies',
  'tv',
  'music',
  'literature',
  'food',
  'tech',
  'inventions',
  'architecture',
  'vehicles',
  'people',
  'internet',
  'seasonal',
  'misc',
  'unusual',
] as const

export type Category = (typeof CATEGORIES)[number]

export type Difficulty = 'easy' | 'medium' | 'hard'

export type RarityTier = 'surface' | 'reef' | 'twilight' | 'rare' | 'abyssal' | 'leviathan'

export const TIERS: RarityTier[] = ['surface', 'reef', 'twilight', 'rare', 'abyssal', 'leviathan']

/**
 * Authoring format for a question. Answers are listed from MOST to LEAST
 * commonly given. Each answer string may contain aliases separated by "|",
 * e.g. "United States|USA|US|America". The first entry is the canonical
 * display name.
 */
export interface QuestionDef {
  id: string
  category: Category
  text: string
  difficulty: Difficulty
  answers: string[]
  fact?: string
  /** Zipf exponent override: higher = popularity concentrated on top answers. */
  zipf?: number
  /** Filler words ignored when matching, e.g. ["sea"] so "Red Sea" matches "Red". */
  strip?: string[]
  /** Reference work the answer list was compiled against (for checking). */
  source?: string
  /** Free-form tags used by themed expeditions, e.g. ["christmas"]. */
  tags?: string[]
}

/** Compiled answer with rarity information. */
export interface Answer {
  canonical: string
  aliases: string[]
  /** Normalized keys (canonical + aliases) used for matching. */
  keys: string[]
  rank: number
  /** Estimated share of players giving this answer (0..1). */
  share: number
  points: number
  tier: RarityTier
  /** Optional authored explanation of why this answer fits. */
  note?: string
}

export interface Question {
  id: string
  category: Category
  text: string
  difficulty: Difficulty
  answers: Answer[]
  fact?: string
  strip: string[]
  source?: string
  tags: string[]
  /** Normalized key → answer, for O(1) exact matching. */
  index: Map<string, Answer>
}

export interface MatchResult {
  answer: Answer | null
  /** 'exact' (incl. alias), 'fuzzy' (typo tolerance) or 'none'. */
  kind: 'exact' | 'fuzzy' | 'none'
}

/** standard = Unlimited Dive. */
export type GameMode = 'standard' | 'daily' | 'endless' | 'category' | 'practice' | 'expedition'

export const MODE_LABELS: Record<GameMode, string> = {
  standard: 'Unlimited Dive',
  daily: 'Daily Dive',
  endless: 'Endless',
  category: 'Category Dive',
  practice: 'Practice',
  expedition: 'Expedition',
}

export interface RoundResult {
  questionId: string
  category: Category
  input: string
  answer: Answer | null
  points: number
  timedOut: boolean
  /** Seconds taken to answer. */
  timeUsed: number
  /** Wrong answers tried before the question ended, in order. */
  attempts?: string[]
}
