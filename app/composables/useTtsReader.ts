import { useLocalStorage } from '@vueuse/core'
import { computed, ref, shallowRef } from 'vue'
import type { ChotuTTS, VoiceId } from 'chotu-tts-web'
import { version as ttsAssetVersion } from '../../scripts/tts-assets.json'
import type { SpeechChunk } from '~/utils/tts'
import { DEFAULT_TTS_SPEED, DEFAULT_TTS_VOICE, describeTtsError, isTtsSpeed, isTtsVoice } from '~/utils/tts'

export type TtsStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

/** 引擎 wasm 与模型由 scripts/fetch-tts-assets.mjs 下载到 public/tts/<version>/，不依赖外网 CDN */
const ASSET_BASE = `/tts/${ttsAssetVersion}`
const SAMPLE_RATE = 24000
/** 提前合成并排程的音频秒数：太大占内存，太小容易断音 */
const LEAD_SECONDS = 6
const TICK_MS = 200

interface ScheduledSegment {
  index: number
  start: number
  end: number
}

interface ScheduleSpan {
  start: number
  end: number
}

function createTtsController() {
  const status = ref<TtsStatus>('idle')
  const errorMessage = ref('')
  const currentIndex = ref(-1)
  const chunks = shallowRef<SpeechChunk[]>([])
  const voice = useLocalStorage<string>('reader:tts-voice', DEFAULT_TTS_VOICE)
  if (!isTtsVoice(voice.value)) voice.value = DEFAULT_TTS_VOICE
  const speed = useLocalStorage<number>('reader:tts-speed', DEFAULT_TTS_SPEED)
  if (!isTtsSpeed(speed.value)) speed.value = DEFAULT_TTS_SPEED

  const total = computed(() => chunks.value.length)
  const currentChunk = computed<SpeechChunk | null>(() => chunks.value[currentIndex.value] ?? null)
  const currentText = computed(() => currentChunk.value?.text ?? '')

  let engine: ChotuTTS | null = null
  let enginePromise: Promise<ChotuTTS> | null = null
  let audioCtx: AudioContext | null = null
  let limiter: DynamicsCompressorNode | null = null
  const sources = new Set<AudioBufferSourceNode>()
  let segments: ScheduledSegment[] = []
  let nextPlayTime = 0
  let nextChunkToSynthesize = 0
  let generation = 0
  let abortCtl: AbortController | null = null
  let tickTimer: ReturnType<typeof setInterval> | null = null
  let pumpBusy = false

  function resolvedVoice(): string {
    return isTtsVoice(voice.value) ? voice.value : DEFAULT_TTS_VOICE
  }

  function resolvedSpeed(): number {
    return isTtsSpeed(speed.value) ? speed.value : DEFAULT_TTS_SPEED
  }

  async function ensureEngine(): Promise<ChotuTTS> {
    if (engine) return engine
    if (!enginePromise) {
      enginePromise = (async () => {
        const { ChotuTTS: TtsEngine } = await import('chotu-tts-web')
        const instance = await TtsEngine.create({
          precision: 'i8',
          assetBaseUrl: ASSET_BASE,
          wasmJsUrl: `${ASSET_BASE}/wasm/chotu_tts_core.js`,
          wasmUrl: `${ASSET_BASE}/wasm/chotu_tts_core_bg.wasm`,
        })
        engine = instance
        return instance
      })().catch((error: unknown) => {
        enginePromise = null
        throw error
      })
    }
    return enginePromise
  }

  function ensureAudio(): AudioContext {
    if (audioCtx) return audioCtx
    const Ctor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) throw new Error('AudioContext is not supported')
    audioCtx = new Ctor({ sampleRate: SAMPLE_RATE })
    limiter = audioCtx.createDynamicsCompressor()
    // 与 chotu-tts-web 内置播放器同款的峰值保护，防止瞬态爆音
    limiter.threshold.value = -1.5
    limiter.knee.value = 3
    limiter.ratio.value = 20
    limiter.attack.value = 0.001
    limiter.release.value = 0.04
    limiter.connect(audioCtx.destination)
    return audioCtx
  }

  function clearSources() {
    for (const source of sources) {
      source.onended = null
      try {
        source.stop()
      } catch {
        // 已经结束的节点无需处理
      }
    }
    sources.clear()
  }

  function resetPlaybackPosition() {
    clearSources()
    segments = []
    nextPlayTime = 0
    nextChunkToSynthesize = 0
  }

  function schedulePcm(pcm: Float32Array, sampleRate: number, rate: number): ScheduleSpan {
    const ctx = audioCtx!
    const buffer = ctx.createBuffer(1, pcm.length, sampleRate)
    buffer.getChannelData(0).set(pcm)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    source.connect(limiter ?? ctx.destination)
    const now = ctx.currentTime
    if (nextPlayTime === 0 || nextPlayTime < now + 0.01) nextPlayTime = now + 0.03
    const start = nextPlayTime
    source.start(start)
    // 变速后实际占用时长按倍率缩短 / 拉长，排程与高亮的节拍都要跟着算
    nextPlayTime += buffer.duration / rate
    sources.add(source)
    source.onended = () => {
      sources.delete(source)
    }
    return { start, end: nextPlayTime }
  }

  function startTick() {
    if (tickTimer) return
    tickTimer = setInterval(tick, TICK_MS)
  }

  function stopTick() {
    if (tickTimer) {
      clearInterval(tickTimer)
      tickTimer = null
    }
  }

  function finishPlayback() {
    generation += 1
    abortCtl = null
    resetPlaybackPosition()
    chunks.value = []
    currentIndex.value = -1
    status.value = 'idle'
    stopTick()
  }

  function failPlayback(error: unknown) {
    generation += 1
    abortCtl?.abort()
    abortCtl = null
    resetPlaybackPosition()
    chunks.value = []
    currentIndex.value = -1
    errorMessage.value = describeTtsError(error)
    status.value = 'error'
    stopTick()
    void audioCtx?.suspend()
  }

  /**
   * 边合成边排程：只提前合成 LEAD_SECONDS 秒的音频，播到哪补到哪。
   * token 与 generation 不一致说明已被停止 / 重开，立即收手（同一时间只允许一个合成循环）。
   */
  async function pump(token: number) {
    if (pumpBusy) return
    pumpBusy = true
    try {
      while (token === generation && status.value === 'playing') {
        if (nextChunkToSynthesize >= chunks.value.length) break
        const ctx = audioCtx
        if (!ctx) break
        if (nextPlayTime - ctx.currentTime >= LEAD_SECONDS) break

        const index = nextChunkToSynthesize
        const item = chunks.value[index]
        if (!item) break

        let tts: ChotuTTS
        try {
          tts = await ensureEngine()
        } catch (error) {
          if (token === generation) failPlayback(error)
          return
        }
        if (token !== generation) return

        let segStart = -1
        let segEnd = -1
        try {
          for await (const part of tts.stream(item.text, { voice: resolvedVoice() as VoiceId, signal: abortCtl?.signal })) {
            if (token !== generation) return
            const span = schedulePcm(part.pcm, part.sampleRate, resolvedSpeed())
            if (segStart < 0) segStart = span.start
            segEnd = span.end
          }
        } catch (error) {
          if (token === generation) failPlayback(error)
          return
        }
        if (token !== generation) return

        if (segStart >= 0 && segEnd > segStart) {
          segments.push({ index, start: segStart, end: segEnd })
        }
        nextChunkToSynthesize = index + 1
      }
    } finally {
      pumpBusy = false
    }
  }

  function tick() {
    if (status.value !== 'playing' || !audioCtx) return
    const now = audioCtx.currentTime

    let index = currentIndex.value
    for (const segment of segments) {
      if (segment.start <= now + 0.02) index = segment.index
      else break
    }
    if (index !== currentIndex.value) currentIndex.value = index

    if (nextChunkToSynthesize >= chunks.value.length) {
      const last = segments[segments.length - 1]
      if (!last || now >= last.end + 0.05) {
        finishPlayback()
        return
      }
    }
    void pump(generation)
  }

  async function play(nextChunks: SpeechChunk[], from = 0) {
    if (!nextChunks.length) return
    const token = ++generation
    abortCtl?.abort()
    abortCtl = new AbortController()
    resetPlaybackPosition()
    chunks.value = nextChunks
    const startIndex = Math.min(Math.max(from, 0), nextChunks.length - 1)
    nextChunkToSynthesize = startIndex
    currentIndex.value = startIndex
    errorMessage.value = ''
    status.value = 'loading'
    startTick()
    try {
      // 必须在用户手势的同步调用栈里创建 / 恢复 AudioContext，否则移动端会拦截自动播放
      const ctx = ensureAudio()
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      await ensureEngine()
      if (token !== generation) return
      status.value = 'playing'
      void pump(token)
    } catch (error) {
      if (token === generation) failPlayback(error)
    }
  }

  function pause() {
    if (status.value !== 'playing') return
    status.value = 'paused'
    void audioCtx?.suspend()
  }

  function resume() {
    if (status.value !== 'paused') return
    status.value = 'playing'
    void audioCtx?.resume().catch(() => {})
    void pump(generation)
  }

  function stop() {
    generation += 1
    abortCtl?.abort()
    abortCtl = null
    resetPlaybackPosition()
    chunks.value = []
    currentIndex.value = -1
    errorMessage.value = ''
    status.value = 'idle'
    stopTick()
    void audioCtx?.suspend()
  }

  function setVoice(id: string) {
    if (!isTtsVoice(id) || id === voice.value) return
    voice.value = id
    // 正在读或暂停时换音色：从当前句重新开始，别把前半句丢掉
    if (status.value === 'playing' || status.value === 'paused') {
      void play(chunks.value.slice(), Math.max(currentIndex.value, 0))
    }
  }

  function toggle() {
    if (status.value === 'playing') pause()
    else if (status.value === 'paused') resume()
  }

  function setSpeed(next: number) {
    if (!isTtsSpeed(next) || next === speed.value) return
    speed.value = next
    // 正在读或暂停时改语速：从当前句重新开始，新倍率立即生效
    if (status.value === 'playing' || status.value === 'paused') {
      void play(chunks.value.slice(), Math.max(currentIndex.value, 0))
    }
  }

  return {
    status,
    errorMessage,
    currentIndex,
    total,
    currentChunk,
    currentText,
    voice,
    speed,
    play,
    pause,
    resume,
    stop,
    toggle,
    setVoice,
    setSpeed,
  }
}

let controller: ReturnType<typeof createTtsController> | null = null

/** 全局唯一的朗读控制器：引擎与 AudioContext 在同一个标签页里复用 */
export function useTtsReader() {
  if (!controller) controller = createTtsController()
  return controller
}
