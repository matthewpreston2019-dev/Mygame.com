import { describe, expect, it } from 'vitest'
import { migrateProfile } from '../profile'


// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test inspects loosely-shaped saves
type Loose = Record<string, any>
describe('save migration', () => {
  it('maps v1 tier names onto the six new tiers', () => {
    const old = {
      tierCounts: { common: 5, uncommon: 4, rare: 3, epic: 2, legendary: 1 },
      bestAnswer: { text: 'Suriname', tier: 'legendary', points: 100 },
      history: [{ id: 'h1', score: 420, mode: 'standard', tiers: { common: 2, legendary: 1 } }],
      bests: { standard: 420 },
    }
    const m = migrateProfile(old, 1) as unknown as Loose
    expect(m.tierCounts.surface).toBe(5)
    expect(m.tierCounts.reef).toBe(4)
    expect(m.tierCounts.rare).toBe(3)
    expect(m.tierCounts.abyssal).toBe(2)
    expect(m.tierCounts.leviathan).toBe(1)
    expect(m.tierCounts.common).toBeUndefined()
    expect(m.bestAnswer.tier).toBe('leviathan')
    expect(m.bests.standard).toBe(420)
  })
  it('leaves an up-to-date save alone', () => {
    const cur = { tierCounts: { surface: 1, reef: 0, twilight: 0, rare: 0, abyssal: 0, leviathan: 0 } }
    const m = migrateProfile(cur, 2) as unknown as Loose
    expect(m.tierCounts.surface).toBe(1)
  })
})
