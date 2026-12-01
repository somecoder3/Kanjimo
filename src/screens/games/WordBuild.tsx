import { useState } from 'react'
import { KANJI_MAP } from '../../data/kanji'
import { assemble, buildableWords, buildWordTasks, isCorrect, isKanji, type WordTask } from '../../lib/wordBuild'
import { meaningLabel } from '../../lib/quiz'
import { sfx, buzz } from '../../lib/feedback'
import { FeedbackBar } from '../../components/Session'
import { PracticeRound, ROUND_SIZE, usePracticePool, type TaskProps } from '../../components/PracticeRound'

/** Wörter aus Kanji-Kacheln bauen. */
export function WordBuild() {
  const { pool, weight } = usePracticePool((p) => buildableWords(p).length >= 6)
  return (
    <PracticeRound title="Wortbau" build={() => buildWordTasks(pool, ROUND_SIZE, weight)}>
      {(p) => <WordTaskView {...p} />}
    </PracticeRound>
  )
}

function WordTaskView({ item, answer, onAnswer, onNext }: TaskProps<WordTask>) {
  const { word, tiles } = item
  const chars = [...word.w]
  const kanji = chars.filter(isKanji)
  // Belegung der Lücken: Kachel-Index oder null
  const [fill, setFill] = useState<(number | null)[]>(() => kanji.map(() => null))
  const full = !fill.includes(null)

  const place = (t: number) => {
    const at = fill.indexOf(null)
    if (at < 0) return
    sfx.tap()
    buzz.light()
    setFill(fill.map((f, i) => (i === at ? t : f)))
  }
  const take = (slot: number) => {
    sfx.tap()
    setFill(fill.map((f, i) => (i === slot ? null : f)))
  }

  let slot = -1
  return (
    <>
      <div className="question fade-up">
        <p className="q-label">Baue das Wort</p>
        <div className="q-meaning wb-meaning">„{word.m}“</div>
        <div className="center wb-reading">{word.r}</div>
        <div className="wb-word jp">
          {chars.map((c, i) => {
            if (!isKanji(c)) return <span key={i}>{c}</span>
            const s = ++slot
            const t = fill[s]
            const placed = t === null ? null : tiles[t]
            const state = answer === null ? '' : answer || placed === c ? 'correct' : 'wrong'
            return (
              <button
                key={i}
                className={`wb-slot ${placed ? 'filled' : ''} ${state}`}
                disabled={!placed || answer !== null}
                aria-label={placed ? `${placed} entfernen` : 'Leere Stelle'}
                onClick={() => take(s)}
              >
                {placed}
              </button>
            )
          })}
        </div>
        <div className="wb-tiles">
          {tiles.map((c, t) => (
            <button key={t} className="choice wb-tile jp" disabled={answer !== null || fill.includes(t)} onClick={() => place(t)}>
              {c}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <button
          className="btn block"
          disabled={!full || answer !== null}
          onClick={() => onAnswer(isCorrect(word, assemble(word.w, fill.map((f) => tiles[f ?? -1]))))}
        >
          Prüfen
        </button>
      </div>
      {answer !== null && (
        <FeedbackBar
          ok={answer}
          char={kanji[0]}
          onNext={onNext}
          body={
            <div className="wb-solution">
              <div>
                <span className="jp wb-solution-word">{word.w}</span> <span className="bold">{word.r}</span>
              </div>
              <div className="small">
                {[...new Set(kanji)]
                  .filter((c) => KANJI_MAP[c])
                  .map((c) => `${c} ${meaningLabel(c)}`)
                  .join(' · ')}
              </div>
            </div>
          }
        />
      )}
    </>
  )
}
