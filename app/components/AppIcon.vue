<script setup lang="ts">
defineProps<{
  name: 'shelf' | 'book' | 'bookmark' | 'search' | 'refresh' | 'back' | 'forward' | 'text-minus' | 'text-plus' | 'settings' | 'sun' | 'moon' | 'logout' | 'close' | 'external' | 'unread' | 'volume' | 'play' | 'pause' | 'stop'
  size?: string
}>()
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    :width="size ?? '1.25em'"
    :height="size ?? '1.25em'"
    aria-hidden="true"
    class="shrink-0"
  >
    <template v-if="name === 'shelf'">
      <path d="M4 5.5h4.5v13H4zM9.75 5.5H14v13H9.75z" />
      <path d="m15.6 6.4 3.9 1.1-3.2 11.5" />
    </template>
    <template v-else-if="name === 'book'">
      <path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v13H7.5A2.5 2.5 0 0 1 5 17.5z" />
      <path d="M17 17H7.5A2.5 2.5 0 0 0 5 19.5" />
    </template>
    <template v-else-if="name === 'bookmark'">
      <path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-3.8L5.5 20V5.5a1 1 0 0 1 1-1Z" />
    </template>
    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="6.2" />
      <path d="m16 16 4 4" />
    </template>
    <template v-else-if="name === 'refresh'">
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4.5V11H13" />
    </template>
    <template v-else-if="name === 'back'">
      <path d="M15 5 8 12l7 7" />
    </template>
    <template v-else-if="name === 'forward'">
      <path d="m9 5 7 7-7 7" />
    </template>
    <template v-else-if="name === 'text-minus'">
      <path d="M4 7h11M9.5 7v10" />
      <path d="M16 15h4" />
    </template>
    <template v-else-if="name === 'text-plus'">
      <path d="M4 7h11M9.5 7v10" />
      <path d="M16 15h4M18 13v4" />
    </template>
    <template v-else-if="name === 'settings'">
      <path d="M5 7h7M16 7h3M5 17h3M12 17h7" />
      <circle cx="14" cy="7" r="2.2" />
      <circle cx="10" cy="17" r="2.2" />
    </template>
    <template v-else-if="name === 'unread'">
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'sun'">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </template>
    <template v-else-if="name === 'moon'">
      <path d="M20 14.2A8.4 8.4 0 0 1 9.8 4 8.5 8.5 0 1 0 20 14.2Z" />
    </template>
    <template v-else-if="name === 'logout'">
      <path d="M14.5 5H18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-3.5" />
      <path d="M10 12h9M13 8.5 9.5 12l3.5 3.5" />
    </template>
    <template v-else-if="name === 'close'">
      <path d="m6 6 12 12M18 6 6 18" />
    </template>
    <template v-else-if="name === 'external'">
      <path d="M14 5h5v5M19 5l-8 8" />
      <path d="M18.5 14v4a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V7A1.5 1.5 0 0 1 6 5.5h4" />
    </template>
    <template v-else-if="name === 'volume'">
      <path d="M4.5 9.5h3L12 6v12l-4.5-3.5h-3z" />
      <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
      <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
    </template>
    <template v-else-if="name === 'play'">
      <path d="M8.5 5.5 18 12l-9.5 6.5z" />
    </template>
    <template v-else-if="name === 'pause'">
      <path d="M9 5.5v13M15 5.5v13" />
    </template>
    <template v-else-if="name === 'stop'">
      <rect x="6.5" y="6.5" width="11" height="11" rx="1.6" />
    </template>
  </svg>
</template>
