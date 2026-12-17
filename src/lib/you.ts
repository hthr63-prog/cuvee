import type { You } from './types'

/** Say it to the owner: in the masculine, the feminine, or (not told yet) the plural. */
export const say3 = (you: You | undefined, m: string, f: string, n: string) => (you?.g === 'm' ? m : you?.g === 'f' ? f : n)

/** The owner's own words (a suggestion they can tap): masculine unless they asked for the feminine. */
export const mine = (you: You | undefined, m: string, f: string) => (you?.g === 'f' ? f : m)
