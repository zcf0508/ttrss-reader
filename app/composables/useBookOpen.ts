import { onBeforeUnmount, onMounted, ref } from 'vue'
import { pageShadeOpacity } from '~/utils/reader'

const STAGGER_MS = 28
const STIFFNESS = 240
const DAMPING = 0.86
const DAMPING_COEF = 2 * DAMPING * Math.sqrt(STIFFNESS)
const REST_EPS_X = 0.002
const REST_EPS_V = 0.02

interface BookCard {
  el: HTMLElement
  pages: number
  angle: number
  decay: number
  reduced: boolean
  target: 0 | 1
  x: number[]
  v: number[]
  startAt: number[]
  lastStyle: string
}

const cards = new Set<BookCard>()
let rafId = 0
let lastFrame = 0

function clock(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

function write(card: BookCard) {
  const o = card.x[0] ?? 0
  const angles: number[] = []
  for (let n = 0; n <= card.pages; n++) {
    angles.push(card.reduced ? 0 : card.angle * card.decay ** n * (card.x[n] ?? 0))
  }

  const parts: Array<[string, string]> = [
    ['--o', o.toFixed(3)],
    ['--lift', (card.reduced ? o * 2 : 0).toFixed(2)],
  ]
  angles.forEach((angle, n) => parts.push([`--a${n}`, angle.toFixed(2)]))
  for (let n = 1; n <= card.pages; n++) {
    const gap = (angles[n - 1] ?? 0) - (angles[n] ?? 0)
    parts.push([`--shade${n}`, pageShadeOpacity(gap).toFixed(3)])
  }

  const signature = parts.map(([key, value]) => `${key}=${value}`).join(';')
  if (signature === card.lastStyle) return
  card.lastStyle = signature
  for (const [key, value] of parts) card.el.style.setProperty(key, value)
}

function tick(ts: number) {
  const dt = Math.min(0.034, Math.max(0.001, (ts - lastFrame) / 1000))
  lastFrame = ts
  let moving = false

  for (const card of cards) {
    let settled = true
    for (let n = 0; n <= card.pages; n++) {
      if (ts < (card.startAt[n] ?? 0)) {
        settled = false
        continue
      }
      let x = card.x[n] ?? 0
      let v = card.v[n] ?? 0
      const target = card.target
      v += (-STIFFNESS * (x - target) - DAMPING_COEF * v) * dt
      x += v * dt
      if (Math.abs(v) < REST_EPS_V && Math.abs(x - target) < REST_EPS_X) {
        x = target
        v = 0
      }
      else {
        settled = false
      }
      card.x[n] = x
      card.v[n] = v
    }
    write(card)
    if (!settled) moving = true
  }

  rafId = moving ? requestAnimationFrame(tick) : 0
}

function ensureLoop() {
  if (rafId) return
  lastFrame = clock()
  rafId = requestAnimationFrame(tick)
}

function setTarget(card: BookCard, open: boolean) {
  const target: 0 | 1 = open ? 1 : 0
  if (card.target === target) {
    ensureLoop()
    return
  }
  card.target = target
  const at = clock()
  for (let n = 0; n <= card.pages; n++) {
    card.startAt[n] = at + STAGGER_MS * (open ? n : card.pages - n)
  }
  ensureLoop()
}

/**
 * 书的翻开效果：cover 领转，页子按 28ms 错峰跟随，全部跑在一个 rAF 里。
 * 触摸设备没有 hover，由调用方在 pointerdown 时 open、抬起时 close。
 */
export function useBookOpen(options: { pages?: number, angle?: number, decay?: number } = {}) {
  const stage = ref<HTMLElement | null>(null)
  const pages = options.pages ?? 4
  const angle = options.angle ?? 42
  const decay = options.decay ?? 0.7
  let card: BookCard | null = null

  onMounted(() => {
    if (!stage.value) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    card = {
      el: stage.value,
      pages,
      angle,
      decay,
      reduced,
      target: 0,
      x: new Array(pages + 1).fill(0),
      v: new Array(pages + 1).fill(0),
      startAt: new Array(pages + 1).fill(0),
      lastStyle: '',
    }
    write(card)
    cards.add(card)
  })

  onBeforeUnmount(() => {
    if (card) cards.delete(card)
    card = null
  })

  function open() {
    if (card) setTarget(card, true)
  }

  function close() {
    if (card) setTarget(card, false)
  }

  return { stage, open, close }
}
