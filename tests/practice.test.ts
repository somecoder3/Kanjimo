import { describe, expect, it } from 'vitest'
import { KANJI, KANJI_ORDER } from '../src/data/kanji'
import { loadAllLevels } from '../src/data/levels'
import { strokeCount } from '../src/data/strokes'
import { meaningLabel } from '../src/lib/quiz'
import { buildTwins, diffStrokes, twinHint, twinsOf } from '../src/lib/twins'
import { assemble, buildableWords, buildWordTasks, isCorrect, isKanji, makeWordTask } from '../src/lib/wordBuild'

await loadAllLevels()

describe('Zwillinge', () => {
  it('findet typische Verwechslungspaare in beide Richtungen', () => {
    for (const [a, b] of ['待持', '持特', '土士', '未末', '人入', '大犬'].map((s) => [...s])) {
      expect(twinsOf(a)).toContain(b)
      expect(twinsOf(b)).toContain(a)
    }
    expect(twinsOf('待')).not.toContain('一')
  })

  it('markiert nur die abweichenden Striche', () => {
    expect(diffStrokes('待', '持')).toEqual([0, 1, 2])
    expect(diffStrokes('犬', '大')).toEqual([3])
    expect(diffStrokes('大', '犬')).toEqual([])
    expect(diffStrokes('未', '末')).toEqual([])
    expect(twinHint('未', '末')).toBeTruthy()
  })

  it('liefert eindeutige Antworten und gültige Striche', () => {
    const qs = buildTwins(KANJI_ORDER, KANJI_ORDER.length)
    expect(qs.length).toBeGreaterThan(500)
    for (const q of qs) {
      expect(q.options).toContain(q.char)
      expect(q.options.length).toBeGreaterThanOrEqual(2)
      expect(new Set(q.options.map(meaningLabel)).size).toBe(q.options.length)
      for (const o of q.options) if (o !== q.char) expect(diffStrokes(q.char, o).every((i) => i < strokeCount(q.char))).toBe(true)
    }
  })

  it('hat genug Stoff für Anfänger', () => {
    expect(buildTwins(KANJI_ORDER.slice(0, 30), 10).length).toBeGreaterThanOrEqual(6)
  })
})

describe('Wortbau', () => {
  it('verwendet nur Wörter aus bekannten Kanji', () => {
    const pool = KANJI_ORDER.slice(0, 30)
    const words = buildableWords(pool)
    expect(words.length).toBeGreaterThanOrEqual(10)
    for (const e of words) for (const c of e.w) if (isKanji(c)) expect(pool).toContain(c)
    expect(buildableWords([])).toEqual([])
  })

  it('jede Aufgabe ist lösbar, Ablenker sind eindeutig', () => {
    for (const { word, tiles } of buildWordTasks(KANJI_ORDER.slice(0, 200), 300)) {
      const left = [...tiles]
      const needed = [...word.w].filter(isKanji)
      for (const c of needed) {
        expect(left).toContain(c)
        left.splice(left.indexOf(c), 1)
      }
      expect(left.length).toBeGreaterThanOrEqual(2)
      expect(new Set(left).size).toBe(left.length)
      expect(left.some((c) => needed.includes(c))).toBe(false)
      expect(assemble(word.w, needed)).toBe(word.w)
    }
  })

  it('hält mehrfach vorkommende Kanji mehrfach bereit', () => {
    const t = makeWordTask({ w: '一人一人', r: 'ひとりひとり', m: 'jeder Einzelne' }, KANJI_ORDER.slice(0, 30))
    expect(t.tiles.filter((c) => c === '人')).toHaveLength(2)
  })

  it('prüft die Reihenfolge und erkennt gleichwertige Wörter an', () => {
    const find = (w: string) => KANJI.flatMap((k) => k.examples).find((e) => e.w === w)!
    expect(assemble('食べ物', ['食'])).toBe('食べ＿')
    expect(isCorrect(find('学校'), '学校')).toBe(true)
    expect(isCorrect(find('学校'), '校学')).toBe(false)
    expect(isCorrect(find('招集'), '召集')).toBe(true)
  })
})
