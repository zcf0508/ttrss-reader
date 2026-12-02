<script setup lang="ts">
const ttrss = useTtrss()
const feeds = useFeeds()
const { isDark, toggleTheme } = useTheme()

// 服务端地址由部署环境注入，运行期从这里读，换容器不用重新构建
const { data: serverInfo } = await useFetch<{ host: string }>('/api/config', { key: 'server-config' })
const host = computed(() => serverInfo.value?.host ?? 'ttrss')

const feedCount = computed(() => feeds.feeds.value.filter(feed => !feed.is_cat).length)

function logout() {
  ttrss.logout()
  feeds.reset()
  useHeadlineStore().reset()
}

onMounted(() => {
  if (ttrss.sid.value) void feeds.load()
})
</script>

<template>
  <div class="flex h-full flex-col gap-3 px-4 py-4">
    <section class="border-b border-base pb-4">
      <p class="text-[0.7rem] font-medium tracking-[0.1em] text-secondary-light uppercase">阅读概览</p>
      <div class="mt-3 flex items-end gap-6">
        <div>
          <p class="text-[1.7rem] font-semibold leading-none text-primary">{{ feeds.total.value }}</p>
          <p class="mt-1.5 text-[0.7rem] text-secondary">未读文章</p>
        </div>
        <div>
          <p class="text-[1.7rem] font-semibold leading-none">{{ feedCount }}</p>
          <p class="mt-1.5 text-[0.7rem] text-secondary">订阅源</p>
        </div>
      </div>
    </section>

    <section class="border-b border-base pb-4">
      <p class="text-[0.7rem] font-medium tracking-[0.1em] text-secondary-light uppercase">当前账号</p>
      <p class="mt-2 truncate text-[0.85rem]">{{ ttrss.username.value || '未登录' }}</p>
      <p class="mt-0.5 truncate text-[0.7rem] text-secondary-light">{{ host }}</p>
      <div class="mt-2 flex gap-0.5">
        <button type="button" class="btn-text !px-2" @click="toggleTheme">
          <AppIcon :name="isDark ? 'sun' : 'moon'" size="1.05em" />
          {{ isDark ? '日间' : '夜间' }}
        </button>
        <button v-if="ttrss.sid.value" type="button" class="btn-text !px-2" @click="logout">退出登录</button>
      </div>
    </section>

    <div class="mt-auto pb-1 text-[0.68rem] leading-relaxed text-secondary-light">
      <p>慢读 · 安静地读完每一篇</p>
      <p class="mt-1">数据只来自你自己的 TTRSS。</p>
    </div>
  </div>
</template>
