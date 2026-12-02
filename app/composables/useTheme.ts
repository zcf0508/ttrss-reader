import { useColorMode, usePreferredDark } from '@vueuse/core'

export function useTheme() {
  const colorMode = useColorMode({ selector: 'html', attribute: 'class' })
  const systemDark = usePreferredDark()

  const isDark = computed(() => {
    if (colorMode.value === 'dark') return true
    if (colorMode.value === 'auto') return systemDark.value
    return false
  })

  function toggleTheme() {
    colorMode.value = isDark.value ? 'light' : 'dark'
  }

  return { colorMode, isDark, toggleTheme }
}
