import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hadTrouble, nextTrouble, troubleFactor } from '../src/lib/writeTrouble'
import { normalizeState, snapshot, useStore } from '../src/lib/store'
import { GRADE, initSrs, newCard } from '../src/lib/srs'

describe('Schreibprobleme', () => {
  const ok = { tips: 0, worstStroke: 0, gaveUp: false }

  it('zählt Tipp, Aufgeben und mehr als zwei Fehler an einem Strich', () => {
    expect(hadTrouble(ok)).toBe(false)
    expect(hadTrouble({ ...ok, worstStroke: 2 })).toBe(false)
    expect(hadTrouble({ ...ok, worstStroke: 3 })).toBe(true)
    expect(hadTrouble({ ...ok, tips: 1 })).toBe(true)
    expect(hadTrouble({ ...ok, gaveUp: true })).toBe(true)
  })

  it('sinkt mit sauberen Durchgängen schrittweise auf neutral', () => {
    let l = nextTrouble(undefined, true)
    const factors = [troubleFactor(l)]
    for (let i = 0; i < 4; i++) factors.push(troubleFactor((l = nextTrouble(l, false))))
    expect(factors).toEqual([4, 3, 2, 1, 1])
  })

  it('ist nach oben begrenzt und verträgt kaputte Werte', () => {
    let l: number | undefined
    for (let i = 0; i < 10; i++) l = nextTrouble(l, true)
    expect(troubleFactor(l)).toBe(6)
    expect(troubleFactor(NaN)).toBe(1)
    expect(troubleFactor(undefined)).toBe(1)
  })
})

describe('Schreibprobleme im Speicher', () => {
  beforeAll(() => initSrs())
  beforeEach(() => {
    useStore.getState().resetAll()
    useStore.setState({ progress: { 日: { card: newCard(new Date()), learnedAt: '2026-01-01', correct: 0, wrong: 0, writes: 0 } } })
  })
  const level = () => useStore.getState().progress['日'].writeTrouble

  it('überlebt Lektion, Wiederholung und Sicherung, ohne die Planung zu ändern', () => {
    const s = useStore.getState()
    const card = s.progress['日'].card
    s.recordWriteTrouble('日', true)
    expect(level()).toBe(3)
    expect(useStore.getState().progress['日'].card).toEqual(card)
    s.learnKanji([{ char: '日', grade: GRADE.good }])
    s.recordReview({ char: '日', grade: GRADE.good, correct: true })
    expect(level()).toBe(3)
    expect(normalizeState(JSON.parse(JSON.stringify(snapshot()))).progress['日'].writeTrouble).toBe(3)
  })

  it('ignoriert nicht gelernte Kanji', () => {
    useStore.getState().recordWriteTrouble('月', true)
    expect(useStore.getState().progress['月']).toBeUndefined()
  })
})
