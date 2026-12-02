<script setup lang="ts">
const route = useRoute()
const { folded, unfold } = useFoldBar()

const items = [
  { to: '/', icon: 'shelf' as const, text: '书架' },
  { to: '/feed/unread', icon: 'book' as const, text: '未读' },
  { to: '/feed/-1', icon: 'bookmark' as const, text: '收藏' },
]

function indexOf(path: string): number {
  if (path === '/') return 0
  if (path.startsWith('/feed/unread')) return 1
  if (path.startsWith('/feed/-1')) return 2
  return 0
}

const activeIndex = computed(() => indexOf(route.path))
const activeItem = computed(() => items[activeIndex.value] ?? items[0]!)

function onBarTap() {
  if (folded.value) unfold()
}

function onItemTap(event: MouseEvent, index: number) {
  if (folded.value) {
    event.preventDefault()
    unfold()
    return
  }
  if (index !== activeIndex.value) return
  event.preventDefault()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function onMiniTap() {
  unfold()
}
</script>

<template>
  <div
    class="fbar"
    :class="{ 'fbar-folded': folded }"
    role="navigation"
    aria-label="主导航"
    @click="onBarTap"
  >
    <div class="fbar-full">
      <div class="tabbar" :style="{ '--tab-count': items.length, '--tab-index': activeIndex }">
        <span class="tabbar-block" aria-hidden="true" />
        <NuxtLink
          v-for="(item, index) in items"
          :key="item.to"
          :to="item.to"
          class="tab-item"
          :class="index === activeIndex ? 'tab-item-active' : ''"
          :aria-current="index === activeIndex ? 'page' : undefined"
          @click="onItemTap($event, index)"
        >
          <AppIcon :name="item.icon" size="1.25em" />
          <span class="tab-label">{{ item.text }}</span>
        </NuxtLink>
      </div>
    </div>

    <button type="button" class="fbar-mini" aria-hidden="true" tabindex="-1" @click="onMiniTap">
      <span class="tab-mini">
        <AppIcon :name="activeItem.icon" size="1.3em" />
        <span class="tab-label">{{ activeItem.text }}</span>
      </span>
    </button>
  </div>
</template>
