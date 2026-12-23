import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { depthForPoints } from '../engine/scoring'
import type { GameMode, RarityTier } from '../engine/types'
import { ACHIEVEMENTS } from '../lib/achievements'
import type { ThemeId } from '../lib/cosmetics'
import { levelForXp, xpForGame } from '../lib/progression'
import { safeStorage } from '../lib/storage'
import type { GameSummary, ProfileData, Settings } from './profileTypes'

export const DIVER_NAMES = ['Nautilus', 'Coral', 'Marlin', 'Pearl', 'Tidewalker', 'Lumen', 'Kelp', 'Abalone', 'Drift', 'Riptide']

export function freshProfile(): ProfileData {
  return {
    name: `${DIVER_NAMES[Math.floor(Math.random() * DIVER_NAMES.length)]}${Math.floor(100 + Math.random() * 900)}`,
    createdAt: Date.now(),
    xp: 0,
    gamesPlayed: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    totalPoints: 0,
    currentStreak: 0,
    bestStreak: 0,
    bests: { standard: 0, daily: 0, endless: 0, category: 0, practice: 0, expedition: 0 },
    bestAnswer: null,
    tierCounts: { surface: 0, reef: 0, twilight: 0, rare: 0, abyssal: 0, leviathan: 0 },
    categoryStats: {},
    history: [],
    dailies: {},
    achievements: {},
    recentQuestionIds: [],
    leaderboard: [],
    theme: 'abyssal',
    bestDepth: 0,
    modeCounts: {},
    perfectDives: 0,
    settings: { sound: true, volume: 0.6, reducedMotion: false, showTimerTicks: true, ambience: false, music: true, practiceTimer: true },
    onboarded: false,
  }
}

export interface RecordOutcome {
  newAchievements: string[]
  xpGained: number
  levelBefore: number
  levelAfter: number
  personalBest: boolean
}

interface ProfileStore extends ProfileData {
  recordGame: (summary: GameSummary) => RecordOutcome
  markSeen: (ids: string[]) => void
  setName: (name: string) => void
  setTheme: (id: ThemeId) => void
  updateSettings: (patch: Partial<Settings>) => void
  setOnboarded: () => void
  importProfile: (data: ProfileData) => void
  resetProgress: () => void
}

// Declared before the store: persist hydrates synchronously inside create(),
// so anything migrate() touches must already be initialised.

/** Old five-tier names → the current six tiers. */
const LEGACY_TIER: Record<string, RarityTier> = { common: 'surface', uncommon: 'reef', rare: 'rare', epic: 'abyssal', legendary: 'leviathan' }
const mapTier = (t: unknown): RarityTier | null => (typeof t === 'string' ? (LEGACY_TIER[t] ?? (t as RarityTier)) : null)

/**
 * Save migration. v0/v1 saves used five tiers (common…legendary) and 15 m per
 * point; progress, XP, history and achievements carry over unchanged, tier
 * names are renamed, and best depth is recomputed on the current scale.
 */
export function migrateProfile(persisted: unknown, version: number): Partial<ProfileData> {
  const p = { ...((persisted ?? {}) as Record<string, unknown>) } as Record<string, unknown> & Partial<ProfileData>
  if (version < 2) {
    const oldCounts = (p.tierCounts ?? {}) as Record<string, number>
    const counts: Record<RarityTier, number> = { surface: 0, reef: 0, twilight: 0, rare: 0, abyssal: 0, leviathan: 0 }
    for (const [k, v] of Object.entries(oldCounts)) {
      const t = mapTier(k)
      if (t && t in counts) counts[t] += Number(v) || 0
    }
    p.tierCounts = counts
    if (p.bestAnswer) p.bestAnswer = { ...p.bestAnswer, tier: mapTier(p.bestAnswer.tier) ?? 'surface' }
    if (p.dailies) {
      p.dailies = Object.fromEntries(Object.entries(p.dailies).map(([k, d]) => [k, { ...d, tiers: (d.tiers ?? []).map(mapTier) }]))
    }
    if (Array.isArray(p.history)) {
      p.history = p.history.map((h) => ({
        ...h,
        results: (h.results ?? []).map((r) => (r.answer ? { ...r, answer: { ...r.answer, tier: mapTier(r.answer.tier) ?? 'surface' } } : r)),
      }))
    }
    const bests = (p.bests ?? {}) as Record<string, number>
    p.bestDepth = depthForPoints(Math.max(0, ...Object.values(bests).map((v) => Number(v) || 0)))
  }
  return p
}

export const useProfile = create<ProfileStore>()(
  persist(
    (set, get) => ({
      ...freshProfile(),

      recordGame(summary) {
        const p = get()
        const levelBefore = levelForXp(p.xp)
        if (summary.mode === 'practice') {
          // Practice is unranked: it never touches stats, XP or leaderboards.
          set({ history: [summary, ...p.history].slice(0, 60) })
          return { newAchievements: [], xpGained: 0, levelBefore, levelAfter: levelBefore, personalBest: false }
        }
        const xpGained = xpForGame(summary.score, summary.correct, summary.completed)
        const prevBest = p.bests[summary.mode] ?? 0

        const next: ProfileData = structuredClone(stripActions(p))
        next.xp += xpGained
        next.gamesPlayed += 1
        next.totalAnswered += summary.results.length
        next.totalCorrect += summary.correct
        next.totalPoints += summary.score
        next.bests[summary.mode] = Math.max(prevBest, summary.score)
        next.bestDepth = Math.max(next.bestDepth, depthForPoints(summary.score))
        next.modeCounts[summary.mode] = (next.modeCounts[summary.mode] ?? 0) + 1
        if (summary.completed && summary.mode !== 'endless' && summary.correct === summary.total) next.perfectDives += 1

        for (const r of summary.results) {
          if (r.answer) {
            next.currentStreak += 1
            next.bestStreak = Math.max(next.bestStreak, next.currentStreak)
            next.tierCounts[r.answer.tier] += 1
            if (!next.bestAnswer || r.answer.share < next.bestAnswer.share) {
              next.bestAnswer = {
                text: r.answer.canonical,
                share: r.answer.share,
                tier: r.answer.tier,
                points: r.points,
                question: summary.questionTexts[r.questionId] ?? '',
                at: summary.endedAt,
              }
            }
          } else {
            next.currentStreak = 0
          }
          const cs = next.categoryStats[r.category] ?? { answered: 0, correct: 0, points: 0 }
          cs.answered += 1
          if (r.answer) cs.correct += 1
          cs.points += r.points
          next.categoryStats[r.category] = cs
        }

        next.history = [summary, ...next.history].slice(0, 60)
        if (summary.mode === 'daily' && summary.dailyKey) {
          next.dailies[summary.dailyKey] = {
            score: summary.score,
            correct: summary.correct,
            total: summary.total,
            tiers: summary.results.map((r) => r.answer?.tier ?? null),
          }
        }
        next.leaderboard = [
          ...next.leaderboard,
          {
            id: summary.id,
            name: next.name,
            mode: summary.mode,
            score: summary.score,
            correct: summary.correct,
            total: summary.total,
            dailyKey: summary.dailyKey,
            board: summary.expeditionId ?? (summary.categories ? [...summary.categories].sort().join(',') : undefined),
            at: summary.endedAt,
          },
        ]
          .sort((a, b) => b.score - a.score)
          .slice(0, 300)

        const newAchievements: string[] = []
        for (const a of ACHIEVEMENTS) {
          if (!next.achievements[a.id] && a.check(next, summary)) {
            next.achievements[a.id] = Date.now()
            newAchievements.push(a.id)
          }
        }

        set(next)
        return {
          newAchievements,
          xpGained,
          levelBefore,
          levelAfter: levelForXp(next.xp),
          personalBest: summary.completed && summary.score > prevBest && summary.score > 0,
        }
      },

      markSeen(ids) {
        set((s) => ({ recentQuestionIds: [...ids, ...s.recentQuestionIds.filter((x) => !ids.includes(x))].slice(0, 1500) }))
      },
      setName(name) {
        const clean = name.replace(/\s+/g, ' ').trim().slice(0, 20)
        if (clean) set({ name: clean })
      },
      setTheme(theme) {
        set({ theme })
      },
      updateSettings(patch) {
        set((s) => ({ settings: { ...s.settings, ...patch } }))
      },
      setOnboarded() {
        set({ onboarded: true })
      },
      importProfile(data) {
        const legacy = data && typeof data.tierCounts === 'object' && 'common' in (data.tierCounts as object)
        const base = freshProfile()
        const m = migrateProfile(data, legacy ? 1 : 2)
        set({ ...base, ...m, bests: { ...base.bests, ...m.bests }, tierCounts: { ...base.tierCounts, ...m.tierCounts }, settings: { ...base.settings, ...m.settings } })
      },
      resetProgress() {
        const keepName = get().name
        set({ ...freshProfile(), name: keepName, onboarded: true })
      },
    }),
    {
      name: 'abyss-profile-v1',
      version: 2,
      storage: createJSONStorage(() => safeStorage),
      migrate: (persisted, version) => migrateProfile(persisted, version) as ProfileStore,
      merge: (persisted, current) => {
        const base = freshProfile()
        const p = (persisted ?? {}) as Partial<ProfileData>
        return {
          ...current,
          ...base,
          ...p,
          bests: { ...base.bests, ...p.bests },
          tierCounts: { ...base.tierCounts, ...p.tierCounts },
          settings: { ...base.settings, ...p.settings },
          modeCounts: { ...p.modeCounts },
        }
      },
    },
  ),
)

export function stripActions(s: ProfileStore | ProfileData): ProfileData {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { recordGame, markSeen, setName, setTheme, updateSettings, setOnboarded, importProfile, resetProgress, ...data } = s as ProfileStore
  return data
}

export const bestFor = (mode: GameMode) => useProfile.getState().bests[mode] ?? 0
