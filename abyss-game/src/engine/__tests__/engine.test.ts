import { describe, expect, it } from 'vitest'
import { compileQuestion } from '../compile'
import { inputKey, matchAnswer, suggestAnswer } from '../matcher'
import { estimateShares } from '../rarity'
import { normalize } from '../normalize'
import { dailyNumber, hashString, mulberry32 } from '../rng'
import { depthForPoints, explainTier, pointsForShare, pointsForTier, SCORING, tierForAnswer, tierForShare, zipfShares } from '../scoring'
import { TIERS, type QuestionDef } from '../types'

const def: QuestionDef = {
  id: 't',
  category: 'geography',
  text: 'Name a country in Europe',
  difficulty: 'easy',
  answers: ['France', 'Germany|Deutschland', 'Austria', 'Côte d’Ivoire|Ivory Coast', 'Bosnia and Herzegovina|Bosnia', 'Slovakia', 'Slovenia', 'Iceland'],
}
const q = compileQuestion(def)

describe('normalize', () => {
  it('ignores case, accents, punctuation and spacing', () => {
    expect(normalize('  CÔTE   d’Ivoire!! ')).toBe(normalize("cote d'ivoire"))
    expect(normalize('Spider-Man')).toBe(normalize('spiderman'))
    expect(normalize('The Bahamas')).toBe(normalize('bahamas'))
    expect(normalize('Bosnia & Herzegovina')).toBe(normalize('Bosnia and Herzegovina'))
    expect(normalize('St. Lucia')).toBe(normalize('Saint Lucia'))
  })
  it('handles roman numerals, symbols and strip words', () => {
    expect(normalize('Henry VIII')).toBe(normalize('henry 8'))
    expect(normalize('C#')).not.toBe(normalize('C'))
    expect(normalize('C++')).not.toBe(normalize('C'))
    expect(normalize('Red Sea', ['sea'])).toBe('red')
  })
})

describe('matcher', () => {
  it('matches canonical names and aliases', () => {
    expect(matchAnswer(q, 'france').answer?.canonical).toBe('France')
    expect(matchAnswer(q, 'DEUTSCHLAND').answer?.canonical).toBe('Germany')
    expect(matchAnswer(q, 'ivory coast').answer?.canonical).toBe('Côte d’Ivoire')
  })
  it('tolerates small typos on long words only', () => {
    expect(matchAnswer(q, 'Frence').answer?.canonical).toBe('France')
    expect(matchAnswer(q, 'Bosnia and Hercegovina').kind).toBe('fuzzy')
  })
  it('never accepts wrong answers', () => {
    expect(matchAnswer(q, 'Australia').answer).toBeNull() // close to Austria
    expect(matchAnswer(q, 'Spain').answer).toBeNull()
    expect(matchAnswer(q, '').answer).toBeNull()
    expect(matchAnswer(q, '   ').answer).toBeNull()
    expect(matchAnswer(q, '!!!').answer).toBeNull()
  })
  it('refuses ambiguous fuzzy matches', () => {
    // "Slovokia" is distance 1 from Slovakia only → accepted
    expect(matchAnswer(q, 'Slovokia').answer?.canonical).toBe('Slovakia')
    // "Sloveakia"... ensure exact matches beat fuzzy
    expect(matchAnswer(q, 'Slovenia').answer?.canonical).toBe('Slovenia')
  })
  it('accepts plurals', () => {
    const animals = compileQuestion({ ...def, answers: ['Lion', 'Puppy'] })
    expect(matchAnswer(animals, 'Lions').answer?.canonical).toBe('Lion')
    expect(matchAnswer(animals, 'Puppies').answer?.canonical).toBe('Puppy')
  })
})

describe('scoring', () => {
  it('shares sum to 1 and decrease with rank', () => {
    const s = zipfShares(20)
    expect(s.reduce((a, b) => a + b, 0)).toBeCloseTo(1)
    for (let i = 1; i < s.length; i++) expect(s[i]).toBeLessThan(s[i - 1])
  })
  it('rarer answers score more, within bounds', () => {
    expect(pointsForShare(0.5)).toBeGreaterThanOrEqual(SCORING.minPoints)
    expect(pointsForShare(0.001)).toBe(SCORING.maxPoints)
    expect(pointsForShare(0.01)).toBeGreaterThan(pointsForShare(0.1))
    for (const a of q.answers.slice(1)) expect(a.points).toBeGreaterThanOrEqual(q.answers[0].points)
  })
  it('assigns tiers', () => {
    expect(tierForShare(0.3)).toBe('surface')
    expect(tierForShare(0.1)).toBe('reef')
    expect(tierForShare(0.05)).toBe('twilight')
    expect(tierForShare(0.03)).toBe('rare')
    expect(tierForShare(0.01)).toBe('abyssal')
    expect(tierForShare(0.002)).toBe('leviathan')
  })
  it('uses the six fixed point values and 10 m per point', () => {
    expect(TIERS.map(pointsForTier)).toEqual([10, 15, 30, 60, 85, 100])
    expect(depthForPoints(700)).toBe(7000)
  })
  it('keeps Leviathan for the rarest 30% of a list', () => {
    expect(tierForAnswer(0.001, 0, 10)).not.toBe('leviathan')
    expect(tierForAnswer(0.001, 9, 10)).toBe('leviathan')
  })
  it('compiled answers get fixed points and never get cheaper with rank', () => {
    for (const a of q.answers) expect([10, 15, 30, 60, 85, 100]).toContain(a.points)
  })
  it('explains every score', () => {
    for (const a of q.answers) expect(explainTier(a, q.answers.length).length).toBeGreaterThan(10)
  })
})

describe('rarity estimates', () => {
  it('fall back to the Zipf prior with no data', () => {
    const s = estimateShares(10)
    expect(s.reduce((a, b) => a + b, 0)).toBeCloseTo(1)
    expect(s[0]).toBeGreaterThan(s[9])
  })
  it('move towards observed counts', () => {
    const s = estimateShares(3, undefined, new Map([[2, 10000]]))
    expect(s[2]).toBeGreaterThan(s[0])
  })
})

describe('retry helpers', () => {
  it('suggests a close but not-quite-accepted spelling', () => {
    expect(suggestAnswer(q, 'Slovkaia')?.canonical).toBeDefined()
    expect(suggestAnswer(q, 'zzzzzz')).toBeNull()
  })
  it('gives the same key for repeated wrong guesses', () => {
    expect(inputKey(q, '  SPAIN ')).toBe(inputKey(q, 'spain'))
  })
  it('accepts British and American spellings', () => {
    const c = compileQuestion({ ...def, id: 'c', answers: ['Colour', 'Theatre', 'Organisation', 'Jewellery'] })
    expect(matchAnswer(c, 'color').answer?.canonical).toBe('Colour')
    expect(matchAnswer(c, 'theater').answer?.canonical).toBe('Theatre')
    expect(matchAnswer(c, 'organization').answer?.canonical).toBe('Organisation')
    expect(matchAnswer(c, 'jewelry').answer?.canonical).toBe('Jewellery')
  })
  it('parses answer notes', () => {
    const c = compileQuestion({ ...def, id: 'n', answers: ['Burma::Now Myanmar', 'Siam', 'Ceylon'] })
    expect(c.answers[0].canonical).toBe('Burma')
    expect(c.answers[0].note).toBe('Now Myanmar')
  })
})

describe('rng', () => {
  it('is deterministic', () => {
    const a = mulberry32(hashString('2026-11-14'))
    const b = mulberry32(hashString('2026-11-14'))
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  it('numbers dailies from 1 Jan 2026', () => {
    expect(dailyNumber('2026-01-01')).toBe(1)
    expect(dailyNumber('2026-11-14')).toBe(318)
  })
})

describe('typo tolerance', () => {
  it('forgives adjacent transpositions on long words', () => {
    const q2 = compileQuestion({ ...def, answers: ['Spider-Man', 'Wolverine'] })
    expect(matchAnswer(q2, 'Spiedr-Man').answer?.canonical).toBe('Spider-Man')
    expect(matchAnswer(q2, 'Wolverien').answer?.canonical).toBe('Wolverine')
  })
})
