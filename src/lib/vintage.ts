/* One line about the year on the label: only what is widely agreed, never a guess. */
import type { Wine } from './types'
import { ISRAEL_VINTAGE, VINTAGES } from './sommelier/series'
import { norm } from './sommelier/text'

export function vintageLine(w: Pick<Wine, 'vintage' | 'region' | 'country' | 'name' | 'nameEn'>): { title: string; text: string } | null {
  const y = w.vintage
  if (!y || y < 1950) return null
  const hay = ` ${norm(`${w.region} ${w.name} ${w.nameEn ?? ''}`)} `
  const v = VINTAGES.find(x => x.words.some(k => hay.includes(` ${norm(k)}`)))
  if (v) {
    return v.great.includes(y)
      ? { title: `${y} ב${v.region}: שנה גדולה`, text: `אחת השנים שרוב המבקרים מסכימים שהיו מצוינות. ${v.note}` }
      : { title: `${y} ב${v.region}`, text: `לא ברשימת השנים הגדולות המוסכמות, וזה לא אומר שהיא חלשה: פשוט אין עליה הסכמה רחבה. ${v.note}` }
  }
  if (w.country === 'ישראל') return { title: `${y} בישראל`, text: ISRAEL_VINTAGE }
  return null
}
