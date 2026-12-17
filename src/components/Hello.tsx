import { useEffect, useState } from 'react'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import type { You } from '../lib/types'
import { Sheet } from './Sheet'

/*
 * Before anything else: what to call you, and whether to speak to you in the masculine
 * or the feminine. The user name is for signing in; this is the name the cellar wears.
 */
export function Hello() {
  const { s, dispatch } = useCellar()
  const { hello, setHello, say } = useUi()
  const [name, setName] = useState('')
  const [g, setG] = useState<You['g']>()
  // asked once, a moment after the cellar has its first fridge
  useEffect(() => {
    if (s.you || !s.fridges.length) return
    const t = setTimeout(() => setHello(true), 1500)
    return () => clearTimeout(t)
  }, [s.you, s.fridges.length, setHello])
  useEffect(() => { if (hello) { setName(s.you?.name ?? ''); setG(s.you?.g) } }, [hello]) // eslint-disable-line react-hooks/exhaustive-deps

  const first = !s.you
  const done = (you: Omit<You, 'at'>) => {
    dispatch({ t: 'you', you })
    setHello(false)
    if (you.name?.trim()) say(`נעים מאוד, ${you.name.trim()}`)
  }
  const close = () => (first ? done({}) : setHello(false))
  const opt = (v: You['g'], label: string) => (
    <button type="button" aria-pressed={g === v} onClick={() => setG(g === v ? undefined : v)}
      className={`min-h-12 flex-1 rounded-full border px-4 text-sm transition-colors ${g === v ? 'border-gold bg-gold/15 text-gold-2' : 'border-white/15 text-alabaster/85 hover:border-white/35'}`}>{label}</button>
  )

  return (
    <Sheet open={hello} onClose={close} label="איך לקרוא לך">
      <form className="p-6 pt-8 sm:p-8" onSubmit={e => { e.preventDefault(); done({ name, g }) }}>
        <h2 className="font-display text-3xl">{first ? 'נעים להכיר' : 'איך לקרוא לך'}</h2>
        <p className="mt-2 text-sm text-alabaster/75">השם שיופיע על המרתף, ואיך אלכס יפנה אליך. שם המשתמש נשאר רק לכניסה.</p>
        <label className="mt-6 grid gap-1.5 text-sm text-mist">איך לקרוא לך?
          <input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={24} placeholder="שם פרטי או כינוי" autoComplete="given-name" enterKeyHint="done" />
        </label>
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm text-mist">איך לפנות אליך?</legend>
          <div className="flex gap-2">{opt('m', 'בלשון זכר')}{opt('f', 'בלשון נקבה')}</div>
        </fieldset>
        <button type="submit" className="mt-7 min-h-12 w-full rounded-full bg-gold px-6 font-medium text-obsidian">שמירה</button>
        {first && <button type="button" onClick={() => done({})} className="mt-2 min-h-11 w-full text-sm text-mist underline-offset-4 hover:underline">דילוג (אפשר לשנות אחר כך בחשבון)</button>}
      </form>
    </Sheet>
  )
}
