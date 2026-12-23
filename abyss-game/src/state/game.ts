import { create } from 'zustand'
import { EXPEDITIONS, expeditionPool } from '../engine/expeditions'
import { inputKey, matchAnswer, suggestAnswer } from '../engine/matcher'
import { dailyQuestions, endlessQueue, pickQuestions, QUESTIONS } from '../engine/questionBank'
import { dateKey } from '../engine/rng'
import { SCORING } from '../engine/scoring'
import type { Category, GameMode, Question, RoundResult } from '../engine/types'
import { CATEGORIES } from '../engine/types'
import { play } from '../lib/audio'
import { useProfile, type RecordOutcome } from './profile'
import type { GameSummary } from './profileTypes'

/**
 * Game flow state machine:
 *   idle → intro → question → reveal → (intro → question → reveal)* → over
 *
 * While in `question`, wrong answers do NOT end the question: they are
 * recorded as attempts, feedback is shown, and the same countdown keeps
 * running. The question ends on a correct answer or when time runs out.
 * Every transition is guarded by the current phase so double submits, late
 * timer callbacks or rapid key presses can never corrupt a run.
 */
export type Phase = 'idle' | 'intro' | 'question' | 'reveal' | 'over'

export type SubmitOutcome = 'empty' | 'correct' | 'wrong' | 'repeat' | 'ignored'

export interface Feedback {
  kind: 'wrong' | 'repeat'
  input: string
  suggestion?: string
  /** Increments on every feedback so the UI can re-trigger its animation. */
  seq: number
}

export interface StartOptions {
  categories?: Category[]
  expeditionId?: string
  /** Practice only: run the 25 s timer (default true). */
  timed?: boolean
}

interface GameState {
  mode: GameMode
  categories: Category[]
  expeditionId?: string
  questions: Question[]
  index: number
  phase: Phase
  results: RoundResult[]
  lives: number
  /** Epoch ms when the current question times out (Infinity when untimed). */
  deadline: number
  timed: boolean
  questionStartedAt: number
  /** Remaining ms while paused, otherwise null. */
  paused: number | null
  attempts: string[]
  feedback: Feedback | null
  dailyKey?: string
  summary: GameSummary | null
  outcome: RecordOutcome | null

  start: (mode: GameMode, opts?: StartOptions) => boolean
  beginQuestion: () => void
  submit: (input: string) => SubmitOutcome
  timeout: () => void
  giveUp: () => void
  next: () => void
  pause: () => void
  resume: () => void
  abandon: () => void
  reset: () => void
}

const QUESTION_MS = SCORING.secondsPerQuestion * 1000

const initial = {
  mode: 'standard' as GameMode,
  categories: [...CATEGORIES] as Category[],
  expeditionId: undefined as string | undefined,
  questions: [] as Question[],
  index: 0,
  phase: 'idle' as Phase,
  results: [] as RoundResult[],
  lives: SCORING.endlessLives,
  deadline: 0,
  timed: true,
  questionStartedAt: 0,
  paused: null as number | null,
  attempts: [] as string[],
  feedback: null as Feedback | null,
  dailyKey: undefined as string | undefined,
  summary: null as GameSummary | null,
  outcome: null as RecordOutcome | null,
}

let feedbackSeq = 0

function longestStreak(results: RoundResult[]): number {
  let best = 0
  let cur = 0
  for (const r of results) {
    cur = r.answer ? cur + 1 : 0
    best = Math.max(best, cur)
  }
  return best
}

export const isRanked = (mode: GameMode) => mode !== 'practice'

export const useGame = create<GameState>()((set, get) => ({
  ...initial,

  start(mode, opts = {}) {
    const profile = useProfile.getState()
    const seen = profile.recentQuestionIds
    let categories = opts.categories?.length ? opts.categories : [...CATEGORIES]
    let questions: Question[]
    let key: string | undefined
    let expeditionId: string | undefined
    if (mode === 'daily') {
      key = dateKey()
      if (profile.dailies[key]) return false // one official attempt per day
      questions = dailyQuestions(key)
      categories = [...CATEGORIES]
    } else if (mode === 'endless') {
      questions = endlessQueue(categories, seen)
    } else if (mode === 'expedition') {
      const ex = EXPEDITIONS.find((e) => e.id === opts.expeditionId)
      if (!ex) return false
      expeditionId = ex.id
      questions = pickQuestions({ pool: expeditionPool(ex), seen })
    } else {
      questions = pickQuestions({ categories, seen })
    }
    if (!questions.length) return false
    const timed = mode === 'practice' ? opts.timed !== false : true
    set({ ...initial, mode, categories, expeditionId, questions, dailyKey: key, timed, phase: 'intro' })
    return true
  },

  beginQuestion() {
    const s = get()
    if (s.phase !== 'intro') return
    const now = Date.now()
    set({
      phase: 'question',
      deadline: s.timed ? now + QUESTION_MS : Infinity,
      questionStartedAt: now,
      paused: null,
      attempts: [],
      feedback: null,
    })
  },

  submit(input) {
    const s = get()
    if (s.phase !== 'question' || s.paused !== null) return 'ignored'
    const q = s.questions[s.index]
    if (!q) return 'ignored'
    const trimmed = input.trim().slice(0, 80)
    if (!trimmed) return 'empty'
    const match = matchAnswer(q, trimmed)
    if (match.answer) {
      const result: RoundResult = {
        questionId: q.id,
        category: q.category,
        input: trimmed,
        answer: match.answer,
        points: match.answer.points,
        timedOut: false,
        timeUsed: elapsedSeconds(s),
        attempts: s.attempts,
      }
      set({ phase: 'reveal', results: [...s.results, result], feedback: null })
      const tier = match.answer.tier
      play(tier === 'leviathan' ? 'legendary' : tier === 'abyssal' || tier === 'rare' ? 'rare' : 'correct')
      return 'correct'
    }
    // Wrong: keep the question open. Block identical repeats of a failed answer.
    const key = inputKey(q, trimmed)
    const repeat = s.attempts.some((a) => inputKey(q, a) === key)
    const suggestion = repeat ? undefined : suggestAnswer(q, trimmed)?.canonical
    set({
      attempts: repeat ? s.attempts : [...s.attempts, trimmed].slice(-30),
      feedback: { kind: repeat ? 'repeat' : 'wrong', input: trimmed, suggestion, seq: ++feedbackSeq },
    })
    play('wrong')
    return repeat ? 'repeat' : 'wrong'
  },

  timeout() {
    const s = get()
    if (s.phase !== 'question' || s.paused !== null) return
    if (s.timed && Date.now() < s.deadline - 250) return // stale timer callback
    endUnanswered(true)
  },

  giveUp() {
    const s = get()
    if (s.phase !== 'question' || s.mode !== 'practice') return
    endUnanswered(false)
  },

  next() {
    const s = get()
    if (s.phase !== 'reveal') return
    const isOver = s.mode === 'endless' ? s.lives <= 0 || s.index + 1 >= s.questions.length : s.index + 1 >= s.questions.length
    if (isOver) {
      finish(true)
      return
    }
    set({ index: s.index + 1, phase: 'intro', feedback: null })
  },

  pause() {
    const s = get()
    if (s.phase !== 'question' || s.paused !== null || !s.timed) return
    set({ paused: Math.max(0, s.deadline - Date.now()) })
  },

  resume() {
    const s = get()
    if (s.paused === null) return
    const now = Date.now()
    // Shift the start time too so "time used" excludes the pause.
    const usedBefore = QUESTION_MS - s.paused
    set({ deadline: now + s.paused, questionStartedAt: now - usedBefore, paused: null })
  },

  abandon() {
    const s = get()
    // A daily attempt counts once a question has been seen, so it can't be re-rolled.
    if (s.mode === 'daily' && (s.results.length > 0 || s.phase === 'question')) {
      if (s.phase === 'question') {
        const q = s.questions[s.index]
        const forfeit: RoundResult = { questionId: q.id, category: q.category, input: '', answer: null, points: 0, timedOut: false, timeUsed: 0, attempts: s.attempts }
        useGame.setState({ results: [...s.results, forfeit] })
      }
      finish(false)
      return
    }
    // Questions already shown count as seen, so quitting doesn't bring them straight back.
    const shown = s.questions.slice(0, s.index + (s.phase === 'question' || s.phase === 'reveal' ? 1 : 0))
    if (shown.length) useProfile.getState().markSeen(shown.map((q) => q.id))
    set({ ...initial })
  },

  reset() {
    set({ ...initial })
  },
}))

function elapsedSeconds(s: GameState): number {
  const e = (Date.now() - s.questionStartedAt) / 1000
  return Math.round(Math.min(s.timed ? SCORING.secondsPerQuestion : 3600, e) * 10) / 10
}

function endUnanswered(timedOut: boolean) {
  const s = useGame.getState()
  const q = s.questions[s.index]
  if (!q) return
  const result: RoundResult = {
    questionId: q.id,
    category: q.category,
    input: s.attempts[s.attempts.length - 1] ?? '',
    answer: null,
    points: 0,
    timedOut,
    timeUsed: elapsedSeconds(s),
    attempts: s.attempts,
  }
  const lives = s.mode === 'endless' ? s.lives - 1 : s.lives
  useGame.setState({ phase: 'reveal', results: [...s.results, result], lives, feedback: null })
  play('timeout')
}

function finish(completed: boolean) {
  const s = useGame.getState()
  const results = s.results
  const correct = results.filter((r) => r.answer).length
  const score = results.reduce((a, r) => a + r.points, 0)
  const asked = s.questions.slice(0, results.length)
  const summary: GameSummary = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    mode: s.mode,
    dailyKey: s.dailyKey,
    expeditionId: s.expeditionId,
    categories: s.mode === 'category' ? s.categories : undefined,
    score,
    correct,
    total: s.mode === 'endless' ? results.length : s.questions.length,
    results,
    questionTexts: Object.fromEntries(asked.map((q) => [q.id, q.text])),
    endedAt: Date.now(),
    completed,
    bestStreakInGame: longestStreak(results),
  }
  const profile = useProfile.getState()
  const outcome = profile.recordGame(summary)
  profile.markSeen(asked.map((q) => q.id))
  useGame.setState({ phase: 'over', summary, outcome })
  play('results')
  if (outcome.newAchievements.length) setTimeout(() => play('unlock'), 900)
}

/** Total questions in the bank (for UI copy). */
export const QUESTION_COUNT = QUESTIONS.length
