import { describe, expect, it } from 'vitest'
import { VOICES } from 'chotu-tts-web'
import ttsAssets from '../scripts/tts-assets.json'
import {
  DEFAULT_TTS_SPEED,
  DEFAULT_TTS_VOICE,
  SPEECH_MAX_CHARS,
  TTS_SPEEDS,
  TTS_VOICES,
  buildSpeechChunks,
  describeTtsError,
  isTtsSpeed,
  isTtsVoice,
  splitSentenceRanges,
} from '../app/utils/tts'

describe('sentence splitting', () => {
  it('Given Chinese sentences, When split, Then terminators stay with their sentence and offsets slice back to the text', () => {
    const text = '第一句。第二句！第三句？'
    const ranges = splitSentenceRanges(text)
    expect(ranges.map(range => range.text)).toEqual(['第一句。', '第二句！', '第三句？'])
    for (const range of ranges) expect(text.slice(range.start, range.end)).toBe(range.text)
  })

  it('Given English text, When split, Then dots inside numbers do not end a sentence', () => {
    const text = 'Version 2.2 is out. Try it now!'
    expect(splitSentenceRanges(text).map(range => range.text)).toEqual(['Version 2.2 is out.', 'Try it now!'])
  })

  it('Given closing quotes, ellipsis and line breaks, When split, Then they break as one sentence each', () => {
    const text = '他说：“好。”\n然后走了……真的'
    const parts = splitSentenceRanges(text).map(range => range.text)
    expect(parts).toEqual(['他说：“好。”', '然后走了……', '真的'])
  })

  it('Given leading or trailing whitespace, When split, Then ranges are trimmed and still point at the source', () => {
    const text = '  第一句。  第二句。 '
    const ranges = splitSentenceRanges(text)
    expect(ranges.map(range => range.text)).toEqual(['第一句。', '第二句。'])
    for (const range of ranges) expect(text.slice(range.start, range.end)).toBe(range.text)
  })
})

describe('speech chunks', () => {
  it('Given paragraphs, When chunked, Then each chunk carries its block index and offsets into that block', () => {
    const blocks = ['第一段第一句。第一段第二句。', '第二段。']
    const chunks = buildSpeechChunks(blocks)
    expect(chunks.map(chunk => chunk.text)).toEqual(['第一段第一句。', '第一段第二句。', '第二段。'])
    expect(chunks[0]).toMatchObject({ blockIndex: 0, start: 0, end: 7 })
    const last = chunks[chunks.length - 1]!
    expect(last.blockIndex).toBe(1)
    expect(blocks[last.blockIndex]!.slice(last.start, last.end)).toBe(last.text)
  })

  it('Given a short sentence, When chunked, Then it merges into the next sentence of the same block', () => {
    const chunks = buildSpeechChunks(['好吧。这是一句足够长的正文内容。'])
    expect(chunks).toHaveLength(1)
    expect(chunks[0]!.text).toBe('好吧。这是一句足够长的正文内容。')
  })

  it('Given a short tail sentence, When chunked, Then it merges back into the previous sentence', () => {
    const chunks = buildSpeechChunks(['这是一句足够长的正文内容。嗯。'])
    expect(chunks).toHaveLength(1)
    expect(chunks[0]!.text).toBe('这是一句足够长的正文内容。嗯。')
  })

  it('Given an overlong sentence, When chunked, Then it is cut at punctuation within the limit without losing text', () => {
    const long = `${'甲'.repeat(50)}，${'乙'.repeat(50)}，${'丙'.repeat(50)}。`
    const chunks = buildSpeechChunks([long])
    expect(chunks.length).toBeGreaterThan(1)
    for (const chunk of chunks) {
      expect(chunk.text.length).toBeLessThanOrEqual(SPEECH_MAX_CHARS)
      expect(long.slice(chunk.start, chunk.end)).toBe(chunk.text)
    }
    expect(chunks.map(chunk => chunk.text).join('')).toBe(long)
  })

  it('Given overlong text without any punctuation, When chunked, Then it falls back to hard cuts', () => {
    const long = '字'.repeat(300)
    const chunks = buildSpeechChunks([long])
    expect(chunks.map(chunk => chunk.text).join('')).toBe(long)
    expect(chunks.every(chunk => chunk.text.length <= SPEECH_MAX_CHARS)).toBe(true)
  })

  it('Given punctuation-only or blank blocks, When chunked, Then nothing is queued', () => {
    expect(buildSpeechChunks(['———', '   ', '', '！？'])).toEqual([])
  })
})

describe('tts voices', () => {
  it('Given the bundled chotu-tts-web voices, When compared, Then our options list the same ids in the same order', () => {
    expect(TTS_VOICES.map(voice => voice.id)).toEqual(VOICES.map(voice => voice.id))
  })

  it('Given unknown voice ids, When validated, Then only bundled voices pass', () => {
    expect(isTtsVoice(DEFAULT_TTS_VOICE)).toBe(true)
    expect(isTtsVoice('nope')).toBe(false)
    expect(isTtsVoice(undefined)).toBe(false)
    expect(isTtsVoice(42)).toBe(false)
  })
})

describe('tts speeds', () => {
  it('Given speed options, When validated, Then only listed speeds pass and 1x is available', () => {
    expect(TTS_SPEEDS.some(speed => speed.value === 1)).toBe(true)
    expect(isTtsSpeed(DEFAULT_TTS_SPEED)).toBe(true)
    expect(isTtsSpeed(0.75)).toBe(true)
    expect(isTtsSpeed(3)).toBe(false)
    expect(isTtsSpeed(0)).toBe(false)
    expect(isTtsSpeed('1')).toBe(false)
    expect(isTtsSpeed(undefined)).toBe(false)
  })
})

describe('tts asset manifest', () => {
  it('Given the bundled voice list, When checked against the manifest, Then every voice file is listed for download', () => {
    const paths = new Set(ttsAssets.files.map(file => file.path))
    for (const voice of TTS_VOICES) expect(paths.has(`models/voices/${voice.id}.bin`)).toBe(true)
    expect(paths.has('models/chotu_v0_3_stream_i8.ctts')).toBe(true)
    expect(paths.has('wasm/chotu_tts_core.js')).toBe(true)
    expect(paths.has('wasm/chotu_tts_core_bg.wasm')).toBe(true)
  })
})

describe('tts error descriptions', () => {
  it('Given failures, When described, Then each maps to a readable message', () => {
    expect(describeTtsError(new TypeError('Failed to fetch'))).toBe('朗读资源加载失败，请检查网络后重试')
    expect(describeTtsError(new Error('AudioContext is not supported'))).toBe('当前浏览器不支持音频播放')
    expect(describeTtsError(new Error('WebAssembly compile failed'))).toBe('当前浏览器无法启用朗读引擎')
    expect(describeTtsError(new Error('boom'))).toBe('朗读失败：boom')
    expect(describeTtsError(null)).toBe('朗读失败，请稍后重试')
    expect(describeTtsError('')).toBe('朗读失败，请稍后重试')
  })
})
