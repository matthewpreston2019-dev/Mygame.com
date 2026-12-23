import { useMemo, useState } from 'react'
import { Button, ScreenShell, Toggle } from '../components/ui'
import { EXPEDITIONS, expeditionPool } from '../engine/expeditions'
import { CATEGORY_META, countByCategory } from '../engine/questionBank'
import { depthForPoints, SCORING } from '../engine/scoring'
import { CATEGORIES, type Category } from '../engine/types'
import { play } from '../lib/audio'
import { useGame } from '../state/game'
import { useProfile } from '../state/profile'
import { useUi } from '../state/ui'

type Tab = 'dive' | 'category' | 'practice' | 'expeditions'

export default function ModesScreen() {
  const go = useUi((s) => s.go)
  const start = useGame((s) => s.start)
  const bests = useProfile((s) => s.bests)
  const practiceTimer = useProfile((s) => s.settings.practiceTimer)
  const update = useProfile((s) => s.updateSettings)
  const [tab, setTab] = useState<Tab>('dive')
  const [picked, setPicked] = useState<Category[]>([])
  const counts = useMemo(countByCategory, [])
  const cats = CATEGORIES.filter((c) => counts[c] > 0)
  const pickedTotal = picked.reduce((a, c) => a + counts[c], 0)

  const launch = (ok: boolean) => {
    if (ok) {
      play('dive')
      go('game')
    }
  }
  const toggle = (c: Category) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]))

  const card = 'px-btn flex w-full items-center gap-3 px-3 py-3 text-left'
  const tabBtn = (id: Tab, label: string) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      aria-pressed={tab === id}
      className={`px-btn font-display flex-1 px-1 py-2 text-[8px] sm:text-[10px] ${tab === id ? '!bg-accent !text-[#04151c]' : ''}`}
    >
      {label}
    </button>
  )

  return (
    <ScreenShell title="Dive modes" subtitle="All modes are free and unlimited" onBack={() => go('menu')}>
      <div className="flex gap-2">{[tabBtn('dive', 'DIVES'), tabBtn('category', 'CATEGORY'), tabBtn('practice', 'PRACTICE'), tabBtn('expeditions', 'EXPEDITION')]}</div>

      {tab === 'dive' && (
        <div className="mt-5 space-y-3">
          <button className={card} onClick={() => launch(start('standard'))}>
            <span className="text-3xl">🌊</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="font-display block text-[10px] text-accent">UNLIMITED DIVE</span>
              <span className="block text-lg text-mist">7 random questions, unseen ones first. Play as often as you like.</span>
            </span>
            <span className="text-right text-base text-mist">best<br /><b className="text-ink">{depthForPoints(bests.standard).toLocaleString('en-US')}m</b></span>
          </button>
          <button className={card} onClick={() => launch(start('endless'))}>
            <span className="text-3xl">♾️</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="font-display block text-[10px] text-accent">ENDLESS</span>
              <span className="block text-lg text-mist">
                {SCORING.endlessLives} lives. Guess as often as you like while the timer runs; running out of time costs a life.
              </span>
            </span>
            <span className="text-right text-base text-mist">high<br /><b className="text-ink">{bests.endless}</b></span>
          </button>
          <button className={card} onClick={() => go('daily')}>
            <span className="text-3xl">📅</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="font-display block text-[10px] text-accent">DAILY DIVE</span>
              <span className="block text-lg text-mist">The same 7 questions for everyone today. One official attempt.</span>
            </span>
          </button>
        </div>
      )}

      {tab === 'category' && (
        <div className="mt-5">
          <p className="text-lg text-mist">Pick one or more categories. Ranked separately on the Category leaderboard.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {cats.map((c) => {
              const on = picked.includes(c)
              return (
                <button
                  key={c}
                  onClick={() => toggle(c)}
                  aria-pressed={on}
                  className={`px-btn flex items-center gap-2 px-2 py-2 text-left text-lg leading-tight ${on ? '!bg-accent !text-[#04151c]' : ''}`}
                >
                  <span>{CATEGORY_META[c].icon}</span>
                  <span className="min-w-0 flex-1 truncate">{CATEGORY_META[c].label}</span>
                  <span className="text-base opacity-70">{counts[c]}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => setPicked([...cats])}>
              All
            </Button>
            <Button size="sm" onClick={() => setPicked([])}>
              None
            </Button>
          </div>
          <Button variant="primary" size="lg" className="mt-4 w-full" disabled={!picked.length} onClick={() => launch(start('category', { categories: picked }))}>
            {picked.length ? `▼ DIVE · ${pickedTotal} QUESTIONS ▼` : 'PICK A CATEGORY'}
          </Button>
          {picked.length > 0 && pickedTotal < SCORING.questionsPerRun && <p className="mt-2 text-center text-base text-mist">Only {pickedTotal} questions in this selection, so the dive will be shorter.</p>}
        </div>
      )}

      {tab === 'practice' && (
        <div className="mt-5">
          <p className="text-lg text-mist">
            Unranked: no XP, stats or leaderboard entries. Guess freely, reveal any time, and read the explanations. Leave categories empty to practise
            everything.
          </p>
          <div className="px-box mt-3 px-3">
            <Toggle checked={practiceTimer} onChange={(v) => update({ practiceTimer: v })} label="Use the 25-second timer" description="Off: no clock, take as long as you need" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => toggle(c)}
                aria-pressed={picked.includes(c)}
                className={`px-btn flex items-center gap-2 px-2 py-2 text-left text-lg leading-tight ${picked.includes(c) ? '!bg-accent !text-[#04151c]' : ''}`}
              >
                <span>{CATEGORY_META[c].icon}</span>
                <span className="min-w-0 flex-1 truncate">{CATEGORY_META[c].label}</span>
              </button>
            ))}
          </div>
          <Button variant="primary" size="lg" className="mt-4 w-full" onClick={() => launch(start('practice', { categories: picked, timed: practiceTimer }))}>
            ▶ START PRACTICE
          </Button>
        </div>
      )}

      {tab === 'expeditions' && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {EXPEDITIONS.map((ex) => {
            const n = expeditionPool(ex).length
            return (
              <button key={ex.id} className={card} disabled={n === 0} onClick={() => launch(start('expedition', { expeditionId: ex.id }))}>
                <span className="text-3xl">{ex.icon}</span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="font-display block text-[10px] text-accent">{ex.name.toUpperCase()}</span>
                  <span className="block text-lg text-mist">{ex.blurb}</span>
                  <span className="block text-base text-mist/70">{n} questions</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </ScreenShell>
  )
}
