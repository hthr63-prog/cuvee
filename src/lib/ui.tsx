import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Slot, Wine } from './types'

export type Tool = 'count' | 'find' | 'arrange' | 'print' | 'vertical' | 'compare' | 'import' | 'menu' | 'world'
export interface Burst { id: number; x: number; y: number }

interface Ui {
  selected: string | null
  select: (uid: string | null) => void
  scanner: { open: boolean; slot: Slot | null; tab: 'scan' | 'manual' }
  openScanner: (slot?: Slot | null, tab?: 'scan' | 'manual') => void
  closeScanner: () => void
  picker: Slot | null
  setPicker: (s: Slot | null) => void
  highlight: string | null
  flash: (uid: string) => void
  bursts: Burst[]
  burst: (x: number, y: number) => void
  burstAtBottle: (uid: string) => void
  toast: string | null
  /** a short message; with undo, it stays a little longer and carries a "ביטול" button */
  say: (t: string, undo?: () => void) => void
  undo: (() => void) | null
  /** colour the bottles by their drinking window */
  ripe: boolean
  setRipe: (b: boolean) => void
  shelf: number | null
  setShelf: (n: number | null) => void
  /** settings sheet: open, or open on "add a fridge" */
  settings: boolean | 'add'
  setSettings: (b: boolean | 'add') => void
  rating: string | null
  setRating: (uid: string | null) => void
  /** a wine to read about that isn't in the cellar (from the list, or Alex) */
  peek: Wine | null
  setPeek: (w: Wine | null) => void
  /** the taste questionnaire */
  quiz: boolean
  hello: boolean
  setHello: (b: boolean) => void
  setQuiz: (b: boolean) => void
  /** the inventory count, or "where is the bottle?" */
  tool: Tool | null
  setTool: (t: Tool | null) => void
  /** which wine the vertical tasting is of */
  vertical: string | null
  setVertical: (k: string | null) => void
  /** wines put side by side (up to three) */
  compare: Wine[]
  setCompare: (w: Wine[]) => void
}

const C = createContext<Ui | null>(null)

export function UiProvider({ children }: { children: ReactNode }) {
  const [selected, select] = useState<string | null>(null)
  const [scanner, setScanner] = useState<Ui['scanner']>({ open: false, slot: null, tab: 'scan' })
  const [picker, setPicker] = useState<Slot | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [bursts, setBursts] = useState<Burst[]>([])
  const [toast, setToast] = useState<string | null>(null)
  const [shelf, setShelf] = useState<number | null>(null)
  const [settings, setSettings] = useState<boolean | 'add'>(false)
  const [rating, setRating] = useState<string | null>(null)
  const [peek, setPeek] = useState<Wine | null>(null)
  const [quiz, setQuiz] = useState(false)
  const [hello, setHello] = useState(false)
  const [tool, setTool] = useState<Ui['tool']>(null)
  const [vertical, setVertical] = useState<string | null>(null)
  const [compare, setCompare] = useState<Wine[]>([])

  const burst = useCallback((x: number, y: number) => {
    const id = Date.now() + Math.random()
    setBursts(b => [...b, { id, x, y }])
    setTimeout(() => setBursts(b => b.filter(p => p.id !== id)), 1400)
  }, [])
  const burstAtBottle = useCallback((uid: string) => {
    // wait a frame for the bottle to mount in its new slot
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.querySelector(`[data-bottle="${uid}"]`)
      if (!el) return
      const r = el.getBoundingClientRect()
      burst(r.left + r.width / 2, r.top + r.height / 2)
    }))
  }, [burst])
  const flash = useCallback((uid: string) => {
    setHighlight(uid)
    setTimeout(() => setHighlight(h => (h === uid ? null : h)), 2600)
  }, [])
  const [undo, setUndo] = useState<{ f: () => void } | null>(null)
  const [ripe, setRipe] = useState(false)
  const say = useCallback((t: string, u?: () => void) => {
    setToast(t)
    setUndo(u ? { f: u } : null)
    setTimeout(() => { setToast(x => (x === t ? null : x)); if (u) setUndo(x => (x?.f === u ? null : x)) }, u ? 6000 : 2800)
  }, [])

  const v = useMemo<Ui>(() => ({
    selected, select, scanner,
    openScanner: (slot = null, tab = 'scan') => setScanner({ open: true, slot, tab }),
    closeScanner: () => setScanner(s => ({ ...s, open: false })),
    picker, setPicker, highlight, flash, bursts, burst, burstAtBottle, toast, say, undo: undo?.f ?? null, ripe, setRipe,
    shelf, setShelf, settings, setSettings, rating, setRating, peek, setPeek, quiz, setQuiz, hello, setHello, tool, setTool, vertical, setVertical, compare, setCompare,
  }), [selected, scanner, picker, highlight, bursts, toast, flash, burst, burstAtBottle, say, shelf, settings, rating, peek, quiz, hello, tool, undo, ripe, vertical, compare])

  // tests on the dev server open a bottle directly (left out of the real build)
  if (import.meta.env.DEV) (window as unknown as { __ui?: unknown }).__ui = { select: v.select, setTool: v.setTool, setShelf: v.setShelf, setCompare: v.setCompare, setPeek: v.setPeek }
  return <C.Provider value={v}>{children}</C.Provider>
}

export function useUi() {
  const c = useContext(C)
  if (!c) throw new Error('useUi outside provider')
  return c
}
