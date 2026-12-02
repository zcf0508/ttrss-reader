<script setup lang="ts">
import type { FeedLite } from '~/utils/reader'
import { bookColor, toNumber } from '~/utils/reader'

const props = defineProps<{ feed: FeedLite; index?: number }>()

const PAGES = 4
const { stage, open, close } = useBookOpen({ pages: PAGES, angle: 42 })

const unread = computed(() => toNumber(props.feed.unread))
const title = computed(() => String(props.feed.title || '未命名订阅'))
const serial = computed(() => (props.index ? String(props.index).padStart(2, '0') : ''))

function pageZ(n: number) {
  return (PAGES + 1 - n) * 0.6
}
const coverZ = (PAGES + 1) * 0.6

let pressOrigin: { x: number, y: number } | null = null

function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse') return
  pressOrigin = { x: event.clientX, y: event.clientY }
  open()
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'mouse' || !pressOrigin) return
  // 手指在卡片上滑动多半是在滚列表，别让书一直开着
  if (Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y) > 8) {
    pressOrigin = null
    close()
  }
}

function onPointerUp(event: PointerEvent) {
  if (event.pointerType === 'mouse') return
  pressOrigin = null
  close()
}
</script>

<template>
  <NuxtLink
    :to="`/feed/${props.feed.id}`"
    class="book-card min-w-0"
    @mouseenter="open"
    @mouseleave="close"
    @focus="open"
    @blur="close"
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
  </NuxtLink>
</template>
