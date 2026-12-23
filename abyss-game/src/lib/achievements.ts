import type { GameSummary, ProfileData } from '../state/profileTypes'
import { CATEGORIES } from '../engine/types'

export interface Achievement {
  id: string
  name: string
  description: string
  icon: string
  check: (p: ProfileData, last: GameSummary) => boolean
}

const answeredTiers = (g: GameSummary) => g.results.map((r) => r.answer?.tier).filter(Boolean)

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-dive', name: 'First Dive', description: 'Finish your first game.', icon: '🤿', check: (p) => p.gamesPlayed >= 1 },
  { id: 'rare-find', name: 'Rare Find', description: 'Give a Rare (or rarer) answer.', icon: '🐚', check: (_, g) => answeredTiers(g).some((t) => t === 'rare' || t === 'abyssal' || t === 'leviathan') },
  { id: 'epic-find', name: 'Deep Cut', description: 'Give an Abyssal answer.', icon: '🦑', check: (_, g) => answeredTiers(g).some((t) => t === 'abyssal' || t === 'leviathan') },
  { id: 'legendary', name: 'Leviathan Sighting', description: 'Give a Leviathan answer.', icon: '🐋', check: (_, g) => answeredTiers(g).includes('leviathan') },
  { id: 'perfect', name: 'Perfect Descent', description: 'Answer all 7 questions correctly in one 7-question dive.', icon: '💎', check: (_, g) => g.mode !== 'endless' && g.total === 7 && g.correct === 7 },
  { id: 'score-400', name: 'Pressure Rising', description: 'Reach 3,000 m in one 7-question dive.', icon: '🌊', check: (_, g) => g.mode !== 'endless' && g.score >= 300 },
  { id: 'depth-5000', name: 'Crush Depth', description: 'Reach 5,000 m in one dive.', icon: '⚓', check: (_, g) => g.score >= 500 },
  { id: 'persistent', name: 'Persistence', description: 'Get a question right after 3 or more wrong guesses.', icon: '🪝', check: (_, g) => g.results.some((r) => r.answer && (r.attempts?.length ?? 0) >= 3) },
  { id: 'first-try', name: 'Sharpshooter', description: 'Answer all 7 questions correctly with no wrong guesses.', icon: '🎯', check: (_, g) => g.total === 7 && g.correct === 7 && g.results.every((r) => !(r.attempts?.length)) },
  { id: 'specialist', name: 'Specialist', description: 'Finish a Category Dive.', icon: '🗂️', check: (_, g) => g.mode === 'category' && g.completed },
  { id: 'explorer', name: 'Expedition Leader', description: 'Finish a themed expedition.', icon: '🧭', check: (_, g) => g.mode === 'expedition' && g.completed },
  { id: 'streak-10', name: 'Current Rider', description: 'Get 10 correct answers in a row.', icon: '🔥', check: (p) => p.bestStreak >= 10 },
  { id: 'daily-first', name: 'Daily Diver', description: 'Complete a daily challenge.', icon: '📅', check: (_, g) => g.mode === 'daily' },
  { id: 'daily-3', name: 'Tidal Rhythm', description: 'Complete the daily dive 3 days in a row.', icon: '🌙', check: (p) => dailyStreak(p.dailies) >= 3 },
  { id: 'endless-15', name: 'Bottomless', description: 'Answer 15 questions correctly in one endless dive.', icon: '♾️', check: (_, g) => g.mode === 'endless' && g.correct >= 15 },
  { id: 'polymath', name: 'Polymath', description: 'Answer correctly in 15 different categories.', icon: '🧠', check: (p) => CATEGORIES.filter((c) => (p.categoryStats[c]?.correct ?? 0) > 0).length >= 15 },
  { id: 'quick', name: 'Reflexes', description: 'Answer correctly within 3 seconds.', icon: '⚡', check: (_, g) => g.results.some((r) => r.answer && r.timeUsed <= 3) },
  { id: 'veteran', name: 'Veteran Diver', description: 'Play 25 games.', icon: '🎖️', check: (p) => p.gamesPlayed >= 25 },
  { id: 'centurion', name: 'Centurion', description: 'Give 100 correct answers in total.', icon: '🏆', check: (p) => p.totalCorrect >= 100 },
]

/** Consecutive days (ending today or yesterday) with a completed daily. */
export function dailyStreak(dailies: Record<string, unknown>, today = new Date()): number {
  const has = (d: Date) => {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return k in dailies
  }
  const d = new Date(today)
  if (!has(d)) d.setDate(d.getDate() - 1)
  let streak = 0
  while (has(d)) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}
