/**
 * Question database tool.
 *
 *   npm run db              → report: totals, per-category counts, problems
 *   npm run db -- file.json → validate an import file (array of QuestionDef)
 *                             against the schema and the existing database
 *
 * Exits non-zero when any problem is found, so it can gate CI.
 */
import { readFileSync } from 'node:fs'
import { ALL_QUESTION_DEFS } from '../src/data'
import { compileQuestion } from '../src/engine/compile'
import { matchAnswer } from '../src/engine/matcher'
import { normalize } from '../src/engine/normalize'
import { CATEGORIES, type QuestionDef } from '../src/engine/types'

const DIFFICULTIES = ['easy', 'medium', 'hard']

function check(defs: QuestionDef[], existing: QuestionDef[] = []): string[] {
  const problems: string[] = []
  const ids = new Set(existing.map((d) => d.id))
  const texts = new Map(existing.map((d) => [normalize(d.text), d.id]))
  for (const d of defs) {
    const where = d.id ?? '(no id)'
    if (!d.id || typeof d.id !== 'string') problems.push(`${where}: missing id`)
    if (ids.has(d.id)) problems.push(`${where}: duplicate id`)
    ids.add(d.id)
    if (!CATEGORIES.includes(d.category)) problems.push(`${where}: unknown category "${d.category}"`)
    if (!DIFFICULTIES.includes(d.difficulty)) problems.push(`${where}: bad difficulty "${d.difficulty}"`)
    if (!d.text || d.text.length < 9) problems.push(`${where}: question text too short`)
    const t = normalize(d.text ?? '')
    if (texts.has(t)) problems.push(`${where}: same wording as ${texts.get(t)}`)
    texts.set(t, d.id)
    if (!Array.isArray(d.answers) || d.answers.length < 3) {
      problems.push(`${where}: needs at least 3 answers`)
      continue
    }
    const canon = new Set<string>()
    for (const raw of d.answers) {
      const c = normalize(raw.split('::')[0].split('|')[0])
      if (canon.has(c)) problems.push(`${where}: answer "${raw}" is listed twice`)
      canon.add(c)
    }
    const q = compileQuestion(d)
    const owner = new Map<string, string>()
    for (const a of q.answers) {
      if (!a.keys.length) problems.push(`${where}: "${a.canonical}" normalises to nothing`)
      for (const k of a.keys) {
        const prev = owner.get(k)
        if (prev && prev !== a.canonical) problems.push(`${where}: "${k}" matches both ${prev} and ${a.canonical}`)
        owner.set(k, a.canonical)
      }
      for (const name of [a.canonical, ...a.aliases]) {
        const m = matchAnswer(q, name)
        if (m.answer !== a) problems.push(`${where}: typing "${name}" does not give ${a.canonical}`)
      }
    }
  }
  return problems
}

const file = process.argv[2]
if (file) {
  const incoming = JSON.parse(readFileSync(file, 'utf8')) as QuestionDef[]
  const problems = check(incoming, ALL_QUESTION_DEFS)
  console.log(`Import ${file}: ${incoming.length} questions, ${problems.length} problems`)
  for (const p of problems) console.log('  ✗ ' + p)
  if (!problems.length) console.log('  ✓ ready: add these defs to a pack in src/data/packs and register it in src/data/index.ts')
  process.exit(problems.length ? 1 : 0)
}

const problems = check(ALL_QUESTION_DEFS)
const counts = new Map(CATEGORIES.map((c) => [c, 0]))
let answers = 0
let sourced = 0
for (const d of ALL_QUESTION_DEFS) {
  counts.set(d.category, (counts.get(d.category) ?? 0) + 1)
  answers += d.answers.length
  if (d.source) sourced++
}
console.log(`ABYSS question database: ${ALL_QUESTION_DEFS.length} questions, ${answers} answers, ${sourced} with a reference`)
for (const [c, n] of counts) console.log(`  ${c.padEnd(14)} ${String(n).padStart(4)}`)
console.log(problems.length ? `${problems.length} problems:` : 'No problems found.')
for (const p of problems) console.log('  ✗ ' + p)
process.exit(problems.length ? 1 : 0)
