import { describe, expect, it } from 'vitest'
import { COUNTRIES } from '../../data/datasets/countries'
import { ELEMENTS } from '../../data/datasets/elements'
import { US_STATES } from '../../data/datasets/usStates'
import { matchAnswer } from '../matcher'
import { countByCategory, dailyQuestions, endlessQueue, pickQuestions, QUESTIONS } from '../questionBank'
import { CATEGORIES } from '../types'
import { EXPEDITIONS, expeditionPool } from '../expeditions'
import { MOVED_IDS } from '../../data/recategorise'

describe('question database', () => {
  it('has hundreds of questions across every category', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(500)
    const counts = countByCategory()
    for (const c of CATEGORIES) expect(counts[c], c).toBeGreaterThanOrEqual(7)
  })
  it('datasets are complete', () => {
    expect(ELEMENTS).toHaveLength(118)
    expect(new Set(ELEMENTS.map((e) => e.symbol)).size).toBe(118)
    expect(US_STATES).toHaveLength(50)
    expect(COUNTRIES.length).toBeGreaterThanOrEqual(195)
    const gen1 = QUESTIONS.find((q) => q.id === 'gam-gen1')!
    expect(gen1.answers).toHaveLength(151)
    expect(COUNTRIES.filter((c) => c.eu)).toHaveLength(27)
  })
  it('every question is well-formed', () => {
    const ids = new Set<string>()
    for (const q of QUESTIONS) {
      expect(ids.has(q.id), `duplicate id ${q.id}`).toBe(false)
      ids.add(q.id)
      expect(q.text.length).toBeGreaterThan(8)
      expect(q.answers.length, q.id).toBeGreaterThanOrEqual(3)
      for (const a of q.answers) expect(a.keys.length, `${q.id}: ${a.canonical}`).toBeGreaterThan(0)
    }
  })
  it('no two answers in a question share a match key', () => {
    const problems: string[] = []
    for (const q of QUESTIONS) {
      const seen = new Map<string, string>()
      for (const a of q.answers)
        for (const k of a.keys) {
          if (seen.has(k) && seen.get(k) !== a.canonical) problems.push(`${q.id}: "${k}" (${seen.get(k)} / ${a.canonical})`)
          seen.set(k, a.canonical)
        }
    }
    expect(problems).toEqual([])
  })
  it('no answer is listed twice and no two questions share wording', () => {
    const dupes: string[] = []
    const texts = new Map<string, string>()
    for (const q of QUESTIONS) {
      const t = q.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
      if (texts.has(t)) dupes.push(`${q.id} repeats ${texts.get(t)}`)
      texts.set(t, q.id)
      const names = new Set<string>()
      for (const a of q.answers) {
        const n = a.canonical.toLowerCase()
        if (names.has(n)) dupes.push(`${q.id}: ${a.canonical}`)
        names.add(n)
      }
    }
    expect(dupes).toEqual([])
  })
  it('every canonical answer and alias matches itself', () => {
    const failures: string[] = []
    for (const q of QUESTIONS)
      for (const a of q.answers)
        for (const name of [a.canonical, ...a.aliases]) {
          const m = matchAnswer(q, name)
          if (m.answer !== a) failures.push(`${q.id}: ${name} → ${m.answer?.canonical ?? 'none'}`)
        }
    expect(failures).toEqual([])
  })
})

describe('selection', () => {
  it('picks 7 distinct questions with varied categories', () => {
    const run = pickQuestions()
    expect(run).toHaveLength(7)
    expect(new Set(run.map((q) => q.id)).size).toBe(7)
    expect(new Set(run.map((q) => q.category)).size).toBeGreaterThanOrEqual(5)
  })
  it('respects category filters', () => {
    const run = pickQuestions({ categories: ['animals'] })
    expect(run.every((q) => q.category === 'animals')).toBe(true)
  })
  it('daily set is deterministic per date', () => {
    expect(dailyQuestions('2026-11-14').map((q) => q.id)).toEqual(dailyQuestions('2026-11-14').map((q) => q.id))
    expect(dailyQuestions('2026-11-14').map((q) => q.id)).not.toEqual(dailyQuestions('2026-11-15').map((q) => q.id))
  })
  it('endless queue covers the pool', () => {
    expect(endlessQueue().length).toBe(QUESTIONS.length)
  })
  it('category dive accepts several categories', () => {
    const run = pickQuestions({ categories: ['space', 'marine'] })
    expect(run.every((q) => q.category === 'space' || q.category === 'marine')).toBe(true)
  })
  it('unlimited play prefers unseen questions', () => {
    const seen = QUESTIONS.slice(0, QUESTIONS.length - 20).map((q) => q.id)
    const run = pickQuestions({ seen })
    expect(run.filter((q) => seen.includes(q.id))).toHaveLength(0)
  })
  it('a long unlimited session does not repeat until the pool runs out', () => {
    const seen: string[] = []
    for (let i = 0; i < 40; i++) {
      const run = pickQuestions({ seen })
      for (const q of run) {
        expect(seen.includes(q.id), `repeat ${q.id} in run ${i}`).toBe(false)
        seen.unshift(q.id)
      }
    }
  })
  it('every expedition has enough questions', () => {
    for (const ex of EXPEDITIONS) expect(expeditionPool(ex).length, ex.id).toBeGreaterThanOrEqual(7)
  })
  it('recategorise map points only at real questions', () => {
    const ids = new Set(QUESTIONS.map((q) => q.id))
    for (const id of MOVED_IDS) expect(ids.has(id), id).toBe(true)
  })
})
