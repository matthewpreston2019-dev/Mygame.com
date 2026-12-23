import { ALL_QUESTION_DEFS } from '../data'
import { compileQuestion } from './compile'
import { dateKey, hashString, mulberry32, shuffle } from './rng'
import { SCORING } from './scoring'
import type { Category, Difficulty, Question } from './types'
import { CATEGORIES } from './types'

export const QUESTIONS: Question[] = ALL_QUESTION_DEFS.map(compileQuestion)
const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]))

export const getQuestion = (id: string) => BY_ID.get(id)

export const CATEGORY_META: Record<Category, { label: string; icon: string }> = {
  geography: { label: 'Geography', icon: '🌍' },
  capitals: { label: 'Countries & Capitals', icon: '🏳️' },
  animals: { label: 'Animals', icon: '🦊' },
  marine: { label: 'Marine Life', icon: '🐙' },
  nature: { label: 'Nature', icon: '🌿' },
  science: { label: 'Science', icon: '🧪' },
  space: { label: 'Space', icon: '🪐' },
  anatomy: { label: 'Human Anatomy', icon: '🫀' },
  history: { label: 'History', icon: '📜' },
  ancient: { label: 'Ancient Civilisations', icon: '🏺' },
  mythology: { label: 'Mythology', icon: '⚡' },
  sports: { label: 'Other Sports', icon: '🏅' },
  football: { label: 'Football', icon: '⚽' },
  basketball: { label: 'Basketball', icon: '🏀' },
  gaming: { label: 'Gaming', icon: '🎮' },
  minecraft: { label: 'Minecraft', icon: '⛏️' },
  entertainment: { label: 'Pop Culture', icon: '🎭' },
  movies: { label: 'Movies', icon: '🎬' },
  tv: { label: 'TV', icon: '📺' },
  music: { label: 'Music', icon: '🎵' },
  literature: { label: 'Literature', icon: '📚' },
  food: { label: 'Food & Drink', icon: '🍜' },
  tech: { label: 'Technology', icon: '💻' },
  inventions: { label: 'Inventions', icon: '💡' },
  architecture: { label: 'Architecture', icon: '🏛️' },
  vehicles: { label: 'Vehicles', icon: '🚗' },
  people: { label: 'Famous People', icon: '⭐' },
  internet: { label: 'Internet Culture', icon: '🌐' },
  seasonal: { label: 'Christmas & Seasonal', icon: '🎄' },
  misc: { label: 'General Knowledge', icon: '🧭' },
  unusual: { label: 'Unusual Facts', icon: '🦄' },
}

export function countByCategory(): Record<Category, number> {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>
  for (const q of QUESTIONS) out[q.category]++
  return out
}

/** Categories that actually have enough questions to play. */
export const PLAYABLE_CATEGORIES = CATEGORIES.filter((c) => countByCategory()[c] >= 1)

/** Difficulty curve for a 7-question run: warm up, then dive deeper. */
const CURVE: Difficulty[] = ['easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard']
const ORDER: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 }

interface PickOptions {
  categories?: readonly Category[]
  /** Explicit pool (e.g. a themed expedition); overrides categories. */
  pool?: Question[]
  count?: number
  rand?: () => number
  /** Recently played ids, most recent first. Unseen questions are preferred,
   *  then the ones seen longest ago. */
  seen?: readonly string[]
}

/** Shuffle, then stable-sort by staleness: unseen first, then oldest seen. */
function freshnessOrder(pool: Question[], seen: readonly string[], rand: () => number): Question[] {
  const age = new Map<string, number>()
  seen.forEach((id, i) => age.set(id, i))
  const shuffled = shuffle(pool, rand)
  return shuffled
    .map((q, i) => ({ q, i, a: age.has(q.id) ? seen.length - (age.get(q.id) ?? 0) : -1 }))
    .sort((x, y) => x.a - y.a || x.i - y.i)
    .map((x) => x.q)
}

/**
 * Pick a run of questions following the difficulty curve, spreading
 * categories as evenly as possible and preferring unseen questions.
 */
export function pickQuestions({ categories = CATEGORIES, pool, count = SCORING.questionsPerRun, rand = Math.random, seen = [] }: PickOptions = {}): Question[] {
  const base = pool ?? QUESTIONS.filter((q) => categories.includes(q.category))
  if (!base.length) return []
  // Only consider the freshest slice, wide enough to satisfy the curve.
  const ordered = freshnessOrder(base, seen, rand)
  // If enough unseen questions remain, never let a seen one into the window.
  const seenSet = new Set(seen)
  const unseen = ordered.findIndex((q) => seenSet.has(q.id))
  const unseenCount = unseen === -1 ? ordered.length : unseen
  let size = Math.max(count * 4, Math.min(ordered.length, 40))
  if (unseenCount >= count) size = Math.min(size, unseenCount)
  const window = ordered.slice(0, size)
  const cats = Array.from(new Set(window.map((q) => q.category)))
  const chosen: Question[] = []
  const used = new Set<string>()
  const usedCats = new Map<Category, number>()

  for (let i = 0; i < Math.min(count, window.length); i++) {
    const want = CURVE[Math.min(i, CURVE.length - 1)]
    const minCatUse = Math.min(...cats.map((c) => usedCats.get(c) ?? 0))
    let pick: Question | undefined
    let best = -1
    for (const q of window) {
      if (used.has(q.id)) continue
      let score = 0
      if (q.difficulty === want) score += 2
      if ((usedCats.get(q.category) ?? 0) === minCatUse) score += 3
      if (score > best) {
        best = score
        pick = q
      }
    }
    if (!pick) break
    chosen.push(pick)
    used.add(pick.id)
    usedCats.set(pick.category, (usedCats.get(pick.category) ?? 0) + 1)
  }
  // Present in difficulty order for a satisfying descent.
  return chosen.sort((a, b) => ORDER[a.difficulty] - ORDER[b.difficulty])
}

/** The daily set: identical for every player on the same calendar date. */
export function dailyQuestions(key = dateKey()): Question[] {
  return pickQuestions({ rand: mulberry32(hashString(`abyss-daily-${key}`)) })
}

/** Endless mode: a long queue, unseen first, that gets harder as it goes. */
export function endlessQueue(categories: readonly Category[] = CATEGORIES, seen: readonly string[] = []): Question[] {
  const ordered = freshnessOrder(
    QUESTIONS.filter((q) => categories.includes(q.category)),
    seen,
    Math.random,
  )
  const buckets: Record<Difficulty, Question[]> = { easy: [], medium: [], hard: [] }
  for (const q of ordered) buckets[q.difficulty].push(q)
  const pattern: Difficulty[] = ['easy', 'easy', 'medium', 'easy', 'medium', 'medium', 'hard', 'medium', 'hard', 'hard']
  const queue: Question[] = []
  for (let i = 0; queue.length < ordered.length; i++) {
    const want = i < pattern.length ? pattern[i] : (['medium', 'hard', 'hard'] as Difficulty[])[i % 3]
    const q = buckets[want].shift() ?? buckets.hard.shift() ?? buckets.medium.shift() ?? buckets.easy.shift()
    if (q) queue.push(q)
  }
  return queue
}
