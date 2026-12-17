/*
 * Speaking to Alex: the browser's own speech recognition (on an iPhone, Apple's dictation).
 * The page gets only the words; there is no recording here.
 */
type Rec = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void; stop(): void; abort(): void
}
const Ctor = (): (new () => Rec) | undefined => {
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
export const canListen = () => typeof window !== 'undefined' && !!Ctor()

const LANG: Record<string, string> = { he: 'he-IL', en: 'en-US', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', de: 'de-DE', ru: 'ru-RU', ar: 'ar-IL' }

/** Listen once: words as they come (`partial`), then the whole sentence (`done`), or why not. */
export function listen(lang: string, on: { partial: (t: string) => void; done: (t: string) => void; fail: (why: string) => void }): () => void {
  const C = Ctor()
  if (!C) { on.fail('הדפדפן הזה לא מקבל הקלטה בקול'); return () => {} }
  const r = new C()
  r.lang = LANG[lang] ?? 'he-IL'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1
  let text = '', failed = false
  r.onresult = e => {
    text = Array.from(e.results).map(x => x[0]?.transcript ?? '').join(' ').trim()
    on.partial(text)
  }
  r.onerror = e => {
    failed = true
    on.fail(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'צריך לאשר גישה למיקרופון (בהגדרות הדפדפן)' : e.error === 'no-speech' ? 'לא שמעתי. אפשר לנסות שוב' : 'ההקלטה לא הצליחה. אפשר להקליד')
  }
  r.onend = () => { if (!failed) (text ? on.done(text) : on.fail('לא שמעתי. אפשר לנסות שוב')) }
  try { r.start() } catch { on.fail('ההקלטה לא הצליחה. אפשר להקליד') }
  return () => { try { r.stop() } catch { /* already stopped */ } }
}
