import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Sheet } from './Sheet'

/*
 * The legal side, for Israel: terms of use, privacy (Protection of Privacy Law,
 * Amendment 13), cookies and local storage, accessibility (IS 5568), the 18+
 * gate and the warning the alcohol advertising law asks for. Written to match
 * what the app really does: no ads, no tracking, the cellar only for its owner.
 */

export type LegalDoc = 'terms' | 'privacy' | 'cookies' | 'access'
export const ALCOHOL_WARNING = 'שתייה מופרזת של משקאות משכרים מסכנת חיים ומזיקה לבריאות'
const UPDATED = '12 בדצמבר 2026'
const CONSENT = 'cuvee-consent-v1'

let current: LegalDoc | null = null
const subs = new Set<() => void>()
export function openLegal(d: LegalDoc | null) { current = d; subs.forEach(f => f()) }
const useDoc = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => current)

const TITLES: Record<LegalDoc, string> = { terms: 'תנאי שימוש', privacy: 'מדיניות פרטיות', cookies: 'עוגיות ואחסון מקומי', access: 'הצהרת נגישות' }

const H = ({ children }: { children: ReactNode }) => <h3 className="mt-6 mb-2 text-lg font-medium text-alabaster">{children}</h3>
const P = ({ children }: { children: ReactNode }) => <p className="mb-2">{children}</p>
const L = ({ items }: { items: ReactNode[] }) => <ul className="mb-2 list-disc space-y-1 ps-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
const Link = ({ to, children }: { to: LegalDoc; children: ReactNode }) => <button type="button" onClick={() => openLegal(to)} className="text-gold-2 underline underline-offset-4">{children}</button>

function Terms() {
  return <>
    <P>ברוכים הבאים ל״המרתף״ (The Cellar, ״האתר״ או ״האפליקציה״): כלי אישי לניהול מרתף יין, חינם וללא מטרות רווח. השימוש באתר מהווה הסכמה לתנאים האלה. התנאים כתובים בלשון זכר מטעמי נוחות, ומיועדים לכל המגדרים.</P>
    <H>1. גיל</H>
    <P>האתר מיועד לבני 18 ומעלה בלבד. אם טרם מלאו לך 18, אין להשתמש בו.</P>
    <H>2. האתר לא מוכר יין</H>
    <P>האתר אינו חנות, אינו מוכר משקאות ואינו מתווך במכירה. מחירים וקישורים לחנויות (בנא משקאות, יין בעיר ומשקאות מנדלסון) מבוססים על מידע ציבורי מאתרי החנויות, נכונים לתאריך שמצוין לידם, ועשויים להשתנות. הם אינם הצעה למכירה. כל רכישה נעשית ישירות מול החנות ולפי התנאים שלה. אין לאתר קשר מסחרי עם החנויות, והוא לא מקבל מהן תשלום או עמלה.</P>
    <H>3. מידע והמלצות</H>
    <P>חלונות שתייה, טמפרטורות הגשה, התאמות לאוכל, ההמלצות של אלכס, פרטי היינות ומפרטי המקררים הם הערכות כלליות, ועשויים להכיל טעויות. הם אינם ייעוץ מקצועי, רפואי או תזונתי, וההחלטה מה לקנות ומה לשתות היא שלך בלבד.</P>
    <H>4. שתייה אחראית</H>
    <P><strong>{ALCOHOL_WARNING}.</strong> אין לנהוג אחרי שתיית אלכוהול. נשים בהיריון ומי שנוטל תרופות מתבקשים להתייעץ עם רופא.</P>
    <H>5. התוכן שלך</H>
    <P>האחריות לתוכן שמכניסים לאתר (תמונות, הערות, טעימות) היא שלך. אין להעלות תוכן פוגעני, לא חוקי, או תוכן של אחרים בלי רשות. המרתף שלך פרטי ואינו מוצג לאחרים.</P>
    <H>6. קניין רוחני</H>
    <P>שמות יינות, יקבים, חנויות ודגמי מקררים הם סימנים של בעליהם, ומוצגים רק כדי לזהות את המוצר. תמונות המרתף בכניסה מוצגות לפי רישיון CC BY 2.0, עם קרדיט לצלמים. תיאורי היינות נכתבו מחדש ואינם מועתקים מאתרי החנויות.</P>
    <H>7. הגבלת אחריות</H>
    <P>האתר ניתן כמות שהוא (AS IS), בלי התחייבות לזמינות רציפה או להיעדר תקלות. במידה המרבית שהדין מתיר, מפעיל האתר לא יישא באחריות לנזק ישיר או עקיף שייגרם מהשימוש באתר, מהסתמכות על המידע שבו, מרכישה בחנות או מאובדן נתונים. מומלץ לשמור עותק של המרתף (״העברת מרתף״ בתפריט החשבון).</P>
    <H>8. שינויים והפסקת השירות</H>
    <P>אפשר לעדכן את התנאים, לשנות את האתר או להפסיק אותו. שינוי מהותי יפורסם באתר, ותאריך העדכון יופיע כאן.</P>
    <H>9. דין וסמכות שיפוט</H>
    <P>על התנאים חלים דיני מדינת ישראל, וסמכות השיפוט הבלעדית נתונה לבתי המשפט המוסמכים בישראל.</P>
    <P>ראו גם <Link to="privacy">מדיניות פרטיות</Link>, <Link to="cookies">עוגיות</Link> ו<Link to="access">הצהרת נגישות</Link>.</P>
  </>
}

function Privacy() {
  return <>
    <P>המדיניות הזו מסבירה איזה מידע נשמר כשמשתמשים באתר, למה, ומה הזכויות שלך לפי חוק הגנת הפרטיות, התשמ״א־1981 ותיקוניו (כולל תיקון 13).</P>
    <H>1. איזה מידע נשמר</H>
    <L items={[
      'שם משתמש שבחרת. אין צורך בשם אמיתי, טלפון, כתובת או מייל, ואנחנו לא מבקשים אותם.',
      'סיסמה: נשמרת מוצפנת אצל ספק ההזדהות. אנחנו לא רואים אותה ולא יכולים לשחזר אותה.',
      'תוכן המרתף: מקררים, בקבוקים, מיקומים, יומן טעימות, הגדרות ושפה.',
      'תמונות תוויות שצילמת או העלית, אם בחרת לעשות זאת.',
      'מועד הכניסה האחרונה לחשבון.',
    ]} />
    <P>לא נאסף מיקום, לא נאסף מידע על הגלישה שלך מחוץ לאתר, ואין באתר כלי פרסום או מדידה.</P>
    <H>2. למה</H>
    <P>רק כדי להפעיל את השירות: לשמור את המרתף ולסנכרן אותו בין המכשירים שלך. המידע לא משמש לפרסום, לשיווק או לבניית פרופיל מסחרי, לא נמכר ולא מועבר לאף צד שלישי מעבר לספקי האחסון שלמטה.</P>
    <H>3. איפה המידע נשמר</H>
    <L items={[
      'באתר הציבורי: בשירותי Google Firebase (הזדהות ומסד נתונים), בשרתים שעשויים להיות מחוץ לישראל. האתר עצמו מתארח ב־GitHub Pages, שמקבל את כתובת ה־IP שלך כחלק רגיל מהגלישה.',
      'במצב מקומי (בלי חשבון בענן): רק בדפדפן שלך.',
      'בגרסה שבתוך Claude: באחסון של Claude. סריקת תוויות ושאלות שאלכס לא יודע לענות עליהן נשלחות לעיבוד ב־Claude של Anthropic, בכפוף לתנאים ולמדיניות שלהם.',
    ]} />
    <H>4. אבטחה</H>
    <P>החיבור מוצפן (HTTPS). כללי הגישה במסד הנתונים מאפשרים רק לבעל המרתף לקרוא ולשנות אותו: גם מנהל האתר לא רואה את המרתף שלך. הסיסמאות לא נשמרות אצלנו. אין אבטחה מושלמת, אבל אנחנו עושים מאמץ סביר להגן על המידע.</P>
    <H>5. הזכויות שלך</H>
    <L items={[
      'לעיין במידע: כל מה שנשמר עליך מוצג באפליקציה עצמה.',
      'לתקן: אפשר לערוך כל בקבוק, טעימה והגדרה.',
      'לקבל עותק: ״העברת מרתף״ בתפריט החשבון.',
      'למחוק: ״מחיקת החשבון והנתונים״ בתפריט החשבון מוחקת את המרתף, את התמונות ואת ההתחברות.',
    ]} />
    <P>אין חובה חוקית למסור את המידע. בלי שם משתמש וסיסמה אי אפשר לסנכרן בין מכשירים, ואפשר להשתמש באתר במצב מקומי.</P>
    <H>6. קטינים</H>
    <P>האתר מיועד לבני 18 ומעלה, ואינו אוסף ביודעין מידע על קטינים.</P>
    <H>7. כמה זמן</H>
    <P>כל עוד החשבון פעיל. אחרי מחיקה, המידע נמחק מהמערכת הפעילה. עותקי גיבוי אצל ספק האחסון עשויים להישמר לזמן מוגבל לפי המדיניות שלו.</P>
    <H>8. שינויים ופניות</H>
    <P>עדכון של המדיניות יפורסם כאן. שאלות או בקשות בנושא פרטיות אפשר להפנות למנהל האתר.</P>
  </>
}

function Cookies() {
  return <>
    <P>האתר <strong>לא</strong> משתמש בעוגיות פרסום, מדידה או מעקב, ואין בו כלים של צד שלישי כמו Google Analytics, פיקסלים של רשתות חברתיות או מודעות. גם הגופנים מוגשים מהאתר עצמו ולא משרתים חיצוניים.</P>
    <P>מה שכן נשמר בדפדפן, באחסון המקומי (localStorage), הכרחי כדי שהאתר יעבוד:</P>
    <div className="mb-3 overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full text-start text-xs">
        <thead className="bg-white/5"><tr><th className="p-2 text-start">מה</th><th className="p-2 text-start">למה</th></tr></thead>
        <tbody>
          {[['המרתף', 'הבקבוקים, המקררים והטעימות, כדי שיעבדו גם בלי רשת'], ['ההתחברות', 'כדי שלא תצטרך להתחבר בכל כניסה'], ['השפה', 'השפה שבחרת והתרגום שלה'], ['אישור ההודעה', 'כדי לא להציג לך אותה שוב']].map(([a, b]) =>
            <tr key={a} className="border-t border-white/10"><td className="p-2 align-top whitespace-nowrap">{a}</td><td className="p-2">{b}</td></tr>)}
        </tbody>
      </table>
    </div>
    <P>שירות ההזדהות של Google Firebase עשוי לשמור מזהה התחברות טכני משלו. הוא לא משמש לפרסום.</P>
    <P>אפשר למחוק את כל זה בהגדרות הדפדפן. שימו לב: זה ינתק אותך, ובמצב מקומי ימחק את המרתף מהמכשיר.</P>
  </>
}

function Access() {
  return <>
    <P>אנחנו רוצים שכל אחד יוכל להשתמש במרתף, ומשתדלים לעמוד בהנחיות התקן הישראלי ת״י 5568 (המבוסס על WCAG 2.0 ברמה AA), ברוח תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע״ג־2013.</P>
    <H>מה עשינו</H>
    <L items={[
      'כיוון מימין לשמאל, ותמיכה בשפות נוספות.',
      'ניגודיות גבוהה בין טקסט לרקע, וטקסט שאפשר להגדיל בהגדרות המכשיר.',
      'כפתורים בגודל נוח למגע (44 פיקסלים לפחות), עם תיאור לקוראי מסך.',
      'ניווט במקלדת, וסגירת חלונות במקש Escape.',
      'כיבוד ההגדרה ״הפחתת תנועה״ של המכשיר: האנימציות מצטמצמות.',
      'חלונות דו־שיח מסומנים כדו־שיח, עם כותרת.',
    ]} />
    <H>מגבלות ידועות</H>
    <P>חלק מהחוויה חזותי: מעברי הגלילה בכניסה, תצוגת המקרר והתמונות של הבקבוקים. כל המידע שמוצג בהם זמין גם כטקסט, ברשימות ובדף של כל יין.</P>
    <H>נתקלת בבעיה?</H>
    <P>האתר הוא מיזם פרטי ללא מטרות רווח, והנגישות שלו בשיפור מתמיד. אם משהו לא נגיש, נשמח לשמוע דרך מנהל האתר, ונטפל בהקדם.</P>
  </>
}

const BODY: Record<LegalDoc, () => ReactNode> = { terms: Terms, privacy: Privacy, cookies: Cookies, access: Access }

/** The open legal page, as a sheet over whatever is on screen. */
export function LegalSheet() {
  const d = useDoc()
  const [last, setLast] = useState<LegalDoc>('terms')
  useEffect(() => { if (d) setLast(d) }, [d])
  const doc = d ?? last
  const Body = BODY[doc]
  return (
    <Sheet open={!!d} onClose={() => openLegal(null)} label={TITLES[doc]} wide>
      <article className="p-6 pt-8 text-sm leading-relaxed text-alabaster/85 sm:p-8" key={doc}>
        <h2 className="font-display text-3xl text-alabaster">{TITLES[doc]}</h2>
        <p className="mt-1 mb-4 text-xs text-mist">עודכן לאחרונה: {UPDATED}</p>
        <Body />
        <nav className="mt-8 flex flex-wrap gap-2 border-t border-white/10 pt-4 text-xs" aria-label="מסמכים משפטיים">
          {(Object.keys(TITLES) as LegalDoc[]).filter(x => x !== doc).map(x => <button key={x} type="button" onClick={() => openLegal(x)} className="min-h-11 rounded-full border border-white/15 px-4 hover:border-gold/60">{TITLES[x]}</button>)}
        </nav>
        <p className="mt-4 text-xs text-mist">המסמכים האלה נכתבו לפי מה שהאתר באמת עושה. הם אינם ייעוץ משפטי.</p>
      </article>
    </Sheet>
  )
}

/** A row of links to the legal pages, with the warning the law asks for. */
export function LegalLinks({ className = '' }: { className?: string }) {
  return (
    <div className={`text-xs text-mist ${className}`}>
      <nav className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1" aria-label="מסמכים משפטיים">
        {(Object.keys(TITLES) as LegalDoc[]).map(x => <button key={x} type="button" onClick={() => openLegal(x)} className="min-h-8 underline-offset-4 hover:text-alabaster hover:underline">{TITLES[x]}</button>)}
      </nav>
      <p className="mt-1 text-center">{ALCOHOL_WARNING} · לבני 18 ומעלה</p>
    </div>
  )
}

const consented = () => { try { return !!localStorage.getItem(CONSENT) } catch { return true } }

/** First visit: 18+, no tracking, and where the terms are. */
export function ConsentBanner() {
  const [show, setShow] = useState(() => !consented())
  const [minor, setMinor] = useState(false)
  const reading = !!useDoc()
  const ok = () => { try { localStorage.setItem(CONSENT, JSON.stringify({ v: 1, at: new Date().toISOString(), adult: true })) } catch { /* private mode */ } setShow(false) }
  if (minor) return (
    <div role="alertdialog" aria-modal="true" aria-label="לבני 18 ומעלה" className="fixed inset-0 z-[95] flex items-center justify-center bg-obsidian/95 p-6 text-center backdrop-blur-xl">
      <div className="max-w-sm">
        <div className="font-display text-4xl text-gold-2">לבני 18 ומעלה</div>
        <p className="mt-4 text-mist">האתר עוסק ביין ומיועד לבגירים בלבד. נשמח לראות אותך כאן בגיל 18.</p>
        <button type="button" onClick={() => setMinor(false)} className="mt-6 min-h-11 rounded-full border border-white/15 px-5 text-sm hover:border-gold/60">טעיתי, מלאו לי 18</button>
      </div>
    </div>
  )
  return (
    <AnimatePresence>
      {show && !reading && (
        <motion.div role="dialog" aria-label="ברוכים הבאים" aria-live="polite"
          initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 28, delay: 0.6 }}
          className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-xl rounded-[24px] border border-white/10 bg-slate/90 p-5 text-sm leading-relaxed shadow-[0_30px_90px_-20px_rgb(0_0_0/.9)] backdrop-blur-2xl sm:bottom-6"
          style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
          <p className="text-alabaster/90">
            האתר מיועד <strong>לבני 18 ומעלה</strong>. אין כאן עוגיות פרסום או מעקב: רק אחסון מקומי שנחוץ כדי לשמור את המרתף שלך.
            המשך השימוש הוא אישור שמלאו לך 18, ואישור של <Link to="terms">תנאי השימוש</Link> ו<Link to="privacy">מדיניות הפרטיות</Link>.
          </p>
          <p className="mt-2 text-xs text-mist">{ALCOHOL_WARNING}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={ok} className="min-h-11 flex-1 rounded-full bg-gold px-5 font-medium text-obsidian">מלאו לי 18, ממשיכים</button>
            <button type="button" onClick={() => setMinor(true)} className="min-h-11 rounded-full border border-white/15 px-4 hover:border-gold/60">אני מתחת ל־18</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
