// Merker für Kanji, die in der Schreibübung schwerfielen: Sie kommen öfter dran, bis sie wieder sitzen.

/** So oft darf ein einzelner Strich danebengehen, ohne dass das Kanji als schwierig gilt. */
export const MAX_STROKE_MISSES = 2
/** Stufe nach dem ersten Problem = Anzahl sauberer Durchgänge, bis das Kanji wieder neutral ist. */
const TROUBLE_START = 3
const TROUBLE_STEP = 2
const TROUBLE_MAX = 5

export interface WriteAttempt {
  /** Selbst angeforderte Tipps (automatische Hinweise zählen nicht) */
  tips: number
  /** Meiste Fehlversuche bei einem einzelnen Strich */
  worstStroke: number
  gaveUp: boolean
}

export function hadTrouble(a: WriteAttempt): boolean {
  return a.gaveUp || a.tips > 0 || a.worstStroke > MAX_STROKE_MISSES
}

function clampLevel(level: unknown): number {
  return typeof level === 'number' && Number.isFinite(level) ? Math.min(TROUBLE_MAX, Math.max(0, level)) : 0
}

/** Neue Stufe nach einem Durchgang: Probleme heben sie an, saubere Durchgänge senken sie um eins. */
export function nextTrouble(level: number | undefined, trouble: boolean): number {
  const l = clampLevel(level)
  return trouble ? Math.min(TROUBLE_MAX, Math.max(TROUBLE_START, l + TROUBLE_STEP)) : Math.max(0, l - 1)
}

/** Faktor auf das Auswahlgewicht: neutral 1, nach dem ersten Problem 4, höchstens 6. */
export function troubleFactor(level: number | undefined): number {
  return 1 + clampLevel(level)
}
