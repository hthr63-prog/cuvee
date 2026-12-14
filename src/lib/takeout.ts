import { useCallback } from 'react'
import { useCellar } from './store'
import { useUi } from './ui'

/** Take bottles out of the open fridge, with a few seconds to undo it. */
export function useTakeOut() {
  const { s, dispatch } = useCellar()
  const { say } = useUi()
  return useCallback((uids: string[], msg: string) => {
    const f = s.fridges.find(x => x.id === s.active)
    if (!f) return
    const bottles = f.bottles.filter(b => uids.includes(b.uid))
    const since = Date.now() - 1
    for (const uid of uids) dispatch({ t: 'remove', uid })
    say(msg, () => dispatch({ t: 'restore', fridgeId: f.id, bottles, since }))
  }, [s.fridges, s.active, dispatch, say])
}
