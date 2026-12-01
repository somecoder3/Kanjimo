import { useState } from 'react'
import { buildTwins, diffStrokes, twinHint, twinsOf, type TwinQuestion } from '../../lib/twins'
import { meaningLabel } from '../../lib/quiz'
import { FeedbackBar } from '../../components/Session'
import { KanjiStrokes } from '../../components/KanjiStrokes'
import { PracticeRound, ROUND_SIZE, usePracticePool, type TaskProps } from '../../components/PracticeRound'

/** Ähnliche Kanji unterscheiden. */
export function Twins() {
  const { pool, weight } = usePracticePool((p) => p.filter((c) => twinsOf(c).length > 0).length >= 6)
  return (
    <PracticeRound title="Zwillinge" build={() => buildTwins(pool, ROUND_SIZE, weight)}>
      {(p) => <TwinTask {...p} />}
    </PracticeRound>
  )
}

function TwinTask({ item: q, answer, onAnswer, onNext }: TaskProps<TwinQuestion>) {
  const [chosen, setChosen] = useState<string | null>(null)
  const cls = (o: string) => (!chosen ? '' : o === q.char ? 'correct' : o === chosen ? 'wrong' : 'dim')
  const pick = q.type === 'pick'
  return (
    <>
      <div className="question fade-up">
        <p className="q-label">{pick ? 'Welches Kanji bedeutet …' : 'Was bedeutet dieses Kanji?'}</p>
        {pick ? (
          <div className="q-meaning">„{meaningLabel(q.char)}“</div>
        ) : (
          <div className="q-kanji">
            <KanjiStrokes char={q.char} strokeWidth={4.6} />
          </div>
        )}
        <div className={`choices two ${pick ? 'kanji-grid' : ''}`}>
          {q.options.map((o) => (
            <button
              key={o}
              className={`choice ${pick ? 'kanji-choice' : ''} ${cls(o)}`}
              disabled={answer !== null}
              onClick={() => {
                setChosen(o)
                onAnswer(o === q.char)
              }}
            >
              {pick ? (
                <span className="choice-kanji">
                  <KanjiStrokes char={o} strokeWidth={5.5} />
                </span>
              ) : (
                meaningLabel(o)
              )}
            </button>
          ))}
        </div>
      </div>
      {answer !== null && (
        <FeedbackBar
          ok={answer}
          char={q.char}
          onNext={onNext}
          auto={answer}
          body={!answer && chosen ? <TwinCompare right={q.char} wrong={chosen} /> : undefined}
        />
      )}
    </>
  )
}

function TwinCompare({ right, wrong }: { right: string; wrong: string }) {
  const cells = [
    { c: right, diff: diffStrokes(right, wrong), label: 'Gesucht' },
    { c: wrong, diff: diffStrokes(wrong, right), label: 'Deine Wahl' },
  ]
  const hint = twinHint(right, wrong) ?? (cells.some((x) => x.diff.length) ? 'Der Unterschied ist rot markiert.' : null)
  return (
    <div className="twin-compare">
      <div className="twin-pair">
        {cells.map(({ c, diff, label }) => (
          <div key={c} className="twin-cell">
            <span className="tiny bold">{label}</span>
            <span className="fb-kanji">
              <KanjiStrokes char={c} strokeWidth={6} highlight={diff} />
            </span>
            <span className="small bold">{meaningLabel(c)}</span>
          </div>
        ))}
      </div>
      {hint && <p className="small center">{hint}</p>}
    </div>
  )
}
