<script setup lang="ts">
import { useTtrss } from '~/composables/useTtrss'

const route = useRoute()
const ttrss = useTtrss()
const hydrated = ref(false)

useTheme()

const immersive = computed(() => route.path.startsWith('/article/'))
const needsLogin = computed(() => hydrated.value && !ttrss.sid.value)

onMounted(() => {
  hydrated.value = true
  // iOS 只有在页面监听触摸时才应用 :active，下面这行让按下态在手机上生效
  document.addEventListener('touchstart', () => {}, { passive: true })
})
</script>

<template>
  <div class="min-h-screen bg-base text-base">
    <SignInScreen v-if="needsLogin" />

    <template v-else>
      <main class="mx-auto flex w-full" :class="immersive ? 'max-w-none' : 'max-w-[80rem]'">
        <aside v-if="!immersive" class="sticky top-0 hidden h-100dvh shrink-0 sm:flex sm:w-[4.75rem] lg:w-[13rem] xl:w-[14.5rem]">
          <NavSide />
        </aside>

        <div
          class="min-h-screen w-full min-w-0"
          :class="immersive ? '' : 'border-base sm:w-[600px] sm:shrink-0 sm:border-x'"
        >
          <slot />
        </div>

        <aside v-if="!immersive" class="hidden min-w-0 flex-1 lg:block">
          <div class="sticky top-0 h-100dvh overflow-y-auto">
            <RightRail />
          </div>
        </aside>
      </main>

      <TabBar v-if="!immersive" class="sm:hidden" />
    </template>
  </div>
</template>
