import { describe, expect, it } from 'vitest'
import { KANJI_ORDER } from '../src/data/kanji'
import { loadAllLevels } from '../src/data/levels'
import { strokeCount } from '../src/data/strokes'
import { buildRiddles, drawMs, drawProgress, riddlePoints, riddleScore, strokeFractions } from '../src/lib/inkRiddle'

await loadAllLevels()

describe('Tintenrätsel', () => {
  it('gibt umso mehr Punkte, je früher man es erkennt', () => {
    expect(riddlePoints(0)).toBe(100)
    expect(riddlePoints(0.5)).toBe(60)
    expect(riddlePoints(1)).toBe(20)
    expect(riddlePoints(5)).toBe(20)
  })

  it('belohnt Combos und bestraft Raten', () => {
    expect(riddleScore(true, 0.5, 2)).toBe(60)
    expect(riddleScore(true, 0.5, 3)).toBe(70)
    expect(riddleScore(false, 0, 0)).toBe(-25)
    // Blind raten (25 % Treffer) bringt weniger als die Punkte für das fertige Kanji
    expect((riddleScore(true, 0, 1) + 3 * riddleScore(false, 0, 0)) / 4).toBeLessThan(riddlePoints(1))
  })

  it('zeichnet Strich für Strich', () => {
    expect(strokeFractions([10, 30], 0)).toEqual([0, 0])
    expect(strokeFractions([10, 30], 0.25)).toEqual([1, 0])
    expect(strokeFractions([10, 30], 0.625)).toEqual([1, 0.5])
    expect(strokeFractions([10, 30], 1)).toEqual([1, 1])
  })

  it('hat für jedes Kanji eine sinnvolle Dauer', () => {
    for (const c of KANJI_ORDER) {
      expect(drawMs(c)).toBeGreaterThanOrEqual(4000)
      expect(drawMs(c)).toBeLessThanOrEqual(10_000)
      expect(drawProgress(c, drawMs(c))).toBe(1)
    }
  })

  it('stellt eindeutige Fragen und bevorzugt Kanji mit vielen Strichen', () => {
    for (let k = 0; k < 50; k++) {
      const qs = buildRiddles(KANJI_ORDER.slice(0, 80))
      expect(qs).toHaveLength(10)
      expect(new Set(qs.map((q) => q.char)).size).toBe(10)
      for (const q of qs) {
        expect(strokeCount(q.char)).toBeGreaterThanOrEqual(4)
        expect(q.options).toContain(q.answer)
        expect(new Set(q.options).size).toBe(4)
      }
    }
  })

  it('funktioniert auch mit wenigen einfachen Kanji', () => {
    expect(buildRiddles(['一', '二', '三', '十', '口', '四']).map((q) => q.char)[0]).toBe('四')
    expect(buildRiddles(KANJI_ORDER.slice(0, 12))).toHaveLength(10)
  })
})
