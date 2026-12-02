<script setup lang="ts">
const props = defineProps<{
  prevId: string | null
  prevTitle: string
  nextId: string | null
  nextTitle: string
  sourceUrl?: string
}>()

const emit = defineEmits<{
  prev: []
  next: []
}>()

const { folded, unfold } = useFoldBar()

function onPrev(event: MouseEvent) {
  if (folded.value) {
    event.preventDefault()
    unfold()
    return
  }
  emit('prev')
}

function onNext(event: MouseEvent) {
  if (folded.value) {
    event.preventDefault()
    unfold()
    return
  }
  emit('next')
}

const hasSource = computed(() => Boolean(props.sourceUrl))
</script>

<template>
  <a
    v-if="hasSource"
    class="fkey-lead"
    :href="props.sourceUrl"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="打开原文"
  >
    <AppIcon name="external" size="1.15em" />
  </a>

  <div
    class="fbar fbar--pager"
    :class="{ 'fbar-folded': folded, 'fbar-with-lead': hasSource }"
    role="navigation"
    aria-label="文章翻页"
    @click="folded && unfold()"
  >
    <div class="fbar-full">
      <div class="pager-keys">
        <button type="button" class="fkey" :disabled="!props.prevId" :aria-label="`上一篇：${props.prevTitle}`" @click="onPrev">
          <AppIcon name="back" size="1.05em" />
          <span class="fkey-title">{{ props.prevTitle }}</span>
        </button>
        <button type="button" class="fkey fkey-next" :disabled="!props.nextId" :aria-label="`下一篇：${props.nextTitle}`" @click="onNext">
          <span class="fkey-title">{{ props.nextTitle }}</span>
          <AppIcon name="forward" size="1.05em" />
        </button>
      </div>
    </div>

    <div class="fbar-mini" aria-hidden="true">
      <span class="pager-mini">
        <AppIcon name="back" size="1.1em" />
        <AppIcon name="forward" size="1.1em" />
      </span>
    </div>
  </div>
</template>
