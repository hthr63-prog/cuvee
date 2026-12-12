import { useEffect, useState } from 'react'
import { COOLERS, coolerById } from '../data/modelsData'
import { useCellar } from '../lib/store'
import { useUi } from '../lib/ui'
import { Sheet } from './Sheet'
import { ModelSelector } from './ModelSelector'
import { ZoneDial } from './ZoneDial'
import { MagneticButton } from './MagneticButton'
import { tr } from '../lib/i18n'
import { HouseLabelPicker } from './HouseLabelPicker'
import { ShelfEditor } from './ShelfEditor'
import { ShareFridge } from './ShareFridge'

/** Everything about the appliances: which fridges you own, each one's model and zone temperatures. */
export function CoolerSettingsSheet() {
  const { settings, setSettings, say } = useUi()
  const { s, temps, dispatch, me } = useCellar()
  const model = s.model
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [draft, setDraft] = useState(COOLERS[0].id)
  const [confirm, setConfirm] = useState<string | null>(null)
  useEffect(() => { if (settings) { setAdding(settings === 'add'); setConfirm(null) } }, [settings])
  useEffect(() => { if (adding) { setName(`${tr('מקרר')} ${s.fridges.length + 1}`); setDraft(COOLERS[0].id) } }, [adding, s.fridges.length])
  const active = s.fridges.find(f => f.id === s.active) ?? s.fridges[0]
  if (!active) return null

  return (
    <Sheet open={!!settings} onClose={() => setSettings(false)} label="הגדרות מקרר" wide>
      <div className="p-5 sm:p-7">
        <h2 className="font-display text-3xl">{adding ? 'מקרר נוסף' : 'המקררים שלי'}</h2>
        <p className="mt-1 text-mist">{adding ? 'בחרו את הדגם שיש לכם בבית. הוא יופיע לצד המקררים האחרים, עם המדפים והאזורים שלו.' : 'אפשר להחזיק כמה מקררים: בכל אחד הדגם, הטמפרטורות והבקבוקים שלו.'}</p>

        {adding ? (
          <>
            <label className="mt-6 grid gap-1 text-sm text-mist">שם המקרר
              <input className="field" value={name} onChange={e => setName(e.target.value)} placeholder="למשל: מטבח, מרתף, משרד" />
            </label>
            <section className="mt-6">
              <h3 className="mb-3 text-lg font-medium">דגם</h3>
              <ModelSelector value={draft} onPick={setDraft} />
            </section>
            <div className="mt-8 flex flex-wrap justify-between gap-2">
              <MagneticButton variant="ghost" onClick={() => (settings === 'add' ? setSettings(false) : setAdding(false))}>ביטול</MagneticButton>
              <MagneticButton variant="gold" onClick={() => {
                const n = name.trim() || `${tr('מקרר')} ${s.fridges.length + 1}`
                dispatch({ t: 'fridge-add', modelId: draft, name: n })
                say(`${n} נוסף`)
                setAdding(false)
                setSettings(false)
                document.getElementById('cellar')?.scrollIntoView({ behavior: 'smooth' })
              }}>הוספת המקרר</MagneticButton>
            </div>
          </>
        ) : (
          <>
            <ul className="mt-5 grid gap-2">
              {s.fridges.map(f => {
                const m = coolerById(f.modelId)
                const on = f.id === s.active
                return (
                  <li key={f.id} className={`flex items-center gap-3 rounded-2xl border p-3 ${on ? 'border-gold/50 bg-gold/[0.06]' : 'border-white/10'}`}>
                    <button type="button" aria-pressed={on} aria-label={`הצגת ${f.name}`} onClick={() => dispatch({ t: 'fridge-switch', id: f.id })}
                      className={`h-5 w-5 shrink-0 rounded-full border-2 ${on ? 'border-gold bg-gold shadow-[inset_0_0_0_3px_#0b0a0c]' : 'border-white/30'}`} />
                    <div className="min-w-0 flex-1">
                      <input className="w-full bg-transparent font-medium outline-none focus:underline" value={f.name} aria-label="שם המקרר"
                        onChange={e => dispatch({ t: 'fridge-rename', id: f.id, name: e.target.value })} />
                      <div className="num truncate text-xs text-mist"><span dir="ltr">{m.brand} {m.model}</span> · {f.bottles.length} בקבוקים</div>
                      {f.share && <div className="truncate text-xs text-gold-2">{f.share.people.length > 1 ? `משותף עם ${f.share.people.filter(p => p !== me.name).join(', ')}` : 'משותף · מחכה שיצטרפו'}</div>}
                    </div>
                    {(s.fridges.length > 1 || f.share) && (
                      <button type="button" onClick={async () => {
                        if (confirm !== f.id) { setConfirm(f.id); return }
                        setConfirm(null)
                        if (f.share) {
                          try {
                            const F = await import('../lib/fire')
                            if (f.share.owner) await F.fridgeDelete(f.share.id)
                            else await F.fridgeDrop(f.share.id, F.me()!.uid, me.name)
                          } catch (e) { say((await import('../lib/fire')).fireMessage(e)); return }
                        }
                        dispatch({ t: 'fridge-remove', id: f.id, force: !!f.share }); say(`${f.name} הוסר`)
                      }} className={`min-h-10 shrink-0 rounded-full border px-3 text-xs ${confirm === f.id ? 'border-red-400/70 text-red-300' : 'border-white/10 text-mist hover:text-alabaster'}`}>
                        {confirm === f.id ? (f.share?.owner ? 'בטוח? יוסר גם אצל השותפים' : 'בטוח? הסרה') : 'הסרה'}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
            <button type="button" onClick={() => setAdding(true)} className="mt-2 min-h-11 w-full rounded-2xl border border-dashed border-white/20 text-sm text-mist hover:border-gold/60 hover:text-gold-2">+ הוספת מקרר נוסף</button>

            <ShareFridge fridge={active} />

            <section className="mt-8">
              <h3 className="mb-1 text-lg font-medium">דגם: {active.name}</h3>
              <p className="mb-3 text-sm text-mist">בחירת הדגם משנה את המדפים, הקיבולת ואזורי הטמפרטורה במקרר שעל המסך.</p>
              <ModelSelector value={s.modelId} onPick={id => {
                if (id === s.modelId) return
                const m = coolerById(id)
                dispatch({ t: 'model', id })
                say(`המקרר עודכן ל־${m.brand} ${m.model}`)
              }} />
            </section>

            <ShelfEditor />

            <section className="mt-8">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-medium">טמפרטורה</h3>
                <span className="text-xs text-mist">גררו את הטבעת או השתמשו בחיצים</span>
              </div>
              <div className="grid gap-6 rounded-2xl border border-white/10 bg-black/20 p-4 sm:grid-cols-2">
                {model.zones.map((z, i) => (
                  <ZoneDial key={`${model.id}-${i}`} zone={z} value={temps[i] ?? z.temp} onChange={v => dispatch({ t: 'temp', zone: i, value: v })} />
                ))}
              </div>
              <p className="mt-2 text-xs text-mist/80">טווח מומלץ: לבנים ומבעבעים 6–10°C, אדומים 14–18°C, התיישנות ארוכה 11–14°C.</p>
            </section>

            <HouseLabelPicker />

            <div className="mt-8 flex flex-wrap justify-between gap-2">
              <MagneticButton variant="ghost" onClick={() => {
                if (confirm !== 'reset') { setConfirm('reset'); return }
                dispatch({ t: 'reset' }); setConfirm(null); setSettings(false); say('המרתף רוקן. מתחילים מחדש')
              }}>{confirm === 'reset' ? 'בטוח? כל המקררים, הבקבוקים והיומן יימחקו' : 'התחלה מחדש עם מרתף ריק'}</MagneticButton>
              <MagneticButton variant="gold" onClick={() => setSettings(false)}>סיום</MagneticButton>
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}
