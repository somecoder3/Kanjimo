import { useMemo, useState } from 'react'
import { KANJI_MAP, KANJI_ORDER } from '../data/kanji'
import { useStore } from '../lib/store'
import { navigate } from '../lib/router'
import { retrievability } from '../lib/srs'
import { XP } from '../lib/gamification'
import { meaningLabel } from '../lib/quiz'
import { sfx, buzz } from '../lib/feedback'
import { SessionHeader, WriteView } from '../components/Session'
import { Mo } from '../components/Mo'
import { Confetti } from '../components/ui'
import { weightedSample } from '../lib/random'
import { hadTrouble, troubleFactor } from '../lib/writeTrouble'

const ROUND_SIZE = 8
/** Grundgewicht, damit auch gut sitzende Kanji ab und zu drankommen. */
const WEIGHT_FLOOR = 0.15

/** Freies Schreibtraining: einzelnes Kanji (trace → frei) oder Runde mit gelernten Kanji. */
export function WritePractice({ char }: { char?: string }) {
  const progress = useStore((s) => s.progress)
  const recordWrite = useStore((s) => s.recordWrite)
  const recordWriteTrouble = useStore((s) => s.recordWriteTrouble)
  const addXp = useStore((s) => s.addXp)

  const [round, setRound] = useState(0)
  // Kanji der vorigen Runde – bei „Noch eine Runde“ möglichst nicht gleich wieder.
  const [prev, setPrev] = useState<string[]>([])
  const plan = useMemo(() => {
    if (char && KANJI_MAP[char]) return [{ c: char, mode: 'trace' as const }, { c: char, mode: 'free' as const }, { c: char, mode: 'free' as const }]
    const learned = Object.keys(progress)
    if (!learned.length) return KANJI_ORDER.slice(0, 5).map((c) => ({ c, mode: 'trace' as const }))
    // Gewichtet würfeln: schwache Kanji kommen öfter dran, aber gleich bewertete werden fair gemischt.
    // Was beim Schreiben zuletzt schwerfiel, wiegt zusätzlich mehr.
    const weight = (c: string) => (WEIGHT_FLOOR + (1 - retrievability(progress[c].card))) * troubleFactor(progress[c].writeTrouble)
    const fresh = learned.filter((c) => !prev.includes(c))
    const picked = weightedSample(fresh, ROUND_SIZE, weight)
    if (picked.length < ROUND_SIZE) picked.push(...weightedSample(learned.filter((c) => prev.includes(c)), ROUND_SIZE - picked.length, weight))
    // Innerhalb der Runde zuerst die schwächsten.
    picked.sort((a, b) => retrievability(progress[a].card) - retrievability(progress[b].card))
    return picked.map((c) => ({ c, mode: 'free' as const }))
  }, [char, round])

  const [i, setI] = useState(0)
  const [xp, setXp] = useState(0)
  const [done, setDone] = useState(false)
  const [clean, setClean] = useState(0)

  if (done) {
    return (
      <main className="screen full lesson-done">
        <div className="spacer" />
        <div className="center stack" style={{ alignItems: 'center' }}>
          <Mo mood="cheer" size={140} />
          <h1 className="title">Schön geschrieben!</h1>
          <p className="muted">
            {plan.length} Zeichen · {clean} davon fehlerfrei
          </p>
        </div>
        <div className="result-tiles">
          <div className="tile gold">
            <span className="tiny bold">XP</span>
            <b>+{xp}</b>
          </div>
        </div>
        <div className="spacer" />
        <button className="btn block green" onClick={() => navigate(char ? `/kanji/${char}` : '/', { replace: true })}>
          Fertig
        </button>
        {!char && (
          <button className="link-btn" onClick={() => {
              setI(0)
              setXp(0)
              setClean(0)
              setDone(false)
              setPrev(plan.map((p) => p.c))
              setRound((r) => r + 1)
            }}>
            Noch eine Runde
          </button>
        )}
        <Confetti fire={1} />
      </main>
    )
  }

  const step = plan[i]
  return (
    <main className="screen full">
      <SessionHeader progress={i / plan.length} guard={i > 0} exitTo={char ? `/kanji/${char}` : '/'} />
      <WriteView
        key={i}
        char={step.c}
        mode={step.mode}
        prompt={
          <>
            <p className="q-label">{step.mode === 'trace' ? 'Spure nach' : i > 0 && char ? 'Nochmal – ohne Vorlage!' : 'Schreibe das Kanji für …'}</p>
            <div className="q-meaning small-q">„{meaningLabel(step.c)}“</div>
          </>
        }
        onDone={(r) => {
          if (step.mode === 'free') {
            const trouble = hadTrouble(r)
            // Direkt nach dem Nachspuren (Einzelübung) beweist ein sauberer Durchgang noch nichts.
            if (trouble || !char) recordWriteTrouble(step.c, trouble)
          }
          let gained = 0
          if (!r.gaveUp) {
            recordWrite(step.c)
            gained = XP.practiceWrite
            if (r.mistakes === 0 && r.hints === 0) setClean((n) => n + 1)
          }
          sfx.correct()
          buzz.ok()
          const total = xp + gained
          setXp(total)
          if (i + 1 >= plan.length) {
            addXp(total)
            sfx.complete()
            setDone(true)
          } else setI(i + 1)
        }}
      />
    </main>
  )
}
