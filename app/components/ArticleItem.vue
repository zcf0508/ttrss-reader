<script setup lang="ts">
import type { ArticleLite } from '~/utils/reader'
import { formatRelativeTime, makeExcerpt, parseTtRssTime, toNumber } from '~/utils/reader'

const props = defineProps<{ article: ArticleLite; viewId?: string }>()

const isUnread = computed(() => toNumber(props.article.unread) > 0)
const excerpt = computed(() => makeExcerpt(String(props.article.excerpt ?? props.article.content ?? ''), 130))
const target = computed(() => {
  const feed = props.viewId ?? props.article.feed_id ?? ''
  return `/article/${props.article.id}?feed=${encodeURIComponent(String(feed))}`
})
</script>

<template>
  <NuxtLink
    :to="target"
    class="article-row group flex gap-3 border-b border-base px-4 py-3.5"
  >
    <div class="min-w-0 flex-1">
      <h3 class="line-clamp-2 text-[0.93rem] leading-[1.45]" :class="isUnread ? 'font-semibold text-base' : 'font-normal text-secondary'">
        {{ props.article.title }}
      </h3>
      <p v-if="excerpt" class="mt-1 line-clamp-2 text-[0.82rem] leading-[1.5] text-secondary">
        {{ excerpt }}
      </p>
      <div class="mt-1.5 flex items-center gap-1.5 text-[0.7rem] text-secondary-light">
        <span class="max-w-[50%] truncate">{{ props.article.feed_title ?? 'TTRSS' }}</span>
        <span aria-hidden="true">·</span>
        <time>{{ formatRelativeTime(parseTtRssTime(props.article.updated)) }}</time>
      </div>
    </div>
    <span v-if="isUnread" class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="未读" />
  </NuxtLink>
</template>
