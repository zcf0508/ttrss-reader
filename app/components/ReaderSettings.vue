<script setup lang="ts">
import type { ReaderFont, ReaderMeasure, ReaderTone } from '~/utils/reader'

const props = defineProps<{
  fontSize: number
  lineHeight: number
  measure: ReaderMeasure
  font: ReaderFont
  tone: ReaderTone
  isDark: boolean
}>()

const emit = defineEmits<{
  close: []
  increase: []
  decrease: []
  cycleLineHeight: []
  'update:measure': [value: ReaderMeasure]
  'update:font': [value: ReaderFont]
  'update:tone': [value: ReaderTone]
  toggleTheme: []
}>()

const measures: Array<{ value: ReaderMeasure; label: string }> = [
  { value: 'narrow', label: '窄' },
  { value: 'normal', label: '标准' },
  { value: 'wide', label: '宽' },
]

const fonts: Array<{ value: ReaderFont; label: string }> = [
  { value: 'sans', label: '黑体' },
  { value: 'serif', label: '宋体' },
]

function setTone(tone: ReaderTone) {
  emit('update:tone', tone)
  if (props.isDark) emit('toggleTheme')
}

function enableDark() {
  if (!props.isDark) emit('toggleTheme')
}
</script>

<template>
  <div class="reader-sheet fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[32rem] rounded-t-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <div class="mx-auto mb-4 h-1 w-9 rounded-full bg-$c-border-dark" />

      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <span class="text-[0.8rem] text-secondary">字号</span>
          <div class="flex items-center gap-3">
            <button type="button" class="reader-step" aria-label="减小字号" @click="emit('decrease')">A−</button>
            <span class="w-8 text-center text-[0.85rem] tabular-nums">{{ props.fontSize }}</span>
            <button type="button" class="reader-step" aria-label="增大字号" @click="emit('increase')">A+</button>
          </div>
        </div>

        <div class="flex items-center justify-between">
          <span class="text-[0.8rem] text-secondary">行距</span>
          <button type="button" class="reader-step !px-3" @click="emit('cycleLineHeight')">
            {{ props.lineHeight <= 1.6 ? '紧凑' : props.lineHeight >= 2.2 ? '宽松' : '标准' }}
          </button>
        </div>

        <div class="flex items-center justify-between">
          <span class="text-[0.8rem] text-secondary">页宽</span>
          <div class="reader-segment">
            <button
              v-for="item in measures"
              :key="item.value"
              type="button"
              :class="props.measure === item.value ? 'reader-segment-active' : ''"
              @click="emit('update:measure', item.value)"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between">
          <span class="text-[0.8rem] text-secondary">字体</span>
          <div class="reader-segment">
            <button
              v-for="item in fonts"
              :key="item.value"
              type="button"
              :class="props.font === item.value ? 'reader-segment-active' : ''"
              @click="emit('update:font', item.value)"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between">
          <span class="text-[0.8rem] text-secondary">背景</span>
          <div class="reader-segment">
            <button type="button" :class="!isDark && props.tone === 'paper' ? 'reader-segment-active' : ''" @click="setTone('paper')">
              纸白
            </button>
            <button type="button" :class="!isDark && props.tone === 'sepia' ? 'reader-segment-active' : ''" @click="setTone('sepia')">
              米黄
            </button>
            <button type="button" :class="isDark ? 'reader-segment-active' : ''" @click="enableDark">
              夜间
            </button>
          </div>
        </div>
      </div>
  </div>
</template>
