/** Hebrew-aware text matching for the sommelier: no server, no model. */

/** Lower-case, no niqqud, no accents, no geresh or quotes, single spaces. */
export function norm(s: string): string {
  return s.toLowerCase().normalize('NFKD')
    .replace(/[̀-֑ͯ-ׇ]/g, '')
    .replace(/[׳'`’‘"״“”]/g, '')
    .replace(/[^\p{L}\p{N}₪\s]/gu, ' ')
    .replace(/\s+/g, ' ').trim()
}

/** One spelling for the words people write many ways: שמפנייה, שמפיין, קאוה. */
const SPELL: [RegExp, string][] = [
  [/(^| )([והבלמשכ]{0,3})(?:שמפנייה|שמפניות|שמפנית|שמפאניה|שמפניי|שמפיין|שאמפניה|שאמפנייה|שמפניא)(?= |$)/g, '$1$2שמפניה'],
  [/(^| )([והבלמשכ]{0,3})קאוה(?= |$)/g, '$1$2קאווה'],
  [/(^| )([והבלמשכ]{0,3})(?:פרוסקקו|פרוסיקו|פרוסקה)(?= |$)/g, '$1$2פרוסקו'],
  [/(^| )([והבלמשכ]{0,3})(?:ספרקלינג|מבעבעת|מבעבעות|תוסס|תוססים)(?= |$)/g, '$1$2מבעבע'],
  [/(^| )([והבלמשכ]{0,3})(?:קרמנט|קרמאן)(?= |$)/g, '$1$2קרמן'],
]
export function spell(t: string): string {
  for (const [re, to] of SPELL) t = t.replace(re, to)
  return t
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const cache = new Map<string, RegExp>()
/**
 * Whether normalised text holds a word or phrase, allowing Hebrew prefixes
 * (ו, ה, ב, ל, מ, ש, כ) and, for short words, plural endings.
 */
export function has(text: string, word: string): boolean {
  const w = norm(word)
  if (!w) return false
  let re = cache.get(w)
  if (!re) {
    const heb = /[א-ת]/.test(w)
    const pre = heb ? '(?:[והבלמשכ]{1,3})?' : ''
    const end = w.length <= 3 ? (heb ? '(?:ים|ות)?(?= |$)' : '(?= |$)') : ''
    re = new RegExp(`(?:^| )${pre}${esc(w)}${end}`)
    cache.set(w, re)
  }
  return re.test(text)
}

/** The longest of the given words found in the text, or ''. */
export function longest(text: string, words: string[]): string {
  let best = ''
  for (const w of words) if (w.length > best.length && has(text, w)) best = w
  return best
}

export const anyOf = (text: string, words: string[]) => words.some(w => has(text, w))

/** Each token of the text, and the same token with Hebrew prefixes peeled off. */
export function tokens(text: string): Set<string> {
  const out = new Set<string>()
  for (const t of text.split(' ')) {
    if (!t) continue
    out.add(t)
    let x = t
    for (let i = 0; i < 3 && x.length > 3 && /^[והבלמשכ]/.test(x); i++) { x = x.slice(1); out.add(x) }
  }
  return out
}

export const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)]

export function decantText(min: number): string {
  if (min <= 0) return ''
  if (min < 25) return `${min} דקות`
  if (min < 40) return 'חצי שעה'
  if (min < 55) return '45 דקות'
  if (min < 75) return 'שעה'
  if (min < 105) return 'שעה וחצי'
  return 'שעתיים'
}

/** "א, ב ו־ג" */
export function list(xs: string[]): string {
  const ys = xs.filter(Boolean)
  if (ys.length <= 1) return ys[0] ?? ''
  return ys.slice(0, -1).join(', ') + ' ו' + (/^[\d\p{Lu}a-z]/u.test(ys[ys.length - 1]) ? '־' : '') + ys[ys.length - 1]
}
