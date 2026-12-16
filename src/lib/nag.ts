/**
 * A reminder to keep a backup: about once a month, when there is a real cellar to lose.
 * When the last backup was is kept on this device; "not now" waits a week.
 */
const AT = 'cuvee-backup-at', SINCE = 'cuvee-backup-since', SNOOZE = 'cuvee-backup-snooze'
const DAY = 864e5
const get = (k: string) => { try { return Number(localStorage.getItem(k)) || 0 } catch { return 0 } }
const set = (k: string, v: number) => { try { localStorage.setItem(k, String(v)) } catch { /* private mode */ } }

export const lastBackup = () => get(AT)
export const markBackup = () => set(AT, Date.now())
export const snoozeBackup = () => set(SNOOZE, Date.now())

/** Time for a backup: a cellar of a few bottles, a month since the last one (or since starting). */
export function backupDue(bottles: number, now = Date.now()): boolean {
  if (bottles < 5) return false
  let since = get(SINCE)
  if (!since) { set(SINCE, now); since = now }
  const from = get(AT) || since
  return now - from >= 30 * DAY && now - get(SNOOZE) >= 7 * DAY
}

/** "היום", "אתמול", "לפני 12 ימים", "לפני חודשיים" */
export function backupAgo(at: number, now = Date.now()): string {
  const d = Math.floor((now - at) / DAY)
  if (d <= 0) return 'היום'
  if (d === 1) return 'אתמול'
  if (d < 45) return `לפני ${d} ימים`
  const m = Math.round(d / 30)
  return m === 2 ? 'לפני חודשיים' : `לפני ${m} חודשים`
}
