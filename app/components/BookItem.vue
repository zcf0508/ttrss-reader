<script setup lang="ts">
import type { FeedLite } from '~/utils/reader'
import { bookColor, coverInitial, toNumber } from '~/utils/reader'

const props = defineProps<{ feed: FeedLite }>()

const unread = computed(() => toNumber(props.feed.unread))
</script>

<template>
  <NuxtLink :to="`/feed/${props.feed.id}`" class="book-card group min-w-0">
    <div class="book-cover" :style="{ '--book-color': bookColor(String(props.feed.title)) }">
      <span class="book-glyph">{{ coverInitial(String(props.feed.title)) }}</span>
      <span v-if="unread > 0" class="book-badge">{{ unread > 99 ? '99+' : unread }}</span>
    </div>
    <p class="book-title mt-2 line-clamp-2 text-[0.82rem] leading-[1.35] text-base transition-colors">
      {{ props.feed.title }}
    </p>
    <p class="mt-0.5 text-[0.7rem] text-secondary-light">
      {{ unread > 0 ? `${unread} 篇未读` : '已读完' }}
    </p>
  </NuxtLink>
</template>
