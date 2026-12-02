<script setup lang="ts">
defineProps<{
  to: string
  icon: 'shelf' | 'book' | 'bookmark'
  text: string
}>()
</script>

<template>
  <NuxtLink
    :to="to"
    class="nav-link flex h-10 items-center gap-3 rounded-lg px-3 text-[0.95rem] text-secondary lg:h-11"
    active-class="!text-primary font-medium bg-primary-fade"
  >
    <AppIcon :name="icon" size="1.3em" />
    <span class="hidden truncate lg:block">{{ text }}</span>
  </NuxtLink>
</template>
