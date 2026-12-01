// „Wortbau“: Wörter aus Kanji-Kacheln zusammensetzen.
import { KANJI, type Example } from '../data/kanji'
import { distractors } from './quiz'
import { shuffle, weightedSample } from './random'

export const isKanji = (c: string) => /[㐀-鿿]/.test(c)
const TILES = 6

let cache: { n: number; words: Example[] } | null = null

/** Alle Beispielwörter mit mindestens zwei Kanji, ohne Doppelte. */
function allWords(): Example[] {
  if (!cache || cache.n !== KANJI.length) {
    const seen = new Map<string, Example>()
    for (const e of KANJI.flatMap((k) => k.examples)) if (!seen.has(e.w) && [...e.w].filter(isKanji).length >= 2) seen.set(e.w, e)
    cache = { n: KANJI.length, words: [...seen.values()] }
  }
  return cache.words
}

/** Wörter, die sich allein aus den Kanji des Pools schreiben lassen. */
export function buildableWords(pool: string[]): Example[] {
  const known = new Set(pool)
  return allWords().filter((e) => [...e.w].every((c) => !isKanji(c) || known.has(c)))
}

export interface WordTask {
  word: Example
  /** Kanji-Kacheln inkl. Ablenkern; mehrfach vorkommende Kanji sind mehrfach enthalten */
  tiles: string[]
}

export function makeWordTask(word: Example, pool: string[]): WordTask {
  const needed = [...word.w].filter(isKanji)
  const extra: string[] = []
  const want = Math.max(2, TILES - needed.length)
  // Erst ähnliche Kanji, dann – falls das nicht reicht – beliebige
  for (let round = 0; extra.length < want && round < 6; round++)
    for (const c of needed)
      for (const d of distractors(c, pool, 3, round === 0))
        if (extra.length < want && !needed.includes(d) && !extra.includes(d)) extra.push(d)
  return { word, tiles: shuffle([...needed, ...extra]) }
}

/** Setzt die gewählten Kanji in die Lücken ein; Kana bleiben stehen. */
export function assemble(word: string, picked: string[]): string {
  let k = 0
  return [...word].map((c) => (isKanji(c) ? (picked[k++] ?? '＿') : c)).join('')
}

/** Richtig ist auch ein anderes Wort mit derselben Lesung und Bedeutung (招集/召集). */
export function isCorrect(word: Example, built: string): boolean {
  return built === word.w || allWords().some((e) => e.w === built && e.r === word.r && e.m === word.m)
}

export function buildWordTasks(pool: string[], n: number, weight: (c: string) => number = () => 1): WordTask[] {
  // Das unsicherste Kanji bestimmt, wie oft ein Wort drankommt.
  const w = (e: Example) => Math.max(...[...e.w].filter(isKanji).map(weight))
  return shuffle(weightedSample(buildableWords(pool), n, w)).map((e) => makeWordTask(e, pool))
}
