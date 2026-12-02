<script setup lang="ts">
import type { FeedLite } from '~/utils/reader'
import { bookColor, toNumber } from '~/utils/reader'

const props = defineProps<{ feed: FeedLite; index?: number }>()

const router = useRouter()
const PAGES = 4
const ANGLE = 46
const DECAY = 0.45
const STAGGER = 28
const OPEN_LEAD_MS = 380

const unread = computed(() => toNumber(props.feed.unread))
const title = computed(() => String(props.feed.title || '未命名订阅'))
const serial = computed(() => (props.index ? String(props.index).padStart(2, '0') : ''))
const to = computed(() => `/feed/${props.feed.id}`)

function pageAngle(n: number) {
  return `-${(ANGLE * DECAY ** n).toFixed(2)}deg`
}

let touchTap = false
let pressOrigin: { x: number, y: number } | null = null
let closeTimer: number | null = null

function clearCloseTimer() {
  if (closeTimer !== null) {
    window.clearTimeout(closeTimer)
    closeTimer = null
  }
}

function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse') return
  clearCloseTimer()
  pressOrigin = { x: event.clientX, y: event.clientY }
  touchTap = true
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'mouse' || !pressOrigin) return
  // 手指划动多半是在滚列表，别把这次当成点击
  if (Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y) > 8) {
    pressOrigin = null
    touchTap = false
  }
}

function onPointerUp() {
  pressOrigin = null
  clearCloseTimer()
  closeTimer = window.setTimeout(() => { touchTap = false }, 900)
}

function onClick(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  clearCloseTimer()

  if (!touchTap) {
    void router.push(to.value)
    return
  }

  // 触屏：按下时书已经在翻开，这里等动画播完再跳转
  touchTap = false
  window.setTimeout(() => { void router.push(to.value) }, OPEN_LEAD_MS)
}

onBeforeUnmount(clearCloseTimer)
</script>

<template>
  <a
    :href="to"
    class="book-card min-w-0"
    @click="onClick"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <div class="book-stage">
      <span class="book-shadows" aria-hidden="true">
        <span class="shadow-rest" />
        <span class="shadow-open" />
      </span>

      <div class="book-body">
        <span class="book-back" aria-hidden="true" />

        <span
          v-for="n in PAGES"
          :key="n"
          class="book-page"
          aria-hidden="true"
          :style="{
            zIndex: PAGES + 1 - n,
            '--open-angle': pageAngle(n),
            '--open-delay': `${STAGGER * n}ms`,
            '--close-delay': `${STAGGER * (PAGES - n)}ms`,
          }"
        >
          <span class="book-page-lines" />
          <span class="book-page-shade" />
        </span>

        <span
          class="book-cover"
          :style="{
            '--book-color': bookColor(title),
            '--open-angle': `-${ANGLE}deg`,
            '--open-delay': '0ms',
            '--close-delay': `${STAGGER * PAGES}ms`,
          }"
        >
          <span v-if="serial" class="book-serial" aria-hidden="true">{{ serial }}</span>
          <span class="book-scrim" aria-hidden="true" />
          <span class="book-name" :title="title">{{ title }}</span>
          <span v-if="unread > 0" class="book-badge">{{ unread > 99 ? '99+' : unread }}</span>
        </span>
      </div>
    </div>

    <p class="mt-1.5 text-[0.7rem] text-secondary-light">
      {{ unread > 0 ? `${unread} 篇未读` : '已读完' }}
    </p>
  </a>
</template>
