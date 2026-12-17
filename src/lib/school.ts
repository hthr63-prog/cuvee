import type { Wine } from './types'
import { GRAPES, TOPICS, type Grape } from './sommelier/kb'
import { grapesOf } from './sommelier/profile'

/*
 * A minute of wine school: one grape or one idea, a few lines from what Alex knows,
 * and one question at the end. Lessons about grapes in the owner's fridge come first.
 */

export interface Lesson {
  id: string
  title: string
  kind: 'grape' | 'idea'
  paras: string[]
  q: { ask: string; options: string[]; right: number }
  grape?: string
}

/** A stable shuffle (the same lesson always shows its answers in the same order). */
function order<T>(xs: T[], seed: string): T[] {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0
  return xs.map((x, i) => ({ x, k: Math.sin(h + i * 99) })).sort((a, b) => a.k - b.k).map(o => o.x)
}
function ask(id: string, q: string, right: string, wrong: string[]): Lesson['q'] {
  const options = order([right, ...wrong], id)
  return { ask: q, options, right: options.indexOf(right) }
}

const TEMPS = [6, 8, 10, 12, 14, 16, 18]
const DECANT: [number, string][] = [[0, 'לא צריך'], [20, 'כ־20 דקות'], [30, 'כחצי שעה'], [60, 'כשעה'], [90, 'שעה וחצי ומעלה']]
const decantLabel = (m: number) => [...DECANT].reverse().find(([k]) => m >= k)![1]

function grapeLesson(g: Grape, i: number): Lesson {
  const id = 'g:' + g.id
  const paras = [
    g.style,
    `בכוס: ${g.aromas}.`,
    `איפה הוא גדל: ${g.regions}.`,
    `על השולחן: ${g.food}. מגישים ב־${g.serve}°${g.decant ? `, ובצעירותו ${decantLabel(g.decant)} בדקנטר` : ''}.`,
  ]
  let q: Lesson['q']
  if (i % 3 === 0) {
    const wrong = TEMPS.filter(t => Math.abs(t - g.serve) >= 3)
    const pick = [wrong[0], wrong[wrong.length - 1]]
    q = ask(id, `באיזו טמפרטורה מגישים ${g.he}?`, `${g.serve}°`, pick.map(t => `${t}°`))
  } else if (i % 3 === 1) {
    // wrong answers from grapes that go with none of the same foods, so only one answer is right
    const other = GRAPES.filter(x => x.id !== g.id && !x.pairs.some(p => g.pairs.includes(p)))
    const o = order(other, id).slice(0, 2)
    q = ask(id, `איזו מנה הכי מתאימה ל${g.he}?`, g.food.split(',')[0].trim(), o.map(x => x.food.split(',')[0].trim()))
  } else {
    const right = (g.sweetness ?? 0) >= 4 ? 'מתיקות גבוהה' : g.tannin >= 4 ? 'טאנינים חזקים' : g.acidity >= 4 ? 'חמיצות רעננה' : g.body >= 4 ? 'גוף מלא ועגול' : 'קלילות ופרי'
    const pool = ['טאנינים חזקים', 'חמיצות רעננה', 'גוף מלא ועגול', 'קלילות ופרי', 'מתיקות גבוהה'].filter(x => x !== right)
    q = ask(id, `במה ${g.he} בולט בדרך כלל?`, right, order(pool, id).slice(0, 2))
  }
  return { id, title: g.he, kind: 'grape', paras, q, grape: g.id }
}

/** The ideas, each with its question (written for these texts). */
const IDEA_Q: Record<string, [string, string, string[]]> = {
  'serve-temp': ['באיזו טמפרטורה מגישים אדום מלא?', '16–18°', ['22–24°, טמפרטורת החדר', '8–10°']],
  decant: ['כמה זמן לאוורר אדום צעיר ומובנה?', 'שעה עד שעתיים', ['בלי דקנטר בכלל', 'לילה שלם']],
  storage: ['מה הכי מזיק ליין שמור?', 'קפיצות בטמפרטורה', ['בקבוק ששוכב על הצד', 'מקרר של 13°']],
  opened: ['כמה זמן מחזיק אדום שנפתח, סגור במקרר?', '3–5 ימים', ['יום אחד', 'חודש']],
  glasses: ['עד כמה ממלאים כוס יין?', 'עד שליש', ['עד חצי', 'עד למעלה']],
  order: ['מה מגישים קודם?', 'לבן לפני אדום', ['אדום לפני לבן', 'מתוק לפני יבש']],
  tannin: ['מאיפה מגיעים הטאנינים?', 'מהקליפות, מהגרעינים ומהחבית', ['מהסוכר בענבים', 'מהשמרים']],
  body: ['לפי הכלל, איזה יין לדג עדין?', 'יין קליל', ['יין מלא וטאני', 'יין קינוח']],
  acidity: ['למנה עם הרבה לימון, איזה יין?', 'יין חמוץ לפחות כמו המנה', ['יין עגול ורך', 'יין מתוק']],
  oak: ['מה מוסיפה חבית עץ אלון?', 'וניל, טוסט וקפה', ['בועות', 'חמיצות']],
  vintage: ['איפה הבדלי השנים בין בצירים קטנים יותר?', 'באזורים חמים ויציבים, כמו רוב ישראל', ['בבורגונדי', 'בבורדו']],
  aging: ['רוב היינות בעולם נועדו לשתייה...', 'בשנתיים־שלוש הראשונות', ['אחרי עשר שנים', 'רק אחרי יישון בחבית']],
  tasting: ['למה מסובבים את היין בכוס?', 'כדי לשחרר ארומות', ['כדי לקרר אותו', 'כדי להוריד את האלכוהול']],
  corked: ['איך מריח יין עם פגם פקק?', 'כמו קרטון רטוב', ['כמו ריבה', 'כמו וניל']],
  sediment: ['מה עושים עם בקבוק אדום ותיק עם משקע?', 'מעמידים יום לפני ומוזגים בעדינות', ['מנערים לפני המזיגה', 'זורקים, הוא פגום']],
  sparkling: ['מה מתוק יותר?', 'אקסטרה דריי', ['ברוט', 'ברוט נאצ׳ר']],
  kosher: ['מה זה יין מבושל?', 'יין שעבר פסטור מהיר', ['יין שבושל עם תבלינים', 'יין שהתיישן בחבית']],
  sulfites: ['ממה בדרך כלל כואב הראש אחרי יין?', 'מאלכוהול והתייבשות', ['מסולפיטים', 'מהפקק']],
  malo: ['מה אחראי לטעם החמאתי בשרדונה?', 'תסיסה מאלולקטית', ['חבית חדשה בלבד', 'סוכר שנשאר']],
  terroir: ['מה זה טרואר?', 'כל מה שהמקום מכניס ליין', ['שם של זן', 'סוג של חבית']],
}

export const LESSONS: Lesson[] = [
  ...TOPICS.filter(t => IDEA_Q[t.id]).map(t => {
    const [q, right, wrong] = IDEA_Q[t.id]
    return { id: 'i:' + t.id, title: t.title, kind: 'idea' as const, paras: t.text.split('\n'), q: ask('i:' + t.id, q, right, wrong) }
  }),
  ...GRAPES.map(grapeLesson),
]

/** Lessons in the order to take them: grapes in the fridge first, then ideas, then the other grapes. */
export function syllabus(stock: Wine[], done: Record<string, boolean> = {}): { lesson: Lesson; mine: Wine[] }[] {
  const byGrape = new Map<string, Wine[]>()
  for (const w of stock) for (const g of grapesOf(w)) { const l = byGrape.get(g.id) ?? []; if (!l.some(x => x.id === w.id)) l.push(w); byGrape.set(g.id, l) }
  const rank = (l: Lesson) => (l.id in done ? 3 : l.grape && byGrape.has(l.grape) ? 0 : l.kind === 'idea' ? 1 : 2)
  return LESSONS.map(lesson => ({ lesson, mine: lesson.grape ? byGrape.get(lesson.grape) ?? [] : [] }))
    .sort((a, b) => rank(a.lesson) - rank(b.lesson) || b.mine.length - a.mine.length)
}
