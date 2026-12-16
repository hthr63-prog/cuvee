import { JoinByCode } from './ShareFridge'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { COOLERS, coolerById } from '../data/modelsData'
import { useCellar } from '../lib/store'
import { ModelSelector } from './ModelSelector'
import { Brand, Mark, useAuth } from './AuthGate'
import { AccountButton, LangMenu } from './AccountMenu'

/**
 * A new account has no fridge. Before anything else, the person names
 * their fridge and picks its model (from the catalogue, through Claude, or
 * typed in by hand). Bottles come after, from the cellar itself.
 */
export function Onboarding() {
  const { dispatch } = useCellar()
  const { me } = useAuth()
  const [name, setName] = useState('')
  const [model, setModel] = useState<string>('')
  const m = model ? coolerById(model) : null

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-obsidian/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[980px] items-center gap-2 px-4 sm:px-6">
          <span className="flex flex-1 items-center gap-2">
            <Mark className="h-8 w-8" />
            <Brand />
          </span>
          <LangMenu />
          <AccountButton />
        </div>
      </header>
      <main className="mx-auto max-w-[980px] px-4 pt-10 pb-24 sm:px-6">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 18 }}>
          <p className="text-mist">שלום <bdi>{me.name}</bdi>,</p>
          <h1 className="mt-1 font-display text-[clamp(36px,6vw,60px)] leading-[1.04]">נתחיל מהמקרר שלך</h1>
          <p className="mt-3 max-w-2xl text-lg text-mist">המרתף ריק. בחרו את דגם מקרר היין שיש לכם בבית: נבנה ממנו תאום דיגיטלי עם אותם מדפים, אותה קיבולת ואותם אזורי טמפרטורה. אחר כך מוסיפים את הבקבוקים, בסריקת תווית או בהקלדה.</p>
          <p className="mt-2 max-w-2xl text-sm text-mist">יש לכם כבר מרתף בחשבון אחר? בתפריט החשבון (העיגול למעלה) יש "העברת המרתף בין חשבונות".</p>
          <div className="max-w-2xl"><JoinByCode /></div>
        </motion.div>

        <ol className="mt-10 grid gap-8">
          <li className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-7">
            <h2 className="flex items-baseline gap-3 font-display text-2xl"><span className="num text-gold-2">1</span>איך נקרא למקרר?</h2>
            <input className="field mt-4 text-base" value={name} onChange={e => setName(e.target.value)} placeholder="למשל: המקרר במטבח" aria-label="שם המקרר" />
          </li>
          <li className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-7">
            <h2 className="flex items-baseline gap-3 font-display text-2xl"><span className="num text-gold-2">2</span>איזה דגם?</h2>
            <p className="mt-1 mb-4 text-sm text-mist">חפשו לפי יצרן או מספר דגם. לא מוצאים? אפשר להוסיף את המידות והאזורים ידנית בתחתית הרשימה.</p>
            <ModelSelector value={model} onPick={setModel} />
          </li>
        </ol>

        <div className="sticky bottom-0 mt-8 -mx-4 border-t border-white/[0.06] bg-obsidian/85 px-4 py-4 backdrop-blur-xl sm:mx-0 sm:rounded-full sm:border sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0 text-sm text-mist">{m ? <><span dir="ltr" className="text-alabaster">{m.brand} {m.model}</span> · {m.capacity} בקבוקים</> : 'עדיין לא נבחר דגם'}</span>
            <button type="button" disabled={!model}
              onClick={() => { dispatch({ t: 'fridge-add', modelId: model || COOLERS[0].id, name: name.trim() || 'המקרר שלי' }); window.scrollTo({ top: 0 }) }}
              className="min-h-12 rounded-full bg-gradient-to-b from-gold-2 to-gold px-6 font-medium text-obsidian transition disabled:opacity-40">
              יצירת המרתף
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
