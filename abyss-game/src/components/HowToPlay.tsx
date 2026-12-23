import { depthForPoints, formatShare, SCORING, TIER_DEFS } from '../engine/scoring'
import type { RarityTier } from '../engine/types'
import { Button, Modal, RarityBadge } from './ui'

const EXAMPLE = 'Name a country in South America'
const EXAMPLES: Record<RarityTier, string> = {
  surface: 'Brazil',
  reef: 'Argentina',
  twilight: 'Peru',
  rare: 'Uruguay',
  abyssal: 'Paraguay',
  leviathan: 'Suriname',
}

export function HowToPlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="How to dive">
      <ol className="space-y-2 text-xl leading-tight text-ink/90">
        <li>
          <span className="font-semibold text-accent">1.</span> Each run has <b>{SCORING.questionsPerRun} questions</b> with many correct answers, like
          “Name a country in South America”.
        </li>
        <li>
          <span className="font-semibold text-accent">2.</span> You have <b>{SCORING.secondsPerQuestion} seconds</b> and <b>unlimited guesses</b>. A wrong answer doesn’t end the question: keep trying until you’re right or time runs out.
        </li>
        <li>
          <span className="font-semibold text-accent">3.</span> Correct answers score by <b>rarity</b>: the fewer people who’d think of it, the more it’s worth.
          Running out of time scores 0.
        </li>
        <li>
          <span className="font-semibold text-accent">4.</span> Every point sinks your diver <b>{SCORING.depthPerPoint} m</b>. Rare answers plunge you deep; reach the trench floor
          at {depthForPoints(SCORING.maxPoints * SCORING.questionsPerRun).toLocaleString('en-US')} m.
        </li>
      </ol>
      <div className="px-input mt-5 overflow-hidden">
        <div className="bg-white/5 px-3 py-1 text-base text-mist">e.g. “{EXAMPLE}”</div>
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 bg-white/5 px-3 py-1 text-base uppercase text-mist">
          <span>Example</span>
          <span>Tier</span>
          <span className="text-right">Pts</span>
          <span className="text-right">Depth</span>
        </div>
        {TIER_DEFS.map((t) => (
          <div key={t.tier} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 border-t border-white/5 px-3 py-1.5 text-xl">
            <span>{EXAMPLES[t.tier]}</span>
            <RarityBadge tier={t.tier} size="sm" />
            <span className="w-8 text-right font-semibold tabular-nums" style={{ color: t.color }}>
              {t.points}
            </span>
            <span className="w-16 text-right tabular-nums text-accent">{depthForPoints(t.points)}m</span>
          </div>
        ))}
      </div>
      <details className="mt-4 text-lg leading-tight text-mist">
        <summary className="cursor-pointer select-none text-ink/80">How rarity is decided</summary>
        <p className="mt-2">
          Every question’s answers are curated from most to least commonly given. That rank becomes an estimated share of divers (a Zipf curve), and
          the share sets the tier:{' '}
          {TIER_DEFS.map((t, i) => (
            <span key={t.tier}>
              <b style={{ color: t.color }}>{t.label}</b> {t.minShare > 0 ? `≥${formatShare(t.minShare)}` : 'below that, in the rarest 30%'}
              {i < TIER_DEFS.length - 1 ? ' · ' : '.'}
            </span>
          ))}{' '}
          Small typos, plurals, British/US spellings and common aliases are accepted. Shares are curated estimates, not live player data.
        </p>
      </details>
      <Button variant="primary" className="mt-6 w-full" onClick={onClose}>
        Got it — dive!
      </Button>
    </Modal>
  )
}
