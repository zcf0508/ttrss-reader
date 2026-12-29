/**
 * 朗读功能的 DOM 辅助：收集可朗读的内容块、把字符偏移映射为 Range、
 * 用 CSS Custom Highlight API 高亮当前句。只在浏览器里调用。
 */

export interface SpeechBlock {
  el: HTMLElement
  text: string
}

const BLOCK_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, figcaption, td, th, dd, dt'
const HIGHLIGHT_NAME = 'tts-sentence'

interface HighlightRegistryLike {
  set(name: string, highlight: unknown): void
  delete(name: string): void
}

type HighlightCtor = new (...ranges: Range[]) => unknown

function highlightRegistry(): HighlightRegistryLike | null {
  const css = (globalThis as { CSS?: { highlights?: HighlightRegistryLike } }).CSS
  const ctor = (globalThis as { Highlight?: HighlightCtor }).Highlight
  if (!css?.highlights || typeof ctor !== 'function') return null
  return css.highlights
}

/** 收集文章正文里最内层的内容块（跳过代码），块内 text 与 DOM textContent 一致，偏移可直接映射回 DOM */
export function collectSpeechBlocks(root: ParentNode): SpeechBlock[] {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR))
  const blocks: SpeechBlock[] = []

  for (const el of candidates) {
    // <pre> / <code> 里的内容是代码，读出来没有意义
    if (el.closest('pre, code')) continue
    // 只留最内层块：blockquote > p、li > p 这类嵌套不重复朗读
    if (candidates.some(other => other !== el && el.contains(other))) continue
    const text = el.textContent ?? ''
    if (!text.trim()) continue
    blocks.push({ el, text })
  }

  return blocks
}

/** 把块内字符偏移映射成 DOM Range；偏移越界或块内没有文本节点时返回 null */
export function rangeForOffsets(el: Node, start: number, end: number): Range | null {
  if (typeof document === 'undefined' || end <= start) return null

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let pos = 0
  let startNode: Text | null = null
  let startOffset = 0
  let endNode: Text | null = null
  let endOffset = 0

  let node = walker.nextNode()
  while (node) {
    const text = node as Text
    const length = text.data.length
    if (!startNode && pos + length > start) {
      startNode = text
      startOffset = start - pos
    }
    if (startNode && pos + length >= end) {
      endNode = text
      endOffset = end - pos
      break
    }
    pos += length
    node = walker.nextNode()
  }

  if (!startNode || !endNode) return null

  const range = document.createRange()
  range.setStart(startNode, Math.max(0, Math.min(startOffset, startNode.data.length)))
  range.setEnd(endNode, Math.max(0, Math.min(endOffset, endNode.data.length)))
  return range
}

/** 高亮当前朗读句；浏览器不支持 Highlight API 时静默跳过 */
export function setSpeechHighlight(range: Range | null): void {
  const registry = highlightRegistry()
  if (!registry) return
  if (range) {
    const ctor = (globalThis as { Highlight?: HighlightCtor }).Highlight!
    registry.set(HIGHLIGHT_NAME, new ctor(range))
  } else {
    registry.delete(HIGHLIGHT_NAME)
  }
}
