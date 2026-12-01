// „Zwillinge“: leicht verwechselbare Kanji finden und ihre Unterschiede benennen.
import { KANJI_MAP, KANJI_ORDER, levelOf } from '../data/kanji'
import { parts, strokeCount } from '../data/strokes'
import { meaningLabel, sharesMeaning } from './quiz'
import { shuffle, weightedSample } from './random'

/** Ab diesem Anteil gemeinsamer Striche gelten zwei Kanji als Zwillinge. */
const MIN_SHARED = 0.5
const MAX_OPTIONS = 4

/** Von Hand gepflegte Gruppen, deren Unterschied sich nicht (gut) aus den Bausteinen ergibt. */
const CURATED: [string, string][] = [
  ['人入', 'Bei 入 ragt der rechte Strich oben über den linken hinaus, bei 人 nicht.'],
  ['土士', 'Bei 土 ist der untere Querstrich länger, bei 士 der obere.'],
  ['未末', 'Bei 未 ist der obere Querstrich kürzer, bei 末 länger.'],
  ['千干', 'Bei 千 ist der oberste Strich schräg, bei 干 waagerecht.'],
  ['牛午', 'Bei 牛 ragt der senkrechte Strich oben heraus, bei 午 nicht.'],
  ['力刀', 'Bei 力 ragt ein Strich oben heraus, bei 刀 nicht.'],
  ['右石', 'Bei 右 ragt der schräge Strich über den Querstrich hinaus, bei 石 nicht.'],
  ['貝見', '貝 steht auf zwei kurzen Strichen, 見 auf zwei Beinen mit Haken.'],
  ['矢失', 'Bei 失 ragt der lange Strich oben heraus, bei 矢 nicht.'],
  ['天夫', 'Bei 夫 ragt der lange Strich oben heraus, bei 天 nicht.'],
  ['鳥島', '鳥 hat unten vier Punkte, 島 den Berg 山.'],
  ['大犬太', '犬 hat den Punkt oben rechts, 太 unten, 大 hat keinen.'],
  ['王玉主', '玉 hat den Punkt unten rechts, 主 oben, 王 hat keinen.'],
  ['水氷永', '氷 hat den Punkt oben links, 永 oben in der Mitte, 水 hat keinen.'],
  ['木本', '本 hat unten einen zusätzlichen Querstrich.'],
  ['白百', '百 hat oben einen zusätzlichen Querstrich.'],
  ['日目', '日 hat innen einen Querstrich, 目 zwei.'],
  ['日白', '白 hat oben einen zusätzlichen kleinen Strich.'],
  ['候侯', '候 hat in der Mitte einen zusätzlichen kurzen senkrechten Strich.'],
]

export function twinHint(a: string, b: string): string | null {
  return CURATED.find(([g]) => g.includes(a) && g.includes(b))?.[1] ?? null
}

/** Gemeinsame Striche je Kanji: über gleiche Bausteine oder weil eines im anderen steckt. */
function sharedStrokes(a: string, b: string): { a: Set<number>; b: Set<number> } {
  const whole = (c: string) => Array.from({ length: strokeCount(c) }, (_, i) => i)
  const pa = parts(a)
  const pb = parts(b)
  const bInA = pa.find((p) => p.el === b)
  if (bInA) return { a: new Set(bInA.i), b: new Set(whole(b)) }
  const aInB = pb.find((p) => p.el === a)
  if (aInB) return { a: new Set(whole(a)), b: new Set(aInB.i) }
  const sa = new Set<number>()
  const sb = new Set<number>()
  const free = [...pb]
  for (const p of pa) {
    const k = free.findIndex((q) => q.el === p.el && q.i.length === p.i.length)
    if (k < 0) continue
    p.i.forEach((i) => sa.add(i))
    free[k].i.forEach((i) => sb.add(i))
    free.splice(k, 1)
  }
  return { a: sa, b: sb }
}

/** Striche, in denen sich a von b unterscheidet; leer, wenn die Bausteine nichts hergeben oder a ganz in b steckt. */
export function diffStrokes(a: string, b: string): number[] {
  // Bei gleich aufgebauten Paaren wie 未/末 wären die Bausteine irreführend – dort erklärt der Text den Unterschied.
  if (twinHint(a, b) && strokeCount(a) === strokeCount(b)) return []
  const shared = sharedStrokes(a, b).a
  if (shared.size === 0) return []
  return Array.from({ length: strokeCount(a) }, (_, i) => i).filter((i) => !shared.has(i))
}

function twinScore(a: string, b: string): number {
  if (twinHint(a, b)) return 1
  const max = Math.max(strokeCount(a), strokeCount(b))
  if (!max || Math.abs(strokeCount(a) - strokeCount(b)) > 4) return 0
  const s = sharedStrokes(a, b)
  const score = Math.min(s.a.size, s.b.size) / max
  return score >= MIN_SHARED ? score : 0
}

const cache = new Map<string, string[]>()
let cacheSize = 0
/** Baustein (oder Kanji selbst) → Kanji, die ihn enthalten; erspart den Vergleich aller mit allen. */
let byPart = new Map<string, string[]>()

function rebuildIndex() {
  cache.clear()
  cacheSize = KANJI_ORDER.length
  byPart = new Map()
  for (const c of KANJI_ORDER)
    for (const el of new Set([c, ...parts(c).map((p) => p.el)])) {
      const list = byPart.get(el)
      if (list) list.push(c)
      else byPart.set(el, [c])
    }
}

function candidatesFor(c: string): string[] {
  const out = new Set<string>()
  for (const el of [c, ...parts(c).map((p) => p.el)]) for (const x of byPart.get(el) ?? []) out.add(x)
  for (const [g] of CURATED) if (g.includes(c)) for (const x of g) if (KANJI_MAP[x]) out.add(x)
  out.delete(c)
  return [...out]
}

/** Zwillinge eines Kanji, die ähnlichsten zuerst. */
export function twinsOf(c: string): string[] {
  if (!KANJI_MAP[c]) return []
  // Nachgeladene JLPT-Stufen bringen neue Zwillinge mit
  if (cacheSize !== KANJI_ORDER.length) rebuildIndex()
  let list = cache.get(c)
  if (!list) {
    list = candidatesFor(c)
      .map((x) => ({ x, s: twinScore(c, x) }))
      .filter((e) => e.s > 0 && !sharesMeaning(e.x, c))
      .sort((p, q) => q.s - p.s)
      .map((e) => e.x)
    cache.set(c, list)
  }
  return list
}

export interface TwinQuestion {
  char: string
  /** pick = Kanji zur Bedeutung wählen, meaning = Bedeutung zum Kanji wählen */
  type: 'pick' | 'meaning'
  /** Kanji; bei „meaning“ werden ihre Bedeutungen gezeigt */
  options: string[]
}

/** Gefragt wird nur nach Kanji aus dem Pool; bekannte Zwillinge gehen als Antworten vor, dann leichtere. */
export function buildTwins(pool: string[], n: number, weight: (c: string) => number = () => 1): TwinQuestion[] {
  const known = new Set(pool)
  const cands = pool.filter((c) => twinsOf(c).length > 0)
  const w = (c: string) => weight(c) * (twinsOf(c).some((x) => known.has(x)) ? 3 : 1)
  return shuffle(weightedSample(cands, n, w)).map((char) => {
    const twins = twinsOf(char)
    const ordered = [...twins.filter((x) => known.has(x)), ...twins.filter((x) => !known.has(x)).sort((a, b) => levelOf(b) - levelOf(a))]
    // Antworten müssen sich auch untereinander unterscheiden
    const picked: string[] = []
    const labels = new Set([meaningLabel(char)])
    for (const x of ordered) {
      if (picked.length === MAX_OPTIONS - 1) break
      if (labels.has(meaningLabel(x))) continue
      labels.add(meaningLabel(x))
      picked.push(x)
    }
    return { char, type: Math.random() < 0.7 ? 'pick' : 'meaning', options: shuffle([char, ...picked]) }
  })
}
