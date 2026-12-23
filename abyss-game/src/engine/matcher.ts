import { levenshtein, normalize, singularize, typoTolerance } from './normalize'
import type { Answer, MatchResult, Question } from './types'

/** Normalized comparison key for an input, honouring the question's filler words. */
export function inputKey(question: Question, input: string): string {
  const full = normalize(input)
  return question.strip.length ? normalize(input, question.strip) || full : full
}

/**
 * Match player input against a question's accepted answers.
 * Order of precedence:
 *   1. exact normalized match on canonical name or alias (Map lookup)
 *   2. singular/plural variant of the input
 *   3. typo-tolerant match (same first letter, small edit distance, unique)
 * Only this question's answers are searched, and only on submit.
 */
export function matchAnswer(question: Question, input: string): MatchResult {
  const full = normalize(input)
  const key = inputKey(question, input)
  if (!key) return { answer: null, kind: 'none' }

  const exact = question.index.get(full) ?? question.index.get(key)
  if (exact) return { answer: exact, kind: 'exact' }
  for (const v of [...singularize(key), ...singularize(full)]) {
    const a = question.index.get(v)
    if (a) return { answer: a, kind: 'exact' }
  }

  const tol = typoTolerance(key.length)
  if (tol === 0) return { answer: null, kind: 'none' }
  let best: { a: Answer; dist: number } | null = null
  let tie = false
  for (const a of question.answers) {
    for (const k of a.keys) {
      if (k[0] !== key[0]) continue
      const allowed = Math.min(tol, typoTolerance(k.length))
      const d = levenshtein(key, k, allowed)
      if (d > allowed) continue
      if (!best || d < best.dist) {
        best = { a, dist: d }
        tie = false
      } else if (d === best.dist && best.a !== a) tie = true
    }
  }
  if (best && !tie) return { answer: best.a, kind: 'fuzzy' }
  return { answer: null, kind: 'none' }
}

/**
 * "Did you mean…?" for a near miss that was too far off (or ambiguous) to
 * accept automatically: one extra edit beyond the tolerance, any first letter.
 * Returns null unless exactly one answer is that close.
 */
export function suggestAnswer(question: Question, input: string): Answer | null {
  const key = inputKey(question, input)
  if (key.length < 4) return null
  const limit = typoTolerance(key.length) + 1
  let best: Answer | null = null
  let bestD = Infinity
  let tie = false
  for (const a of question.answers) {
    let d = Infinity
    for (const k of a.keys) d = Math.min(d, levenshtein(key, k, limit))
    if (d > limit) continue
    if (d < bestD) {
      best = a
      bestD = d
      tie = false
    } else if (d === bestD && best !== a) tie = true
  }
  return tie ? null : best
}
