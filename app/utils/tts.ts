/**
 * 朗读文本处理：把文章段落切成适合逐句送进 TTS 的切片。
 * 这里只做纯文本决策，DOM 与音频都留在调用方。
 */

export interface SpeechChunk {
  /** 送进 TTS 的文本（已去掉首尾空白） */
  text: string
  /** 所属内容块在 blocks 数组里的下标 */
  blockIndex: number
  /** 在所属块 textContent 里的起始偏移（含） */
  start: number
  /** 在所属块 textContent 里的结束偏移（不含） */
  end: number
}

export interface TextRange {
  text: string
  start: number
  end: number
}

/** 短于这个长度的句子并到相邻句里，避免 TTS 频繁冷启动 */
export const SPEECH_MIN_CHARS = 6
/** 单次送进 TTS 的最长字符数，超长句在标点处切断 */
export const SPEECH_MAX_CHARS = 120

const STRONG_TERMINATORS = new Set(['。', '！', '？', '!', '?', '；', ';', '…'])
const CLOSERS = new Set(['”', '’', '」', '』', '）', ')', '》', '】', ']', '"', "'"])
const SOFT_BREAKS = new Set(['，', ',', '、', '：', ':', '；', ';', ' '])
const SPEAKABLE_RE = /[\p{L}\p{N}]/u

function isWhitespace(char: string): boolean {
  return /\s/.test(char)
}

function trimRange(text: string, start: number, end: number): TextRange | null {
  let s = start
  let e = end
  while (s < e && isWhitespace(text[s]!)) s++
  while (e > s && isWhitespace(text[e - 1]!)) e--
  if (e <= s) return null
  return { text: text.slice(s, e), start: s, end: e }
}

/** 英文句点只有在后面是空白（可隔着右引号 / 右括号）时才算句末，避免切坏 2.2 这类数字 */
function isSentenceDot(text: string, index: number): boolean {
  let next = index + 1
  while (next < text.length && CLOSERS.has(text[next]!)) next++
  if (next >= text.length) return true
  return isWhitespace(text[next]!)
}

export function isSpeakableText(text: string): boolean {
  return SPEAKABLE_RE.test(text)
}

/** 按中英文句末标点和换行断句，返回的偏移可以直接在原文上 slice 出来 */
export function splitSentenceRanges(text: string): TextRange[] {
  const ranges: TextRange[] = []
  const length = text.length
  let start = 0
  let i = 0

  const flush = (end: number) => {
    const range = trimRange(text, start, end)
    if (range) ranges.push(range)
  }

  while (i < length) {
    const ch = text[i]!
    if (ch === '\n' || ch === '\r') {
      flush(i)
      while (i < length && (text[i] === '\n' || text[i] === '\r')) i++
      start = i
      continue
    }

    const endsSentence = STRONG_TERMINATORS.has(ch) || (ch === '.' && isSentenceDot(text, i))
    if (!endsSentence) {
      i++
      continue
    }

    let end = i + 1
    while (end < length && (STRONG_TERMINATORS.has(text[end]!) || text[end] === '.')) end++
    while (end < length && CLOSERS.has(text[end]!)) end++
    flush(end)
    i = end
    start = end
  }
  flush(length)
  return ranges
}

function splitLongRange(blockText: string, range: TextRange): TextRange[] {
  if (range.end - range.start <= SPEECH_MAX_CHARS) return [range]

  const pieces: TextRange[] = []
  let cursor = range.start
  const minCutOffset = Math.floor(SPEECH_MAX_CHARS * 0.4)

  while (range.end - cursor > SPEECH_MAX_CHARS) {
    const limit = cursor + SPEECH_MAX_CHARS
    let cut = -1
    for (let i = limit; i > cursor + minCutOffset; i--) {
      if (SOFT_BREAKS.has(blockText[i - 1]!)) {
        cut = i
        break
      }
    }
    if (cut === -1) cut = limit
    const piece = trimRange(blockText, cursor, cut)
    if (piece && isSpeakableText(piece.text)) pieces.push(piece)
    cursor = cut
  }

  const tail = trimRange(blockText, cursor, range.end)
  if (tail && isSpeakableText(tail.text)) pieces.push(tail)
  return pieces
}

/**
 * 把每个内容块的文本断句后切成朗读切片：
 * 过短的句子并到相邻句，过长的句子在标点处再切，偏移始终指向原块文本。
 */
export function buildSpeechChunks(blocks: string[]): SpeechChunk[] {
  const chunks: SpeechChunk[] = []

  blocks.forEach((blockText, blockIndex) => {
    if (!blockText) return

    const sentences = splitSentenceRanges(blockText).filter(range => isSpeakableText(range.text))
    const merged: TextRange[] = []
    for (const sentence of sentences) {
      const prev = merged[merged.length - 1]
      if (prev && prev.text.length < SPEECH_MIN_CHARS && sentence.end - prev.start <= SPEECH_MAX_CHARS) {
        merged[merged.length - 1] = {
          text: blockText.slice(prev.start, sentence.end),
          start: prev.start,
          end: sentence.end,
        }
      } else {
        merged.push(sentence)
      }
    }

    // 段尾的短句并回上一句，别让最后一句孤零零地重新起音
    if (merged.length >= 2) {
      const last = merged[merged.length - 1]!
      const prev = merged[merged.length - 2]!
      if (last.text.length < SPEECH_MIN_CHARS && last.end - prev.start <= SPEECH_MAX_CHARS) {
        merged.splice(merged.length - 2, 2, {
          text: blockText.slice(prev.start, last.end),
          start: prev.start,
          end: last.end,
        })
      }
    }

    for (const range of merged) {
      for (const piece of splitLongRange(blockText, range)) {
        chunks.push({ text: piece.text, blockIndex, start: piece.start, end: piece.end })
      }
    }
  })

  return chunks
}

export type TtsVoiceGroup = 'zh' | 'en'

export interface TtsVoiceOption {
  id: string
  label: string
  group: TtsVoiceGroup
}

/** 与 chotu-tts-web 内置的 10 个音色一一对应，顺序也一致（中文在前） */
export const TTS_VOICES: readonly TtsVoiceOption[] = [
  { id: 'zf_wenjing', label: '文静', group: 'zh' },
  { id: 'zm_zheyuan', label: '哲远', group: 'zh' },
  { id: 'af_heart', label: 'Heart', group: 'en' },
  { id: 'am_adam', label: 'Adam', group: 'en' },
  { id: 'af_bella', label: 'Bella', group: 'en' },
  { id: 'af_nicole', label: 'Nicole', group: 'en' },
  { id: 'am_fenrir', label: 'Fenrir', group: 'en' },
  { id: 'am_michael', label: 'Michael', group: 'en' },
  { id: 'bf_emma', label: 'Emma', group: 'en' },
  { id: 'bm_lewis', label: 'Lewis', group: 'en' },
]

export const DEFAULT_TTS_VOICE = 'zf_wenjing'

export function isTtsVoice(value: unknown): value is string {
  return typeof value === 'string' && TTS_VOICES.some(voice => voice.id === value)
}

export interface TtsSpeedOption {
  value: number
  label: string
}

/** 语速档位：通过 AudioBufferSourceNode.playbackRate 变速，会连带轻微变调 */
export const TTS_SPEEDS: readonly TtsSpeedOption[] = [
  { value: 0.75, label: '0.75×' },
  { value: 1, label: '1×' },
  { value: 1.25, label: '1.25×' },
  { value: 1.5, label: '1.5×' },
]

export const DEFAULT_TTS_SPEED = 1

export function isTtsSpeed(value: unknown): value is number {
  return typeof value === 'number' && TTS_SPEEDS.some(speed => speed.value === value)
}

export function describeTtsError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  if (/Failed to fetch|network|Load failed/i.test(message)) return '朗读资源加载失败，请检查网络后重试'
  if (/AudioContext|sample rate/i.test(message)) return '当前浏览器不支持音频播放'
  if (/WebAssembly|wasm/i.test(message)) return '当前浏览器无法启用朗读引擎'
  return message ? `朗读失败：${message}` : '朗读失败，请稍后重试'
}
