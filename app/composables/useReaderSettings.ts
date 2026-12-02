import { useLocalStorage } from '@vueuse/core'
import type { ReaderFont, ReaderMeasure, ReaderTone } from '~/utils/reader'
import { clampFontSize, clampLineHeight } from '~/utils/reader'

export function useReaderSettings() {
  const fontSize = useLocalStorage<number>('reader:font-size', 18)
  const lineHeight = useLocalStorage<number>('reader:line-height', 1.9)
  const measure = useLocalStorage<ReaderMeasure>('reader:measure', 'normal')
  const font = useLocalStorage<ReaderFont>('reader:font', 'sans')
  const tone = useLocalStorage<ReaderTone>('reader:tone', 'paper')

  function increaseFont() {
    fontSize.value = clampFontSize(fontSize.value + 1)
  }

  function decreaseFont() {
    fontSize.value = clampFontSize(fontSize.value - 1)
  }

  function cycleLineHeight() {
    const steps = [1.6, 1.9, 2.2]
    const current = clampLineHeight(lineHeight.value)
    const index = steps.findIndex(step => step > current + 0.01)
    lineHeight.value = index === -1 ? steps[0]! : steps[index]!
  }

  return { fontSize, lineHeight, measure, font, tone, increaseFont, decreaseFont, cycleLineHeight }
}
