import type { Category, GameMode, RarityTier, RoundResult } from '../engine/types'
import type { ThemeId } from '../lib/cosmetics'

export interface GameSummary {
  id: string
  mode: GameMode
  dailyKey?: string
  expeditionId?: string
  /** Category Dive selection. */
  categories?: Category[]
  score: number
  correct: number
  total: number
  results: RoundResult[]
  /** Question text by id, so history stays readable if packs change. */
  questionTexts: Record<string, string>
  endedAt: number
  completed: boolean
  bestStreakInGame: number
}

export interface LocalLeaderboardEntry {
  id: string
  name: string
  mode: GameMode
  score: number
  correct: number
  total: number
  dailyKey?: string
  /** Expedition id or sorted category list, for per-board filtering. */
  board?: string
  at: number
}

export interface BestAnswer {
  text: string
  share: number
  tier: RarityTier
  points: number
  question: string
  at: number
}

export interface Settings {
  sound: boolean
  volume: number
  reducedMotion: boolean
  showTimerTicks: boolean
  /** Soft generative ocean ambience. */
  ambience: boolean
  /** Short chiptune sting on the results screen. */
  music: boolean
  /** Practice mode: run the 25 s timer. */
  practiceTimer: boolean
}

export interface ProfileData {
  name: string
  createdAt: number
  xp: number
  gamesPlayed: number
  totalAnswered: number
  totalCorrect: number
  totalPoints: number
  currentStreak: number
  bestStreak: number
  bests: Record<GameMode, number>
  bestAnswer: BestAnswer | null
  tierCounts: Record<RarityTier, number>
  categoryStats: Partial<Record<Category, { answered: number; correct: number; points: number }>>
  history: GameSummary[]
  dailies: Record<string, { score: number; correct: number; total: number; tiers: (RarityTier | null)[] }>
  achievements: Record<string, number>
  recentQuestionIds: string[]
  leaderboard: LocalLeaderboardEntry[]
  /** Equipped submarine colour scheme (cosmetic only). */
  theme: ThemeId
  /** Deepest single dive in metres (all ranked modes). */
  bestDepth: number
  /** Count of every ranked game per mode. */
  modeCounts: Partial<Record<GameMode, number>>
  /** Perfect (7/7) ranked dives. */
  perfectDives: number
  settings: Settings
  onboarded: boolean
}
