// „Tintenrätsel“: Ein Kanji entsteht Strich für Strich – je früher erkannt, desto mehr Punkte.
import { strokeCount } from '../data/strokes'
import { makeQuestion, type ChoiceQuestion } from './quiz'
import { shuffle } from './random'

export const RIDDLES = 10
/** So lange darf man nach dem letzten Strich noch überlegen. */
export const GRACE_MS = 4000
export const MAX_POINTS = 100
export const MIN_POINTS = 20
/** Abzug für falsche Antworten, damit sich blindes Raten nicht lohnt. */
export const WRONG_PENALTY = 25
export const COMBO_FROM = 3
export const COMBO_BONUS = 10
/** Kanji mit weniger Strichen sind sofort erkennbar und kommen nur dran, wenn es nicht genug andere gibt. */
const MIN_STROKES = 4

/** Zeichendauer: mehr Striche brauchen länger, aber nie quälend lang. */
export function drawMs(char: string): number {
  return Math.min(10_000, Math.max(4000, strokeCount(char) * 850))
}

/** Fortschritt 0…1 des Zeichnens. */
export function drawProgress(char: string, elapsed: number): number {
  return Math.min(1, Math.max(0, elapsed / drawMs(char)))
}

export function riddlePoints(progress: number): number {
  return Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * Math.min(1, Math.max(0, progress)))
}

/** Punktänderung einer Antwort; combo = richtige Antworten in Folge einschließlich dieser. */
export function riddleScore(ok: boolean, progress: number, combo: number): number {
  return ok ? riddlePoints(progress) + (combo >= COMBO_FROM ? COMBO_BONUS : 0) : -WRONG_PENALTY
}

/** Sichtbarer Anteil (0…1) jedes Strichs; die Dauer verteilt sich nach Strichlänge. */
export function strokeFractions(lengths: number[], progress: number): number[] {
  let left = lengths.reduce((a, b) => a + b, 0) * progress
  return lengths.map((l) => {
    const f = l > 0 ? Math.min(1, Math.max(0, left / l)) : progress >= 1 ? 1 : 0
    left -= l
    return f
  })
}

export function buildRiddles(pool: string[], n = RIDDLES): ChoiceQuestion[] {
  const rich = shuffle(pool.filter((c) => strokeCount(c) >= MIN_STROKES))
  const simple = shuffle(pool.filter((c) => strokeCount(c) < MIN_STROKES))
  return [...rich, ...simple].slice(0, n).map((c) => makeQuestion(c, 'meaning', pool, true) as ChoiceQuestion)
}
