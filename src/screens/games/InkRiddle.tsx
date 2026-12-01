import { useCallback, useEffect, useMemo, useState } from 'react'
import { strokePaths, strokePolylines } from '../../data/strokes'
import { useStore } from '../../lib/store'
import { buildRiddles, drawMs, drawProgress, GRACE_MS, riddlePoints, riddleScore, strokeFractions } from '../../lib/inkRiddle'
import { sfx, buzz } from '../../lib/feedback'
import { navigate } from '../../lib/router'
import { FeedbackBar } from '../../components/Session'
import { IconClose, IconFlame } from '../../components/Icons'
import { gamePool } from '../GamesHub'
import { Countdown, GameOver } from './GameOver'

interface Result {
  ok: boolean
  /** null = Zeit abgelaufen */
  chosen: string | null
  points: number
}

export function InkRiddle() {
  const [round, setRound] = useState(0)
  return <RiddleRound key={round} onAgain={() => setRound((r) => r + 1)} />
}

function RiddleRound({ onAgain }: { onAgain: () => void }) {
  const [riddles] = useState(() => buildRiddles(gamePool(useStore.getState().progress).pool))
  const [phase, setPhase] = useState<'count' | 'play' | 'over'>('count')
  const [i, setI] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [best, setBest] = useState(0)
  const [right, setRight] = useState(0)
  const q = riddles[i]

  const start = useCallback(() => setPhase('play'), [])

  // Uhr: zählt nur sichtbare Zeit, damit ein Wechsel der App nichts kostet.
  useEffect(() => {
    if (phase !== 'play' || result) return
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      const dt = Math.min(100, Math.max(0, t - last))
      last = t
      setElapsed((e) => e + dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, i, result])

  const progress = drawProgress(q.char, elapsed)

  const answer = (chosen: string | null) => {
    if (result || phase !== 'play') return
    const ok = chosen === q.answer
    const c = ok ? combo + 1 : 0
    // Wer gar nicht antwortet, bekommt nichts, verliert aber auch nichts.
    const points = chosen === null ? 0 : riddleScore(ok, progress, c)
    setResult({ ok, chosen, points })
    setScore((s) => Math.max(0, s + points))
    setCombo(c)
    setBest((b) => Math.max(b, c))
    if (ok) {
      setRight((n) => n + 1)
      sfx.combo(c)
      buzz.light()
    } else {
      sfx.wrong()
      buzz.bad()
    }
  }

  const timedOut = elapsed >= drawMs(q.char) + GRACE_MS
  useEffect(() => {
    if (timedOut) answer(null)
  }, [timedOut])

  const next = useCallback(() => {
    if (i + 1 >= riddles.length) {
      setPhase('over')
      return
    }
    setResult(null)
    setElapsed(0)
    setI(i + 1)
  }, [i, riddles.length])

  if (phase === 'over')
    return (
      <GameOver
        game="riddle"
        score={score}
        xp={Math.min(15, Math.round(score / 50))}
        onAgain={onAgain}
        title="Runde geschafft!"
        details={
          <>
            <div className="tile green">
              <span className="tiny bold">Richtig</span>
              <b>
                {right}/{riddles.length}
              </b>
            </div>
            <div className="tile red">
              <span className="tiny bold">Combo</span>
              <b>{best}</b>
            </div>
          </>
        }
      />
    )

  const cls = (o: string) => (!result ? '' : o === q.answer ? 'correct' : o === result.chosen ? 'wrong' : 'dim')
  return (
    <main className="screen full game no-select">
      <header className="session-head">
        <button className="icon-btn" aria-label="Spiel beenden" onClick={() => navigate('/spiele', { replace: true })}>
          <IconClose />
        </button>
        <div className="progress">
          <div style={{ width: `${((i + (result ? 1 : 0)) / riddles.length) * 100}%` }} />
        </div>
        <span className="score-chip">{score}</span>
      </header>
      {phase === 'count' && <Countdown onDone={start} />}
      {phase === 'play' && (
        <div className="question" key={i}>
          <div className="row" style={{ justifyContent: 'center', gap: 8, minHeight: 34 }}>
            <span className="pill small riddle-points">{riddlePoints(progress)} Punkte</span>
            {combo >= 3 && (
              <span className="combo">
                <IconFlame /> {combo}
              </span>
            )}
          </div>
          <p className="q-label center">Welches Kanji entsteht hier?</p>
          <div className="q-kanji blitz-kanji">
            <InkDrawing char={q.char} progress={result ? 1 : progress} />
          </div>
          <div className="choices two">
            {q.options.map((o) => (
              <button key={o} className={`choice ${cls(o)}`} disabled={!!result} onClick={() => answer(o)}>
                {o}
              </button>
            ))}
          </div>
        </div>
      )}
      {result && (
        <FeedbackBar
          ok={result.ok}
          char={q.char}
          onNext={next}
          auto={result.ok}
          title={result.ok ? `+${result.points} Punkte` : result.chosen === null ? 'Zeit um!' : `Nicht ganz … ${result.points} Punkte`}
        />
      )}
    </main>
  )
}

/** Zeichnet ein Kanji bis zum angegebenen Fortschritt, mit Mo als Pinselspitze. */
function InkDrawing({ char, progress }: { char: string; progress: number }) {
  const paths = strokePaths(char)
  const lines = useMemo(() => {
    return strokePolylines(char).map((pts) => {
      const at = [0]
      for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y))
      return { pts, at, len: at[at.length - 1] }
    })
  }, [char])
  const fr = strokeFractions(
    lines.map((l) => l.len),
    progress,
  )

  // Position der Pinselspitze auf dem gerade entstehenden Strich
  let tip: { x: number; y: number } | null = null
  const cur = fr.findIndex((f) => f < 1)
  if (cur >= 0) {
    const { pts, at, len } = lines[cur]
    const d = fr[cur] * len
    const k = Math.max(1, at.findIndex((a) => a >= d))
    const span = at[k] - at[k - 1] || 1
    const u = (d - at[k - 1]) / span
    tip = { x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * u, y: pts[k - 1].y + (pts[k].y - pts[k - 1].y) * u }
  }

  return (
    <svg className="kanji-svg" viewBox="0 0 109 109" aria-hidden="true">
      {paths.map((d, k) =>
        fr[k] > 0 ? (
          <path
            key={k}
            d={d}
            stroke="var(--stroke-ink)"
            strokeWidth={4.8}
            pathLength={1}
            // Lücke länger als der Strich, damit am Ende kein Punkt der nächsten Strichelung aufblitzt
            strokeDasharray={fr[k] < 1 ? `${fr[k]} 2` : undefined}
          />
        ) : null,
      )}
      {tip && (
        <g className="riddle-mo" transform={`translate(${tip.x} ${tip.y}) scale(1.4)`}>
          <path d="M0 -7.5 C 1 -5, 5 -2, 5 1.5 A 5 5 0 0 1 -5 1.5 C -5 -2, -1 -5, 0 -7.5 Z" fill="var(--mo-mid)" />
          <circle cx="-1.8" cy="1" r="1.2" fill="#fff" />
          <circle cx="1.8" cy="1" r="1.2" fill="#fff" />
        </g>
      )}
    </svg>
  )
}
