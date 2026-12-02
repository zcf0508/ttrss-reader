<script setup lang="ts">
import { useTitle } from '@vueuse/core'
import { useTtrss } from '~/composables/useTtrss'
import { filterFeeds, groupFeedsByCategory, sortFeedsByUnread, toNumber } from '~/utils/reader'

useTitle('书架 · 慢读')

const ttrss = useTtrss()
const { feeds: allFeeds, categories, loading, error, loaded, load } = useFeeds()

const query = ref('')
const onlyUnread = ref(false)

const books = computed(() => {
  const list = allFeeds.value.filter(feed => !feed.is_cat)
  const filtered = filterFeeds(list, query.value)
  const sorted = sortFeedsByUnread(filtered)
  return onlyUnread.value ? sorted.filter(feed => toNumber(feed.unread) > 0) : sorted
})

// 只有一个分组时平铺，避免多出一层没意义的标题
const groups = computed(() => {
  const grouped = groupFeedsByCategory(books.value, categories.value)
  return grouped.length >= 2 ? grouped : []
})

// 只要还没拿到过数据就显示骨架，避免登录恢复会话的瞬间先闪一下空状态
const showSkeleton = computed(() => !error.value && (!loaded.value || (loading.value && !allFeeds.value.length)))

onMounted(() => {
  if (ttrss.sid.value) void load()
})

watch(() => ttrss.sid.value, (sid) => {
  if (sid) void load(true)
})
</script>

<template>
  <div>
    <header class="page-header">
      <div class="flex items-center justify-between px-4 pb-2.5 pt-3">
        <h1 class="text-[1.15rem] font-semibold tracking-tight">书架</h1>
        <div class="flex items-center gap-1">
          <button type="button" class="btn-icon" aria-label="刷新订阅" :disabled="loading" @click="load(true)">
            <AppIcon name="refresh" size="1.15em" :class="loading ? 'animate-spin' : ''" />
          </button>
        </div>
      </div>

      <div class="flex items-center gap-2 px-4 pb-3">
        <label class="relative flex-1">
          <AppIcon name="search" size="1em" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary-light" />
          <input v-model="query" class="input-base !pl-8" placeholder="搜索订阅" />
        </label>
        <button
          type="button"
          class="shrink-0 rounded-lg border px-2.5 py-2 text-[0.78rem] transition-colors"
          :class="onlyUnread ? 'border-$c-primary bg-primary-fade text-primary' : 'chip-idle border-dark text-secondary'"
          @click="onlyUnread = !onlyUnread"
        >
          只看未读
        </button>
      </div>
    </header>

    <p v-if="error" class="alert-error mx-4 mt-3 px-3 py-2 text-[0.8rem]">
      {{ error }}
    </p>

    <div v-if="showSkeleton" class="grid grid-cols-3 gap-x-3.5 gap-y-6 p-4 sm:grid-cols-4 lg:grid-cols-3" aria-busy="true" aria-label="正在加载订阅">
      <div v-for="i in 9" :key="i">
        <div class="skeleton aspect-[3/4] w-full !rounded" />
        <div class="skeleton mt-2 h-3 w-4/5" />
        <div class="skeleton mt-1.5 h-2.5 w-1/2" />
      </div>
    </div>

    <div v-else-if="groups.length" class="px-4 pb-4 pt-1">
      <section v-for="group in groups" :key="group.id" class="mt-5 first:mt-3">
        <header class="mb-2.5 flex items-baseline justify-between gap-3">
          <h2 class="truncate text-[0.82rem] font-medium tracking-[0.02em] text-secondary">
            {{ group.title }}
          </h2>
          <span class="shrink-0 text-[0.7rem] tabular-nums text-secondary-light">{{ group.unread }} 篇未读</span>
        </header>
        <div class="grid grid-cols-3 gap-x-3.5 gap-y-6 sm:grid-cols-4 lg:grid-cols-3">
          <BookItem v-for="(feed, index) in group.feeds" :key="String(feed.id)" :feed="feed" :index="index + 1" />
        </div>
      </section>
    </div>

    <div v-else-if="books.length" class="grid grid-cols-3 gap-x-3.5 gap-y-6 p-4 sm:grid-cols-4 lg:grid-cols-3">
      <BookItem v-for="(feed, index) in books" :key="String(feed.id)" :feed="feed" :index="index + 1" />
    </div>

    <div v-else class="flex flex-col items-center px-6 py-20 text-center">
      <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-active text-secondary-light">
        <AppIcon name="book" size="1.5em" />
      </span>
      <p class="mt-3 text-[0.95rem] font-medium">{{ query || onlyUnread ? '没有匹配的订阅' : '书架还是空的' }}</p>
      <p class="mt-1 max-w-[16rem] text-[0.8rem] leading-relaxed text-secondary">
        {{ query || onlyUnread ? '换个关键词，或关掉「只看未读」。' : '先在 TTRSS 里添加订阅，回来刷新即可。' }}
      </p>
      <button v-if="onlyUnread" type="button" class="btn-outline mt-4" @click="onlyUnread = false">查看全部</button>
    </div>

    <div class="fbar-space sm:hidden" />
    <div class="hidden sm:block sm:h-4" />
  </div>
</template>
