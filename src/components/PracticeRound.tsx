import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { KANJI_ORDER } from '../data/kanji'
import { useStore } from '../lib/store'
import { navigate } from '../lib/router'
import { retrievability } from '../lib/srs'
import { XP } from '../lib/gamification'
import { sfx, buzz } from '../lib/feedback'
import { SessionHeader } from './Session'
import { Mo } from './Mo'
import { Confetti, TopBar } from './ui'

export const ROUND_SIZE = 10
const BEGINNER_POOL = 30

/** Kanji für eine Übung: gelernte, bei zu wenig Stoff ergänzt um die ersten Anfänger-Kanji. */
export function usePracticePool(enough: (pool: string[]) => boolean) {
  return useMemo(() => {
    const progress = useStore.getState().progress
    const learned = Object.keys(progress)
    const pool = enough(learned) ? learned : [...new Set([...learned, ...KANJI_ORDER.slice(0, BEGINNER_POOL)])]
    const weight = (c: string) => 0.15 + (progress[c] ? 1 - retrievability(progress[c].card) : 0)
    return { pool, weight }
  }, [])
}

export interface TaskProps<T> {
  item: T
  /** null = noch nicht beantwortet */
  answer: boolean | null
  onAnswer: (ok: boolean) => void
  onNext: () => void
}

interface RoundProps<T> {
  title: string
  build: () => T[]
  children: (p: TaskProps<T>) => ReactNode
}

/** Übungsrunde ohne Einfluss auf die Planung: Falsches kommt am Ende der Runde einmal wieder. */
export function PracticeRound<T>(props: RoundProps<T>) {
  const [round, setRound] = useState(0)
  return <Round key={round} {...props} onAgain={() => setRound((r) => r + 1)} />
}

function Round<T>({ title, build, children, onAgain }: RoundProps<T> & { onAgain: () => void }) {
  const [items, setItems] = useState(() => build().map((item) => ({ item, retry: false })))
  const [i, setI] = useState(0)
  const [answer, setAnswer] = useState<boolean | null>(null)
  const [combo, setCombo] = useState(0)
  const [done, setDone] = useState(false)
  const st = useRef({ right: 0, total: 0, xp: 0, best: 0, mistakes: 0 })

  const onAnswer = (ok: boolean) => {
    if (answer !== null) return
    const cur = items[i]
    const s = st.current
    if (!cur.retry) {
      s.total++
      if (ok) s.right++
    }
    if (ok) {
      sfx.correct()
      buzz.ok()
      const c = combo + 1
      setCombo(c)
      s.best = Math.max(s.best, c)
      if (c >= 3) sfx.combo(c)
      s.xp += XP.reviewCorrect + (c >= 5 ? XP.comboBonus : 0)
    } else {
      sfx.wrong()
      buzz.bad()
      s.mistakes++
      setCombo(0)
      if (!cur.retry) setItems((l) => [...l, { item: cur.item, retry: true }])
    }
    setAnswer(ok)
  }

  const onNext = useCallback(() => {
    if (i + 1 < items.length) {
      setAnswer(null)
      setI(i + 1)
      return
    }
    const s = st.current
    const store = useStore.getState()
    store.finishSession({ perfect: s.mistakes === 0, combo: s.best, count: s.total })
    store.addXp(s.xp)
    sfx.complete()
    buzz.win()
    setDone(true)
  }, [i, items.length])

  if (items.length === 0)
    return (
      <main className="screen full">
        <TopBar title={title} close onBack={() => navigate('/spiele', { replace: true })} />
        <div className="center stack" style={{ alignItems: 'center', margin: 'auto 0' }}>
          <Mo mood="think" size={140} />
          <p className="muted">Dafür reichen deine Kanji noch nicht. Lerne noch ein paar im Lernpfad.</p>
        </div>
      </main>
    )

  if (done) {
    const s = st.current
    const acc = s.total ? s.right / s.total : 1
    return (
      <main className="screen full lesson-done">
        <div className="spacer" />
        <div className="center stack" style={{ alignItems: 'center' }}>
          <Mo mood={acc >= 0.9 ? 'cheer' : acc >= 0.6 ? 'happy' : 'think'} size={140} />
          <h1 className="title">
            {acc === 1 ? 'Fehlerfrei! Wahnsinn!' : acc >= 0.8 ? 'Starke Runde!' : acc >= 0.5 ? 'Gut gemacht!' : 'Dranbleiben lohnt sich!'}
          </h1>
          <p className="muted">
            {title} · {s.right} von {s.total} auf Anhieb richtig
          </p>
        </div>
        <div className="result-tiles">
          <div className="tile gold">
            <span className="tiny bold">XP</span>
            <b>+{s.xp}</b>
          </div>
          <div className="tile green">
            <span className="tiny bold">Treffer</span>
            <b>{Math.round(acc * 100)}%</b>
          </div>
          <div className="tile red">
            <span className="tiny bold">Combo</span>
            <b>{s.best}</b>
          </div>
        </div>
        <div className="spacer" />
        <button className="btn block green" onClick={() => navigate('/spiele', { replace: true })}>
          Fertig
        </button>
        <button className="link-btn" onClick={onAgain}>
          Noch eine Runde
        </button>
        <Confetti fire={acc >= 0.8 ? 1 : 0} />
      </main>
    )
  }

  return (
    <main className="screen full review">
      <SessionHeader progress={i / items.length} combo={combo} guard={i > 0 || answer !== null} exitTo="/spiele" />
      <div className="practice-task" key={i}>
        {children({ item: items[i].item, answer, onAnswer, onNext })}
      </div>
    </main>
  )
}
