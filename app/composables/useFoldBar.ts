import { useWindowScroll } from '@vueuse/core'

const FOLD_DELTA = 8
const HOLD_MS = 320
const NEAR_TOP = 48

/**
 * 底部浮动栏的折叠状态机。
 * 只在所属页面滚动时响应：位移超过 8px 才折叠/展开，
 * 每次状态变化后锁 320ms（比 280ms 动画略长），避免抖动。
 */
export function useFoldBar() {
  const folded = ref(false)
  const { y } = useWindowScroll({ throttle: 16 })

  let lastY = 0
  let direction = 0
  let accumulated = 0
  let holdUntil = 0

  function set(next: boolean) {
    if (folded.value === next) return
    folded.value = next
    holdUntil = Date.now() + HOLD_MS
    accumulated = 0
  }

  function onScroll() {
    const next = y.value
    const delta = next - lastY
    lastY = next
    if (delta === 0) return
    // 恢复位置、跳转锚点这类整屏位移不算
    if (Math.abs(delta) > window.innerHeight) return
    const max = document.documentElement.scrollHeight - window.innerHeight
    // 顶部/底部的回弹不算
    if (next <= 0 || next >= max - 1) return
    if (next <= NEAR_TOP) {
      set(false)
      return
    }
    if (Date.now() < holdUntil) return

    const dir = delta > 0 ? 1 : -1
    if (dir !== direction) {
      direction = dir
      accumulated = 0
    }
    accumulated += Math.abs(delta)
    if (accumulated < FOLD_DELTA) return
    set(dir > 0)
  }

  onMounted(() => {
    lastY = y.value
    watch(y, onScroll)
  })

  function unfold() {
    set(false)
  }

  return { folded, unfold }
}
