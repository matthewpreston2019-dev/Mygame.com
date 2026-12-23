import { normalize } from './normalize'
import { estimateShares, OBSERVED_COUNTS } from './rarity'
import { pointsForTier, tierForAnswer } from './scoring'
import type { Answer, Question, QuestionDef } from './types'

/** Turn an authored QuestionDef into a playable Question with rarity data. */
export function compileQuestion(def: QuestionDef): Question {
  const shares = estimateShares(def.answers.length, def.zipf, OBSERVED_COUNTS.get(def.id))
  const strip = (def.strip ?? []).map((w) => normalize(w))
  const n = def.answers.length
  const answers: Answer[] = def.answers.map((raw, i) => {
    const [namesPart, note] = raw.split('::').map((s) => s.trim())
    const [canonical, ...aliases] = namesPart.split('|').map((s) => s.trim()).filter(Boolean)
    const names = [canonical, ...aliases]
    const keys = Array.from(new Set([...names.map((x) => normalize(x)), ...names.map((x) => normalize(x, strip))])).filter(Boolean)
    const share = shares[i]
    const tier = tierForAnswer(share, i + 1, n)
    return { canonical, aliases, keys, rank: i + 1, share, points: pointsForTier(tier), tier, ...(note ? { note } : {}) }
  })
  const index = new Map<string, Answer>()
  for (const a of answers) for (const k of a.keys) if (!index.has(k)) index.set(k, a)
  return {
    id: def.id,
    category: def.category,
    text: def.text,
    difficulty: def.difficulty,
    answers,
    fact: def.fact,
    strip,
    source: def.source,
    tags: def.tags ?? [],
    index,
  }
}
