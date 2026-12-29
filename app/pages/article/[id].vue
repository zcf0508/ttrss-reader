<script setup lang="ts">
import { useDebounceFn, useTitle, useWindowScroll, useWindowSize } from '@vueuse/core'
import { onBeforeUnmount } from 'vue'
import { useTtrss } from '~/composables/useTtrss'
import { useTtsReader } from '~/composables/useTtsReader'
import { buildSpeechChunks } from '~/utils/tts'
import type { SpeechChunk } from '~/utils/tts'
import { collectSpeechBlocks, rangeForOffsets, setSpeechHighlight } from '~/utils/ttsDom'
import type { SpeechBlock } from '~/utils/ttsDom'
import {
  computeReadingProgress,
  estimateReadingMinutes,
  formatRelativeTime,
  loopNextId,
  loopPrevId,
  parseTtRssTime,
  readerBodyStyle,
  toNumber,
} from '~/utils/reader'
import type { ArticleLite } from '~/utils/reader'

const route = useRoute()
const router = useRouter()
const ttrss = useTtrss()
const settings = useReaderSettings()
const feeds = useFeeds()
const store = useHeadlineStore()
const { isDark, toggleTheme } = useTheme()

const article = ref<ArticleLite | null>(null)
const siblings = ref<ArticleLite[]>([])
const loading = ref(true)
const error = ref('')
const documentHeight = ref(0)
const settingsOpen = ref(false)
const barHidden = ref(false)
const ttsOpen = ref(false)
const contentEl = ref<HTMLElement | null>(null)
const speechBlocks = shallowRef<SpeechBlock[]>([])
const speechChunks = shallowRef<SpeechChunk[]>([])

const {
  status: ttsStatus,
  errorMessage: ttsError,
  currentIndex: ttsIndex,
  total: ttsTotal,
  currentText: ttsText,
  currentChunk: ttsChunk,
  voice: ttsVoice,
  speed: ttsSpeed,
  play: ttsPlay,
  pause: ttsPause,
  resume: ttsResume,
  stop: ttsStop,
  setVoice: ttsSetVoice,
  setSpeed: ttsSetSpeed,
} = useTtsReader()

const articleId = computed(() => {
  const raw = route.params.id
  return Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '')
})
const feedId = computed(() => {
  const raw = route.query.feed
  return Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '')
})
const isUnreadView = computed(() => feedId.value === 'unread')
const apiFeedId = computed(() => (isUnreadView.value ? '-4' : feedId.value))
const siblingViewMode = computed<'unread' | 'all_articles'>(() => (isUnreadView.value ? 'unread' : 'all_articles'))

const positionKey = computed(() => `reader:pos:${articleId.value}`)
const savedPosition = useLocalStorage<number>(positionKey, 0)

const { y } = useWindowScroll({ throttle: 80 })
const { height: viewportHeight } = useWindowSize()

const progress = computed(() => computeReadingProgress(y.value, documentHeight.value, viewportHeight.value))
const percent = computed(() => Math.round(progress.value * 100))
const minutes = computed(() => estimateReadingMinutes(article.value?.content))
const prevId = computed(() => loopPrevId(siblings.value, articleId.value))
const nextId = computed(() => loopNextId(siblings.value, articleId.value))
const isStarred = computed(() => toNumber(article.value?.marked) > 0)

function titleOf(id: string | null): string {
  if (!id) return '没有更多'
  const found = siblings.value.find(item => String(item.id) === id)
  return String(found?.title ?? '未命名')
}

const prevTitle = computed(() => titleOf(prevId.value))
const nextTitle = computed(() => titleOf(nextId.value))
const sourceUrl = computed(() => (typeof article.value?.link === 'string' ? article.value.link : undefined))

const bodyStyle = computed(() => readerBodyStyle({
  fontSize: settings.fontSize.value,
  lineHeight: settings.lineHeight.value,
  measure: settings.measure.value,
  font: settings.font.value,
}))

const toneClass = computed(() => (!isDark.value && settings.tone.value === 'sepia' ? 'reader-tone-sepia' : ''))
const scrimHeight = computed(() => (documentHeight.value > 0 ? `${documentHeight.value}px` : '100dvh'))
const ttsButtonIcon = computed<'volume' | 'play' | 'pause'>(() => {
  if (ttsStatus.value === 'playing') return 'pause'
  if (ttsStatus.value === 'paused') return 'play'
  return 'volume'
})

useTitle(() => (article.value ? `${article.value.title} · 慢读` : '阅读 · 慢读'))

function updateMetrics() {
  documentHeight.value = document.documentElement.scrollHeight
}

function savePosition() {
  if (article.value) savedPosition.value = Math.round(y.value)
}

const savePositionDebounced = useDebounceFn(savePosition, 400)

function fixContent() {
  document.querySelectorAll<HTMLImageElement>('.prose-read img').forEach((img) => {
    const lazy = img.getAttribute('data-src') || img.getAttribute('data-original')
    if (lazy && (!img.src || img.src.startsWith('data:'))) img.src = lazy
    img.setAttribute('referrerpolicy', 'no-referrer')
    img.setAttribute('loading', 'lazy')
  })
  updateMetrics()
}

function rebuildSpeech() {
  const root = contentEl.value
  if (!root) {
    speechBlocks.value = []
    speechChunks.value = []
    return
  }
  const blocks = collectSpeechBlocks(root)
  speechBlocks.value = blocks
  speechChunks.value = buildSpeechChunks(blocks.map(block => block.text))
}

function startTts() {
  if (!speechChunks.value.length) return
  ttsOpen.value = false
  void ttsPlay(speechChunks.value)
}

function startTtsFromSheet() {
  if (ttsStatus.value === 'paused') {
    ttsOpen.value = false
    ttsResume()
    return
  }
  startTts()
}

function onTtsButton() {
  if (ttsStatus.value === 'playing') {
    ttsPause()
    return
  }
  if (ttsStatus.value === 'paused') {
    ttsResume()
    return
  }
  if (ttsStatus.value === 'loading') {
    ttsStop()
    return
  }
  ttsOpen.value = true
}

function toggleTts() {
  if (ttsStatus.value === 'playing') ttsPause()
  else ttsResume()
}

function followSpeech(range: Range) {
  const rect = range.getBoundingClientRect()
  if (!rect.height) return
  const topBound = 72
  const bottomBound = window.innerHeight - 150
  if (rect.top >= topBound && rect.bottom <= bottomBound) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({
    top: window.scrollY + rect.top - window.innerHeight * 0.32,
    behavior: reduceMotion ? 'auto' : 'smooth',
  })
}

watch(ttsChunk, (chunk) => {
  if (!chunk) {
    setSpeechHighlight(null)
    return
  }
  const block = speechBlocks.value[chunk.blockIndex]
  if (!block) {
    setSpeechHighlight(null)
    return
  }
  const range = rangeForOffsets(block.el, chunk.start, chunk.end)
  setSpeechHighlight(range)
  if (range && ttsStatus.value === 'playing') followSpeech(range)
})

async function load() {
  loading.value = true
  error.value = ''
  article.value = null
  siblings.value = []
  barHidden.value = false
  settingsOpen.value = false
  ttsOpen.value = false
  if (ttsStatus.value !== 'idle') ttsStop()
  setSpeechHighlight(null)
  try {
    const result = await ttrss.getArticle(articleId.value)
    const found = result[0] ?? null
    if (!found) {
      error.value = '文章不存在或已被删除'
      return
    }
    article.value = found
    void ttrss.markRead([found.id]).then(() => {
      found.unread = false
      feeds.decreaseUnread(found.feed_id ?? '')
      // 只改快照里的这一条：退回去它还在列表里，只是未读点没了
      store.patchUnread(found.id, false)
    }).catch(() => {})

    if (feedId.value) {
      siblings.value = await ttrss.getHeadlines(apiFeedId.value, { limit: 60, viewMode: siblingViewMode.value })
        .catch(() => [] as ArticleLite[])
    }
  } catch (err: any) {
    error.value = err?.message ?? '加载文章失败'
  } finally {
    loading.value = false
    await nextTick()
    fixContent()
    rebuildSpeech()
    if (savedPosition.value > 0) {
      window.scrollTo({ top: savedPosition.value })
    } else {
      window.scrollTo({ top: 0 })
    }
    updateMetrics()
  }
}

async function markUnreadAndBack() {
  const current = article.value
  if (!current) return
  try {
    await ttrss.markUnread([current.id])
    current.unread = true
    store.patchUnread(current.id, true)
    void feeds.load(true)
  } catch (err: any) {
    error.value = err?.message ?? '标为未读失败'
    return
  }

  // 从「未读」进来的就回未读列表，其它视图回原来的列表
  if (feedId.value === 'unread') void router.push('/feed/unread')
  else goBack()
}

async function toggleStar() {
  if (!article.value) return
  const target = !isStarred.value
  try {
    await ttrss.toggleStarred([article.value.id], target)
    article.value = { ...article.value, marked: target }
  } catch (err: any) {
    error.value = err?.message ?? '收藏失败'
  }
}

function goBack() {
  if (feedId.value) void router.push(`/feed/${feedId.value}`)
  else void router.back()
}

function goTo(id: string | null) {
  if (!id) return
  settingsOpen.value = false
  ttsOpen.value = false
  void router.push({ path: `/article/${id}`, query: feedId.value ? { feed: feedId.value } : {} })
}

function handleKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (event.key === 'ArrowLeft' && prevId.value) goTo(prevId.value)
  if (event.key === 'ArrowRight' && nextId.value) goTo(nextId.value)
  if (event.key === 'Escape') {
    settingsOpen.value = false
    ttsOpen.value = false
  }
}

function handleDocClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (target?.closest('a, button, img')) return
  if (settingsOpen.value || ttsOpen.value) return
  barHidden.value = !barHidden.value
}

watch(y, (next, prev) => {
  if (next > prev && next > 140) barHidden.value = true
  else if (next < prev - 6) barHidden.value = false
  savePositionDebounced()
})

watch([settingsOpen, ttsOpen], ([settings, tts]) => {
  // 面板打开时锁住页面，遮罩在页面坐标里铺开，Safari 的工具栏仍显示页面本身
  document.body.style.overflow = settings || tts ? 'hidden' : ''
})

onMounted(() => {
  void load()
  window.addEventListener('resize', updateMetrics)
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('beforeunload', savePosition)
})

onBeforeUnmount(() => {
  savePosition()
  ttsStop()
  setSpeechHighlight(null)
  document.body.style.overflow = ''
  window.removeEventListener('resize', updateMetrics)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('beforeunload', savePosition)
})

watch(articleId, () => { void load() })
</script>

<template>
  <div class="reader-root" :class="toneClass" :style="isDark ? {} : {}">
    <div v-if="settingsOpen || ttsOpen" class="reader-scrim" :style="{ height: scrimHeight }" @click="settingsOpen = false; ttsOpen = false" />

    <header class="reader-bar" :class="barHidden ? 'reader-bar-hidden' : ''">
      <button type="button" class="btn-icon" aria-label="返回目录" @click="goBack">
        <AppIcon name="back" size="1.2em" />
      </button>
      <p class="min-w-0 flex-1 truncate text-[0.76rem] text-secondary">
        {{ article?.feed_title ?? '阅读' }}<span v-if="article" class="text-secondary-light"> · {{ percent }}%</span>
      </p>
      <button
        type="button"
        class="btn-icon"
        :class="ttsStatus !== 'idle' ? '!text-primary' : ''"
        :aria-label="ttsStatus === 'playing' ? '暂停朗读' : '朗读'"
        @click="onTtsButton"
      >
        <AppIcon :name="ttsButtonIcon" size="1.15em" />
      </button>
      <button type="button" class="btn-icon" aria-label="阅读设置" @click="settingsOpen = true">
        <AppIcon name="settings" size="1.15em" />
      </button>
      <button
        type="button"
        class="btn-icon"
        :class="isStarred ? '!text-primary' : ''"
        aria-label="收藏"
        @click="toggleStar"
      >
        <AppIcon name="bookmark" size="1.15em" />
      </button>
      <button
        type="button"
        class="btn-icon"
        aria-label="标为未读并返回列表"
        title="标为未读"
        @click="markUnreadAndBack"
      >
        <AppIcon name="unread" size="1.15em" />
      </button>
      <span class="reader-progress" :style="{ transform: `scaleX(${progress})` }" aria-hidden="true" />
    </header>

    <div v-if="loading" class="reader-doc">
      <div class="skeleton h-7 w-11/12" />
      <div class="skeleton mt-3 h-7 w-2/3" />
      <div class="skeleton mt-5 h-3 w-1/3" />
      <div class="mt-9 space-y-3.5">
        <div v-for="i in 10" :key="i" class="skeleton h-3.5" :class="i % 3 === 0 ? 'w-3/4' : 'w-full'" />
      </div>
    </div>

    <div v-else-if="error" class="reader-doc text-center">
      <p class="mt-16 text-[0.95rem] font-medium">{{ error }}</p>
      <button type="button" class="btn-outline mt-5" @click="load">重试</button>
    </div>

    <article v-else-if="article" class="reader-doc" :style="bodyStyle" @click="handleDocClick">
      <p class="reader-meta">
        <span>{{ article.feed_title }}</span>
        <template v-if="article.author"><span aria-hidden="true">·</span><span>{{ article.author }}</span></template>
        <span aria-hidden="true">·</span>
        <span>{{ formatRelativeTime(parseTtRssTime(article.updated)) }}</span>
        <template v-if="minutes"><span aria-hidden="true">·</span><span>约 {{ minutes }} 分钟</span></template>
      </p>

      <h1 class="reader-title">{{ article.title }}</h1>

      <div ref="contentEl" class="prose-read reader-content" v-html="article.content ?? ''" />
    </article>

    <ReaderTtsBar
      v-if="ttsStatus !== 'idle'"
      :status="ttsStatus"
      :current-text="ttsText"
      :index="ttsIndex"
      :total="ttsTotal"
      :speed="ttsSpeed"
      :error-message="ttsError"
      @toggle="toggleTts"
      @stop="ttsStop"
      @open="ttsOpen = true"
    />

    <ReaderPager
      v-else-if="!loading && !error && article && siblings.length"
      :prev-id="prevId"
      :prev-title="prevTitle"
      :next-id="nextId"
      :next-title="nextTitle"
      :source-url="sourceUrl"
      @prev="goTo(prevId)"
      @next="goTo(nextId)"
    />

    <ReaderSettings
      v-if="settingsOpen"
      :font-size="settings.fontSize.value"
      :line-height="settings.lineHeight.value"
      :measure="settings.measure.value"
      :font="settings.font.value"
      :tone="settings.tone.value"
      :is-dark="isDark"
      @close="settingsOpen = false"
      @increase="settings.increaseFont"
      @decrease="settings.decreaseFont"
      @cycle-line-height="settings.cycleLineHeight"
      @update:measure="settings.measure.value = $event"
      @update:font="settings.font.value = $event"
      @update:tone="settings.tone.value = $event"
      @toggle-theme="toggleTheme"
    />

    <ReaderTtsSheet
      v-if="ttsOpen"
      :voice="ttsVoice"
      :speed="ttsSpeed"
      :status="ttsStatus"
      :available="speechChunks.length > 0"
      :error-message="ttsError"
      @close="ttsOpen = false"
      @start="startTtsFromSheet"
      @update:voice="ttsSetVoice"
      @update:speed="ttsSetSpeed"
    />
  </div>
</template>
