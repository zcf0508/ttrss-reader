<script setup lang="ts">
import type { TtsStatus } from '~/composables/useTtsReader'

const props = defineProps<{
  status: TtsStatus
  currentText: string
  index: number
  total: number
  speed: number
  errorMessage?: string
}>()

const emit = defineEmits<{
  toggle: []
  stop: []
  open: []
}>()

const playIcon = computed<'play' | 'pause'>(() => (props.status === 'playing' ? 'pause' : 'play'))

const meta = computed(() => {
  if (props.status === 'loading') return '正在准备语音…'
  const prefix = props.status === 'paused' ? '已暂停' : '正在朗读'
  const rate = props.speed === 1 ? '' : ` · ${props.speed}×`
  return `${prefix} · ${props.index + 1}/${props.total}${rate}`
})
</script>

<template>
  <div class="fbar fbar--tts" role="region" aria-label="朗读控制">
    <div class="tts-bar">
      <template v-if="props.status !== 'error'">
        <button
          type="button"
          class="btn-icon"
          :aria-label="props.status === 'playing' ? '暂停朗读' : '继续朗读'"
          :disabled="props.status === 'loading'"
          @click="emit('toggle')"
        >
          <AppIcon :name="playIcon" size="1.15em" />
        </button>
        <button type="button" class="tts-now" @click="emit('open')">
          <span class="tts-now-text">{{ props.currentText || '准备朗读…' }}</span>
          <span class="tts-now-meta">{{ meta }}</span>
        </button>
      </template>
      <p v-else class="min-w-0 flex-1 truncate px-1 text-[0.8rem] text-danger">
        {{ props.errorMessage || '朗读失败' }}
      </p>
      <button type="button" class="btn-icon" aria-label="停止朗读" @click="emit('stop')">
        <AppIcon name="stop" size="1.05em" />
      </button>
    </div>
  </div>
</template>
