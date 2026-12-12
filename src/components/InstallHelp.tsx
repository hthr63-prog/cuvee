import { useState } from 'react'
import { Mark } from './AuthGate'

const STEPS = {
  ios: ['פתחו את הקישור לאפליקציה ב־Safari', 'לחצו על כפתור השיתוף (ריבוע עם חץ למעלה)', 'גללו ובחרו "הוספה למסך הבית"', 'קראו לקיצור "המרתף" ולחצו "הוספה"'],
  android: ['פתחו את הקישור לאפליקציה ב־Chrome', 'לחצו על שלוש הנקודות למעלה', 'בחרו "הוספה למסך הבית"', 'קראו לקיצור "המרתף" ואשרו'],
}

/** How to put the app on the phone's home screen, like any other app. */
export function InstallHelp() {
  const [os, setOs] = useState<'ios' | 'android'>(() => (/android/i.test(navigator.userAgent) ? 'android' : 'ios'))
  return (
    <details className="group mt-6 rounded-2xl border border-white/10 bg-black/20 p-4">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-3">
        <Mark className="h-9 w-9 shrink-0 rounded-[10px]" />
        <span className="flex-1 font-medium">הוספה למסך הבית</span>
        <span className="text-mist transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="mt-3 flex gap-1" role="tablist">
        {(['ios', 'android'] as const).map(o => (
          <button key={o} type="button" role="tab" aria-selected={os === o} onClick={() => setOs(o)}
            className={`min-h-9 rounded-full border px-3 text-xs ${os === o ? 'border-gold/60 bg-gold/10 text-gold-2' : 'border-white/10 text-mist'}`} dir="ltr">{o === 'ios' ? 'iPhone' : 'Android'}</button>
        ))}
      </div>
      <ol className="mt-3 grid gap-2 text-sm">
        {STEPS[os].map((t, i) => (
          <li key={t} className="flex gap-3"><span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gold/40 text-xs text-gold-2">{i + 1}</span><span>{t}</span></li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-mist">הקיצור פותח את המרתף ישר מהמסך הראשי. אם הטלפון שואל, השאירו את ההתחברות ל־Claude פעילה כדי שהמרתף יסתנכרן.</p>
    </details>
  )
}
