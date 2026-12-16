/**
 * Text from a photo, read on the phone itself: Tesseract (open source) with Hebrew and English,
 * its files served from the site's own /ocr/. Nothing leaves the device. The first time takes a
 * few seconds to fetch about 7 MB; after that the browser keeps the files.
 */
import type { Worker } from 'tesseract.js'
import { rows, type Line, type Word } from './ocrRows'

let ready: Promise<Worker> | null = null
let report: ((p: number) => void) | null = null

const base = () => new URL('ocr/', document.baseURI).href

function worker(): Promise<Worker> {
  if (!ready) {
    ready = import('tesseract.js').then(async T => {
      const w = await T.createWorker(['heb', 'eng'], T.OEM.LSTM_ONLY, {
        workerPath: base() + 'worker.min.js', corePath: base(), langPath: base(), gzip: true,
        logger: m => { if (m.status === 'recognizing text' && report) report(m.progress) },
      })
      // sparse text: a list's names and its price columns are read as separate words, then put back on their rows
      await w.setParameters({ preserve_interword_spaces: '1', tessedit_pageseg_mode: T.PSM.SPARSE_TEXT })
      return w
    })
    ready.catch(() => { ready = null })
  }
  return ready
}

/** A photo, the right way up, no wider than a page needs, in grey with the contrast lifted. */
async function prepare(img: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(img, { imageOrientation: 'from-image' })
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.filter = 'grayscale(1) contrast(1.35)'
  g.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return c
}

type Block = { paragraphs: { lines: { baseline: Line['baseline']; words: { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }[] }[] }[] }
const lines = (bs: Block[] | null | undefined): Line[] => (bs ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => ({ baseline: l.baseline, words: l.words.map(x => ({ text: x.text, conf: x.confidence, ...x.bbox })) }))

/**
 * The list in the photo as lines of text, one wine to a line with its prices: read once for
 * the words, once more for digits alone (prices standing in their own columns), then put together.
 */
export async function readText(img: Blob, onProgress?: (p: number) => void): Promise<string> {
  const [w, c] = await Promise.all([worker(), prepare(img)])
  try {
    report = p => onProgress?.(p * 0.6)
    const a = await w.recognize(c, {}, { blocks: true, text: false })
    report = p => onProgress?.(0.6 + p * 0.4)
    await w.setParameters({ tessedit_char_whitelist: '0123456789' })
    const b = await w.recognize(c, {}, { blocks: true, text: false }).finally(() => w.setParameters({ tessedit_char_whitelist: '' }))
    const digits: Word[] = lines(b.data.blocks as Block[]).flatMap(l => l.words)
    return rows(lines(a.data.blocks as Block[]), digits).join('\n')
  } finally { report = null }
}

/** Starts fetching the reader before the photo is taken, so it is ready sooner. */
export const warmOcr = () => { worker().catch(() => {}) }
