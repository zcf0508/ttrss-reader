<script setup lang="ts">
import type { TtsStatus } from '~/composables/useTtsReader'
import { TTS_SPEEDS, TTS_VOICES } from '~/utils/tts'

const props = defineProps<{
  voice: string
  speed: number
  status: TtsStatus
  available: boolean
  errorMessage?: string
}>()

const emit = defineEmits<{
  close: []
  start: []
  'update:voice': [id: string]
  'update:speed': [value: number]
}>()

const zhVoices = TTS_VOICES.filter(item => item.group === 'zh')
const enVoices = TTS_VOICES.filter(item => item.group === 'en')

const startLabel = computed(() => {
  if (props.status === 'loading') return '正在准备语音…'
  return props.status === 'paused' ? '继续朗读' : '开始朗读'
})
</script>

<template>
  <div class="reader-sheet fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[32rem] rounded-t-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
    <div class="mx-auto mb-4 h-1 w-9 rounded-full bg-$c-border-dark" />

    <div class="space-y-4">
      <div>
        <p class="text-[0.8rem] text-secondary">中文音色</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button
            v-for="item in zhVoices"
            :key="item.id"
            type="button"
            class="voice-chip"
            :class="props.voice === item.id ? 'voice-chip-active' : ''"
            @click="emit('update:voice', item.id)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <div>
        <p class="text-[0.8rem] text-secondary">英文音色</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button
            v-for="item in enVoices"
            :key="item.id"
            type="button"
            class="voice-chip"
            :class="props.voice === item.id ? 'voice-chip-active' : ''"
            @click="emit('update:voice', item.id)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between">
        <span class="text-[0.8rem] text-secondary">语速</span>
        <div class="reader-segment">
          <button
            v-for="item in TTS_SPEEDS"
            :key="item.value"
            type="button"
            :class="props.speed === item.value ? 'reader-segment-active' : ''"
            @click="emit('update:speed', item.value)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <p v-if="props.errorMessage" class="alert-error px-3 py-2 text-[0.8rem]">{{ props.errorMessage }}</p>
      <p v-if="!props.available" class="text-center text-[0.78rem] text-secondary">这篇文章没有可朗读的正文。</p>

      <button
        v-if="props.status !== 'playing'"
        type="button"
        class="btn-solid w-full !py-2.5"
        :disabled="props.status === 'loading' || !props.available"
        @click="emit('start')"
      >
        <AppIcon name="volume" size="1.05em" />
        {{ startLabel }}
      </button>
      <p v-else class="text-center text-[0.76rem] text-secondary-light">正在朗读，切换音色 / 语速会从当前句重新开始</p>
    </div>
  </div>
</template>
