<script setup lang="ts">
import { useTitle } from '@vueuse/core'
import { useTtrss } from '~/composables/useTtrss'
import { feedTitle, toNumber } from '~/utils/reader'
import type { ArticleLite } from '~/utils/reader'

const route = useRoute()
const ttrss = useTtrss()
const { feeds, load: reloadFeeds } = useFeeds()
const store = useHeadlineStore()

const list = ref<ArticleLite[]>([])
const loading = ref(false)
const error = ref('')
const catchingUp = ref(false)
const loadingMore = ref(false)
const hasMore = computed(() => store.get(feedId.value)?.hasMore ?? false)
// 只有真正拿到过一次数据才允许显示空状态，否则切页瞬间会先闪「还没有文章」
const firstLoaded = ref(false)

const specialTitles: Record<string, string> = {
  '-1': '我的收藏',
  '-2': '已发布',
  '-3': '24 小时新文章',
  '-4': '全部文章',
  '0': '已归档',
}

const feedId = computed(() => {
  const raw = route.params.id
  return Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '')
})

const isUnreadView = computed(() => feedId.value === 'unread')
const apiFeedId = computed(() => (isUnreadView.value ? '-4' : feedId.value))
const viewMode = computed<'unread' | 'all_articles'>(() => (isUnreadView.value ? 'unread' : 'all_articles'))

const title = computed(() => {
  if (isUnreadView.value) return '未读文章'
  return specialTitles[feedId.value] ?? feedTitle(feeds.value, feedId.value)
})
const unreadCount = computed(() => list.value.filter(article => toNumber(article.unread) > 0).length)
const numericFeedId = computed(() => {
  const id = Number(apiFeedId.value)
  return Number.isFinite(id) && id > 0 ? id : null
})

useTitle(() => `${title.value} · 慢读`)

async function load(force = false) {
  if (!ttrss.sid.value) return

  // 有快照就直接用：内容和顺序都不变，只有手动刷新或重开页面才重新拉
  if (!force && store.get(feedId.value)) {
    firstLoaded.value = true
    syncList()
    return
  }

  loading.value = true
  error.value = ''
  try {
    await store.fetchFirst(feedId.value, apiFeedId.value, viewMode.value)
    firstLoaded.value = true
    syncList()
  } catch (err: any) {
    error.value = err?.message ?? '加载文章失败'
  } finally {
    loading.value = false
  }
}

function syncList() {
  list.value = store.get(feedId.value)?.list ?? []
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  try {
    await store.fetchMore(feedId.value, apiFeedId.value, viewMode.value)
    syncList()
  } catch (err: any) {
    error.value = err?.message ?? '加载更多失败'
  } finally {
    loadingMore.value = false
  }
}

async function catchup() {
  if (!numericFeedId.value) return
  catchingUp.value = true
  try {
    await ttrss.catchupFeed(numericFeedId.value)
    store.markAllRead(feedId.value)
    syncList()
    await reloadFeeds(true)
  } catch (err: any) {
    error.value = err?.message ?? '操作失败'
  } finally {
    catchingUp.value = false
  }
}

onMounted(() => void load())
watch(() => [feedId.value, ttrss.sid.value], () => {
  // 切换分类/视图：优先用已有快照，没有才回骨架屏等数据
  firstLoaded.value = false
  list.value = []
  void load()
})
</script>

<template>
  <div>
    <header class="page-header">
      <div class="flex items-center gap-1 px-2 pb-1 pt-2.5">
        <NuxtLink to="/" class="btn-icon" aria-label="回到书架">
          <AppIcon name="back" size="1.2em" />
        </NuxtLink>
        <h1 class="min-w-0 flex-1 truncate text-[1.05rem] font-semibold">{{ title }}</h1>
        <button v-if="numericFeedId && unreadCount" type="button" class="btn-text mr-1" :disabled="catchingUp" @click="catchup">
          {{ catchingUp ? '处理中…' : '全部已读' }}
        </button>
        <button type="button" class="btn-icon" aria-label="刷新" :disabled="loading" @click="load(true)">
          <AppIcon name="refresh" size="1.15em" :class="loading ? 'animate-spin' : ''" />
        </button>
      </div>
      <p class="px-4 pb-2.5 text-[0.72rem] text-secondary-light">
        {{ list.length }} 篇文章<span v-if="unreadCount"> · {{ unreadCount }} 篇未读</span>
      </p>
    </header>

    <p v-if="error" class="alert-error mx-4 mt-3 px-3 py-2 text-[0.8rem]">{{ error }}</p>

    <div v-if="!error && (loading || !firstLoaded)">
      <div v-for="i in 6" :key="i" class="border-b border-base px-4 py-3.5">
        <div class="skeleton h-3.5 w-4/5" />
        <div class="skeleton mt-2 h-3 w-full" />
        <div class="skeleton mt-1.5 h-2.5 w-1/3" />
      </div>
    </div>

    <div v-else-if="list.length">
      <ArticleItem v-for="article in list" :key="String(article.id)" :article="article" :view-id="feedId" />
      <div v-if="hasMore" class="px-4 py-5 text-center">
        <button type="button" class="btn-outline" :disabled="loadingMore" @click="loadMore">
          {{ loadingMore ? '加载中…' : '加载更多' }}
        </button>
      </div>
      <p v-else class="px-4 py-5 text-center text-[0.72rem] text-secondary-light">已经到底了</p>
    </div>

    <div v-else class="flex flex-col items-center px-6 py-20 text-center">
      <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-active text-secondary-light">
        <AppIcon name="book" size="1.5em" />
      </span>
      <p class="mt-3 text-[0.95rem] font-medium">这里还没有文章</p>
      <p class="mt-1 max-w-[16rem] text-[0.8rem] leading-relaxed text-secondary">刷新一下，或者回到 TTRSS 更新订阅。</p>
      <button type="button" class="btn-outline mt-4" @click="load(true)">刷新</button>
    </div>

    <div class="fbar-space sm:hidden" />
    <div class="hidden sm:block sm:h-4" />
  </div>
</template>
