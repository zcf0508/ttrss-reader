<script setup lang="ts">
import { useTtrss } from '~/composables/useTtrss'

const ttrss = useTtrss()
const feeds = useFeeds()
const { isDark, toggleTheme } = useTheme()

function logout() {
  ttrss.logout()
  feeds.reset()
  useHeadlineStore().reset()
}
</script>

<template>
  <div class="flex h-full w-full flex-col px-2 py-3 lg:px-3">
    <NuxtLink to="/" class="nav-logo mb-4 flex items-center gap-3 rounded-lg px-2 py-1.5">
      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-inverted">
        <AppIcon name="shelf" size="1.2em" />
      </span>
      <span class="hidden min-w-0 lg:block">
        <span class="block text-[0.95rem] font-semibold leading-tight">慢读</span>
        <span class="block truncate text-[0.68rem] tracking-[0.12em] text-secondary-light">TTRSS READER</span>
      </span>
    </NuxtLink>

    <nav class="flex flex-col gap-0.5">
      <NavSideItem to="/" icon="shelf" text="书架" />
      <NavSideItem to="/feed/unread" icon="book" text="未读文章" />
      <NavSideItem to="/feed/-1" icon="bookmark" text="我的收藏" />
    </nav>

    <div class="mt-auto flex flex-col gap-0.5 pt-4">
      <button
        type="button"
        class="nav-link flex h-10 items-center gap-3 rounded-lg px-3 text-[0.95rem] text-secondary lg:h-11"
        @click="toggleTheme"
      >
        <AppIcon :name="isDark ? 'sun' : 'moon'" size="1.3em" />
        <span class="hidden lg:block">{{ isDark ? '日间模式' : '夜间模式' }}</span>
      </button>

      <div v-if="ttrss.sid.value" class="mt-2 hidden border-t border-base px-3 pb-1 pt-3 lg:block">
        <p class="truncate text-[0.82rem] font-medium">{{ ttrss.username.value || '阅读者' }}</p>
        <button type="button" class="nav-quiet mt-1 flex items-center gap-1 text-xs text-secondary-light" @click="logout">
          <AppIcon name="logout" size="1.1em" />
          退出登录
        </button>
      </div>
    </div>
  </div>
</template>
