<script setup lang="ts">
import type { FeedLite } from '~/utils/reader'
import { bookColor, toNumber } from '~/utils/reader'

const props = defineProps<{ feed: FeedLite; index?: number }>()

const router = useRouter()
const PAGES = 4
const OPEN_LEAD_MS = 380
// 封面转得比页子多，才露得出书页的边；页子衰减更陡，只留一条页边阶梯
const { stage, open, close } = useBookOpen({ pages: PAGES, angle: 32, decay: 0.55 })

const unread = computed(() => toNumber(props.feed.unread))
const title = computed(() => String(props.feed.title || '未命名订阅'))
const serial = computed(() => (props.index ? String(props.index).padStart(2, '0') : ''))
const to = computed(() => `/feed/${props.feed.id}`)

// 翻开时把整张卡抬起来，否则会被相邻卡片压住
const lifted = ref(false)
let pressOrigin: { x: number, y: number } | null = null
let touchTap = false
let closeTimer: number | null = null

function pageZ(n: number) {
  return (PAGES + 1 - n) * 0.6
}
const coverZ = (PAGES + 1) * 0.6

function beginOpen() {
  lifted.value = true
  open()
}

function beginClose() {
  lifted.value = false
  close()
}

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
  beginOpen()
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'mouse' || !pressOrigin) return
  // 手指在卡片上滑动多半是在滚列表，别让书一直开着
  if (Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y) > 8) {
    pressOrigin = null
    touchTap = false
    beginClose()
  }
}

function onPointerUp(event: PointerEvent) {
  if (event.pointerType === 'mouse') return
  pressOrigin = null
  // 轻点会紧接着触发 click，那边会带着翻开动画跳转；这里只兜底收起
  if (touchTap) {
    clearCloseTimer()
    closeTimer = window.setTimeout(() => {
      touchTap = false
      beginClose()
    }, 900)
  }
}

function onClick(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  clearCloseTimer()

  if (!touchTap) {
    void router.push(to.value)
    return
  }

  // 触屏：先把书翻开，再跳转，别让动画来不及出现
  touchTap = false
  beginOpen()
  window.setTimeout(() => { void router.push(to.value) }, OPEN_LEAD_MS)
}

onBeforeUnmount(clearCloseTimer)
</script>

<template>
  <a
    :href="to"
    class="book-card min-w-0"
    :class="lifted ? 'is-open' : ''"
    @click="onClick"
    @mouseenter="beginOpen"
    @mouseleave="beginClose"
    @focus="beginOpen"
    @blur="beginClose"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @pointerleave="onPointerUp"
  >
    <div ref="stage" class="book-stage">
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
          :style="{ transform: `translateZ(${pageZ(n)}px) rotateY(calc(var(--a${n}, 0) * -1deg))` }"
        >
          <span class="book-page-lines" />
          <span class="book-page-shade" :style="{ opacity: `var(--shade${n}, 0)` }" />
        </span>

        <span
          class="book-cover"
          :style="{
            '--book-color': bookColor(title),
            transform: `translateY(calc(var(--lift, 0px) * -1)) translateZ(${coverZ}px) rotateY(calc(var(--a0, 0) * -1deg))`,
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
